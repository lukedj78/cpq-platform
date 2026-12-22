import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext, seedTeam } from "./boards/fixture";
import { newOrganization } from "./helpers";

// The steps, not the 3D (configure-3d.spec.ts): without WebGL the page draws in 2D, and a CI machine keeps up.
test.use({ launchOptions: { args: ["--disable-3d-apis"] } });

test("steps gone past are checked, proposed values included, and what was added can be taken away (G27)", async ({
  page,
}) => {
  const db = boardDb();
  const email = await newOrganization(page, "Serramenti Bianchi");
  const owner = await ownerContext(db, email);
  const team = await seedTeam(db, owner);
  const modeler = { ...owner, userId: team.Marco ?? owner.userId, role: "modeler" } as const;
  const line = await configuratorService.create(db, owner, { name: "Finestre", sector: null });
  const product = await modelService.createFromPack(db, owner, {
    configuratorId: line.id,
    packId: "serramenti/finestra",
    name: "Finestra",
  });
  // An optional choice and an optional set of extras, which the pack has none of.
  const options = (...ids: string[]) => ids.map((label) => ({ id: label.toLowerCase(), label }));
  await modelService.applyCommand(db, modeler, product.id, {
    type: "attribute.add",
    attribute: {
      id: "tenda",
      label: "Tenda interna",
      module: "accessori",
      type: "enum",
      required: false,
      options: options("Lino", "Cotone"),
    },
  });
  await modelService.applyCommand(db, modeler, product.id, {
    type: "attribute.add",
    attribute: {
      id: "extra",
      label: "Extra",
      module: "accessori",
      type: "multiEnum",
      required: false,
      options: options("Sensore", "Serratura"),
    },
  });
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, owner, product.id);
  await modelService.publish(db, modeler, product.id);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/configure/${product.id}`);
  const steps = page.getByRole("navigation", { name: "Passi" });
  const step = (name: string) => steps.getByRole("button", { name: new RegExp(`^${name}`) });
  const on = page.getByRole("button", { name: "Avanti" });

  // The case Luca saw (2026-12-22): one choice made in a step, the others left as proposed.
  await page
    .getByRole("group", { name: "Tipologia" })
    .getByRole("radio", { name: /^Due ante/ })
    .click();
  await on.click();
  await expect(step("Tipologia")).toHaveAccessibleName(/Due ante, .*, fatto$/);
  // The profile in use from the start says so, in the step and in the bar.
  await expect(
    page.getByRole("group", { name: "Profilo" }).getByRole("radio", { name: /^PVC 70/, checked: true }),
  ).toBeVisible();
  await expect(step("Materiale")).toHaveAccessibleName(/PVC, PVC 70 mm/);
  await page
    .getByRole("group", { name: "Profilo" })
    .getByRole("radio", { name: /^PVC 82/ })
    .click();
  // A measure under what the type takes stays in its field, marked: no choice goes, and the way on is closed.
  await on.click();
  const width = page.getByRole("textbox", { name: "Larghezza (mm)" });
  await width.fill("780");
  await width.blur();
  await expect(page.getByRole("alert").filter({ hasText: "Il minimo è 800" })).toBeVisible();
  await expect(on).toBeDisabled();
  await expect(step("Tipologia")).toHaveAccessibleName(/Due ante/);
  await expect(page.getByRole("textbox", { name: "Quantità" })).toHaveAttribute("placeholder", "1");
  await expect(step("Zanzariera")).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("minimo.png") });
  await page.getByRole("button", { name: /800/ }).click();
  await expect(on).toBeEnabled();
  await width.fill("1200");
  await width.blur();
  // Steps gone past as proposed: done too.
  await on.click();
  await on.click();
  for (const name of ["Tipologia", "Materiale", "Misure", "Vetro e colori"])
    await expect(step(name)).toHaveAccessibleName(/, fatto$/);

  // The fly screen goes on and off, by click and by keyboard: its step and its price come and go with it.
  const bar = page.getByRole("complementary", { name: "Preventivo" });
  const price = async () => (await bar.innerText()).match(/[\d.]+,\d\d/)?.[0];
  const before = await price();
  expect(before).toBeTruthy();
  const screen = page.getByRole("switch", { name: "Zanzariera" });
  await screen.click();
  await expect(screen).toBeChecked();
  await on.click();
  await page.getByRole("radio", { name: /^Plissé/ }).click();
  await step("Accessori").click();
  await expect(step("Zanzariera")).toHaveAccessibleName(/Plissé.*, fatto$/);
  await page.screenshot({ path: test.info().outputPath("fatti.png") });

  // The price line by line comes up from the bottom, on a computer as on a phone.
  await bar.getByRole("button", { name: "Vedi il dettaglio" }).click();
  const detail = page.getByRole("dialog", { name: "Dettaglio del prezzo" });
  await expect(detail.getByText("Listino, IVA esclusa")).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: test.info().outputPath("dettaglio.png") });
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();

  await screen.click();
  await expect(screen).not.toBeChecked();
  await expect(step("Zanzariera")).toHaveCount(0);
  await expect.poll(price).toBe(before);
  await screen.focus();
  await page.keyboard.press("Space");
  await expect(screen).toBeChecked();
  await page.keyboard.press("Space");
  await expect(screen).not.toBeChecked();

  // An optional choice is taken back by picking it again; a required one only changes for another.
  const cotton = page.getByRole("group", { name: "Tenda interna" }).getByRole("radio", { name: /^Cotone/ });
  await cotton.click();
  await expect(cotton).toBeChecked();
  await page.getByText("Cotone", { exact: true }).click();
  await expect(cotton).not.toBeChecked();
  await cotton.click();
  await cotton.press("Space");
  await expect(cotton).not.toBeChecked();
  const handle = page.getByRole("group", { name: "Maniglia" }).getByRole("radio", { name: /^Con chiave/ });
  await handle.click();
  await handle.click();
  await expect(handle).toBeChecked();
  // Extras add up, and come off one by one.
  const sensor = page.getByRole("checkbox", { name: /^Sensore/ });
  const lock = page.getByRole("checkbox", { name: /^Serratura/ });
  await sensor.click();
  await lock.click();
  await expect(sensor).toBeChecked();
  await expect(lock).toBeChecked();
  await sensor.click();
  await lock.click();
  await expect(sensor).not.toBeChecked();
  await expect(lock).not.toBeChecked();
});
