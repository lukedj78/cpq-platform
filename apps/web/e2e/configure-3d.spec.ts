import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext, seedTeam } from "./boards/fixture";
import { act, newOrganization } from "./helpers";

test("a product from a pack with a part library is configured in 3D (G27)", async ({ page }) => {
  // Drawn in software on CI: 1.6 to 2.4 minutes, by how fast the runner is.
  test.setTimeout(300_000);
  const db = boardDb();
  const email = await newOrganization(page, "Aurora Pergole");
  const owner = await ownerContext(db, email);
  const team = await seedTeam(db, owner);
  const modeler = { ...owner, userId: team.Marco ?? owner.userId, role: "modeler" } as const;
  const line = await configuratorService.create(db, owner, { name: "Pergole", sector: null });
  const product = await modelService.createFromPack(db, owner, {
    configuratorId: line.id,
    packId: "tende-pergole/tenda_pergola",
    name: "Tenda a pergola",
  });
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, owner, product.id);
  await modelService.publish(db, modeler, product.id);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/configure/${product.id}`);
  // It opens on a pergola already standing, with the pack's proposed measures (board G27).
  await expect(page.locator('[data-slot="viewer-3d"]')).toHaveAttribute("data-status", /ready|unsupported/);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: test.info().outputPath("g27-0-apertura.png") });
  const views = page.getByRole("radiogroup", { name: "Vista del disegno" });
  await expect(views.getByRole("radio", { name: "3D" })).toBeChecked();
  const viewer = page.locator('[data-slot="viewer-3d"]');
  await expect(viewer.getByRole("application", { name: /Vista 3D di Tenda a pergola/ })).toBeAttached();
  // The engine runs here; whether the device draws 3D or not, the view settles (the 2D drawing stands in).
  await expect(viewer).toHaveAttribute("data-status", /ready|unsupported/);

  // A pergola, measured: the engine describes it, the pack's library draws it. The steps and names are board G27's.
  await page.getByRole("radio", { name: /Pergola bioclimatica/ }).click();
  // The measures are asked once, in their own step.
  await page.getByRole("button", { name: "Avanti" }).click();
  await page.getByRole("textbox", { name: "Larghezza" }).fill("4000");
  await page.getByRole("textbox", { name: "Profondità" }).fill("3500");
  await page.getByRole("textbox", { name: "Altezza" }).fill("2500");
  await page.getByRole("textbox", { name: "Altezza" }).blur();
  // Past its limit a measure stays in its field with the limit beside it; the price and the drawing keep the last
  // configuration that holds, and there is no going on until it is put right.
  const width = page.getByRole("textbox", { name: "Larghezza" });
  const bar = page.getByRole("complementary", { name: "Preventivo" });
  await expect(bar.getByText("Prezzo di prima")).toBeHidden();
  await width.fill("99000");
  await width.blur();
  await expect(width).toHaveAttribute("aria-invalid", "true");
  await expect(width).toHaveValue("99.000 mm");
  await expect(bar.getByText("Prezzo di prima. Da correggere: Larghezza")).toBeVisible();
  await expect(viewer.getByText("Il disegno mostra ancora 4.000 mm")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Avanti/ })).toBeDisabled();
  await expect(bar.getByRole("button", { name: "Salva configurazione" })).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath("g27-1-oltre.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath("g27-1-oltre-tel.png") });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: /^Usa / }).click();
  await expect(width).not.toHaveAttribute("aria-invalid", "true");
  await expect(bar.getByText("Prezzo di prima")).toBeHidden();
  await width.fill("4000");
  await width.blur();
  await expect(viewer).toHaveAttribute("data-status", /ready|unsupported/);
  await page.screenshot({ path: test.info().outputPath("g27-1-prodotto.png") });
  await page.getByRole("button", { name: "Avanti" }).click();
  await page.getByRole("radio", { name: /Autoportante/ }).click();
  await page.getByRole("button", { name: "Avanti" }).click();
  // A louvred pergola has one covering: its question isn't asked, and the step that held only that one is gone.
  await expect(page.getByRole("navigation", { name: "Passi" }).getByText("Copertura")).toHaveCount(0);
  await page.getByRole("radio", { name: /RAL 7016/ }).click();
  // The outline of what changed goes away after a moment: the product stands alone again.
  await expect(page.getByText(/parti? cambiat/)).toBeHidden({ timeout: 8000 });
  await page.screenshot({ path: test.info().outputPath("g27-2-colore.png") });
  await page.getByRole("button", { name: "Torna alla vista iniziale" }).first().click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: test.info().outputPath("g27-3-reset.png") });
});

test("a window's colours: RAL samples and wood finishes, the chosen one drawn in 3D (G27)", async ({ page }) => {
  test.setTimeout(180_000);
  const db = boardDb();
  const email = await newOrganization(page, "Valbrina Serramenti");
  const owner = await ownerContext(db, email);
  const team = await seedTeam(db, owner);
  const modeler = { ...owner, userId: team.Marco ?? owner.userId, role: "modeler" } as const;
  const line = await configuratorService.create(db, owner, { name: "Finestre", sector: null });
  const product = await modelService.createFromPack(db, owner, {
    configuratorId: line.id,
    packId: "serramenti/finestra",
    name: "Finestra a battente",
  });
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, owner, product.id);
  await modelService.publish(db, modeler, product.id);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/configure/${product.id}`);
  const step = (name: string) => page.getByRole("navigation", { name: "Passi" }).getByText(name, { exact: true });
  const chosen = await act(
    page,
    { ref: "Tipologia", action: "setValue", args: ["Due ante"] },
    { ref: "Materiale", action: "setValue", args: ["Alluminio"] },
    { ref: "Profilo", action: "setValue", args: ["Alluminio 75 mm"] },
    { ref: "Larghezza (mm)", action: "setValue", args: ["1200"] },
    { ref: "Altezza (mm)", action: "setValue", args: ["1400"] },
  );
  expect(chosen.error).toBeUndefined();
  await step("Vetro e colori").click();
  const outside = page.getByRole("radiogroup", { name: "Colore esterno" });
  await expect(outside.getByText("Tinte unite")).toBeVisible();
  await expect(outside.getByText("Effetto legno")).toBeVisible();
  await outside.getByRole("radio", { name: "RAL 6005" }).click();
  await expect(outside.getByRole("radio", { name: "RAL 6005" })).toBeChecked();
  const viewer = page.locator('[data-slot="viewer-3d"]');
  await expect(viewer).toHaveAttribute("data-status", /ready|unsupported/);
  await outside.scrollIntoViewIfNeeded();
  await page.waitForTimeout(4500);
  await page.screenshot({ path: test.info().outputPath("colori-esterno.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await outside.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("colori-telefono.png"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  // Another RAL asks for its code; a listed one doesn't.
  await expect(page.getByLabel("Codice RAL")).toBeHidden();
  await outside.getByRole("radio", { name: "Altro RAL" }).click();
  await page.getByLabel("Codice RAL").fill("RAL 5011");
  await expect(
    page.getByRole("complementary", { name: "Preventivo" }).getByText("Listino, IVA esclusa"),
  ).toBeAttached();
});

test("the window's 3D stays in place: views, a width it does not allow, a threshold (Luca, 2026-12-22)", async ({
  page,
}) => {
  // Drawn without a graphics card: 3 to 4 minutes on most runners, over 5 on a slow one.
  test.setTimeout(480_000);
  const db = boardDb();
  const email = await newOrganization(page, "Valbrina Serramenti");
  const owner = await ownerContext(db, email);
  const team = await seedTeam(db, owner);
  const modeler = { ...owner, userId: team.Marco ?? owner.userId, role: "modeler" } as const;
  const line = await configuratorService.create(db, owner, { name: "Finestre", sector: null });
  const product = await modelService.createFromPack(db, owner, {
    configuratorId: line.id,
    packId: "serramenti/finestra",
    name: "Finestra a battente",
  });
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, owner, product.id);
  await modelService.publish(db, modeler, product.id);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/configure/${product.id}`);
  const viewer = page.locator('[data-slot="viewer-3d"]');
  await expect(viewer).toHaveAttribute("data-status", /ready|unsupported/);
  // From here on, the box with the 3D is never taken away and its drawing never starts over: either would show as
  // the page flickering, the panel jumping or the 3D fading in again.
  await page.evaluate(() => {
    const w = window as unknown as { lost: string[] };
    w.lost = [];
    const box = document.querySelector('[data-slot="viewer-3d"]');
    const canvas = box?.querySelector("canvas");
    new MutationObserver(() => {
      if (!box?.isConnected) w.lost.push("box");
      else if (canvas && !canvas.isConnected) w.lost.push("canvas");
      else if (box.getAttribute("data-status") === "loading") w.lost.push("loading");
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-status"] });
  });
  const lost = () => page.evaluate(() => (window as unknown as { lost: string[] }).lost);
  const views = page.getByRole("radiogroup", { name: "Vista del disegno" });
  // A pale, flat box packs into a small picture; the window drawn does not.
  const settled = (await viewer.screenshot({ scale: "css" })).length;
  for (let i = 0; i < 3; i++) {
    await views.getByRole("radio", { name: "Prospetto" }).click();
    // Straight away the window is there, not a pale box while the shaders are built again (the orthographic camera
    // made every material start over).
    expect((await viewer.screenshot({ scale: "css" })).length).toBeGreaterThan(settled * 0.6);
    await page.waitForTimeout(400);
    await views.getByRole("radio", { name: "3D" }).click();
    await page.waitForTimeout(400);
  }
  expect(await lost()).toEqual([]);
  // Still on the elevation, the drawing holds still, even straight after a view was asked for: a glide towards an
  // angle the elevation does not allow kept nudging the camera, the floor growing and shrinking under the window.
  await viewer.getByRole("radio", { name: "Lato" }).click();
  await views.getByRole("radio", { name: "Prospetto" }).click();
  await page.waitForTimeout(1500);
  const frames: Buffer[] = [];
  for (let i = 0; i < 5; i++) {
    frames.push(await viewer.screenshot());
    await page.waitForTimeout(250);
  }
  for (const f of frames.slice(1)) expect(f.equals(frames[0] as Buffer)).toBe(true);
  await views.getByRole("radio", { name: "3D" }).click();

  await page.getByRole("radio", { name: /^Due ante/ }).click();
  for (const next of ["Materiale", "Misure"]) await page.getByRole("button", { name: `Avanti: ${next}` }).click();
  // Two sashes start at 800 mm: below it the choices do not hold together, and the 3D keeps the last window.
  const width = page.getByRole("textbox", { name: "Larghezza (mm)" });
  await width.fill("780");
  await width.blur();
  await page.waitForTimeout(800);
  await expect(viewer).toBeVisible();
  await width.fill("1200");
  await width.blur();
  await page.waitForTimeout(800);
  expect(await lost()).toEqual([]);

  // The plan (F3.8.2): the window cut at mid height, in scale, its sashes' arcs; it follows the width.
  const where = async () => {
    const box = await views.boundingBox();
    return box ? [Math.round(box.x), Math.round(box.y)] : null;
  };
  const in3d = await where();
  await views.getByRole("radio", { name: "Pianta" }).click();
  const plan = page.locator('[data-slot="section-plan"]');
  await expect(plan).toBeVisible();
  // The views' switch stays where it was: switching view, it does not jump across the box.
  expect(await where()).toEqual(in3d);
  await expect(plan.getByText("1.200 mm")).toBeVisible();
  // The depth is the frame's (PVC 70 mm), not the frame with the handle jutting out of it.
  await expect(plan.getByText("70 mm", { exact: true })).toBeVisible();
  await expect(plan.getByText("Altezza 1.400 mm · sezione a 700 mm")).toBeVisible();
  // The plan's card is the 3D's box, not taller: it covers neither the price bar nor the choices (2026-12-22).
  const sheet = await plan.evaluate((e) => {
    const r = (e.closest('[data-slot="card"]') as HTMLElement).getBoundingClientRect();
    return Math.round(r.bottom);
  });
  const stage = await page.locator('[data-slot="viewer-3d"]').boundingBox();
  expect(sheet).toBeLessThanOrEqual(Math.round((stage?.y ?? 0) + (stage?.height ?? 0)) + 1);
  await width.fill("1500");
  await width.blur();
  await expect(plan.getByText("1.500 mm")).toBeVisible();
  // Back to the 3D, nothing loads again: the 3D stayed underneath the plan.
  await views.getByRole("radio", { name: "3D" }).click();
  await expect(plan).toBeHidden();
  expect(await where()).toEqual(in3d);
  expect(await lost()).toEqual([]);
  await page.screenshot({ path: test.info().outputPath("pianta-finestra.png") });
});
