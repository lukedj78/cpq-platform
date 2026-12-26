import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { calledOf as called } from "../lib/model/names";
import { boardDb, ownerContext } from "./boards/fixture";
import { inviteAdmin, newOrganization } from "./helpers";

/** A whole industry product as a draft: the window of the Serramenti pack (6 modules, 17 attributes, 30 more nodes). */
async function windowDraft(page: Page) {
  const email = await newOrganization(page, "Serramenti Aurora");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const line = await configuratorService.create(db, ctx, { name: "Finestre", sector: null });
  const product = await modelService.createFromPack(db, ctx, {
    configuratorId: line.id,
    packId: "serramenti/finestra",
  });
  const { model } = (await modelService.getDraft(db, ctx, product.id)).document;
  return { url: `/it/app/products/${product.id}/editor`, model };
}

test("the model as a map: read it, change it, see the engine's errors on it (D3)", async ({ page }) => {
  const { url, model } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  const nodes = page.locator("[data-slot=flow-node]");
  const total = model.modules.length + model.rules.length + model.constraints.length + model.formulas.length;
  await expect(nodes).toHaveCount(total);
  const edges = page.locator(".react-flow__edge");
  await expect(edges.first()).toBeAttached();
  const links = await edges.count();
  expect(links).toBeGreaterThan(40);
  await expect(page.getByText("● Nessun problema")).toBeVisible();
  // Without pointing at anything the lines speak: once on each side of a card, not once a line.
  const cues = page.locator("[data-slot=flow-cue]");
  await expect(cues.filter({ hasText: /^se$/ })).toHaveCount(12);
  await expect(cues.filter({ hasText: /^allora$/ })).toHaveCount(12);
  await expect(cues.filter({ hasText: /^limita$/ })).toHaveCount(16);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/map-all.png` });

  // A Rule from the outline: the map goes to it, its links light up, the panel says what it reads and changes.
  const rule = model.rules[0];
  if (!rule) throw new Error("the pack has no rule");
  const outline = page.getByRole("complementary", { name: "Elementi" });
  await outline.getByRole("button", { name: called(rule), exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Proprietà" });
  await expect(panel.getByText("Allora")).toBeVisible();
  await expect(page.locator("[data-slot=flow-node][data-chosen]")).toHaveCount(1);
  await page.waitForTimeout(500);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/map-rule.png` });

  // Its fields change in place: two edits in a row, both kept, both undone.
  const priority = panel.getByLabel("Priorità");
  const was = await priority.inputValue();
  let saved = 0;
  // What the page asked for, in order: printed only if the saves below are not both seen (an intermittent failure on CI).
  const seen: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST")
      seen.push(
        `${Date.now() % 100000} sent ${r.url().replace(/^https?:\/\/[^/]+/, "")} ${r.headers()["next-action"] ? "action" : ""}`,
      );
  });
  page.on("requestfailed", (r) => {
    if (r.method() === "POST") seen.push(`failed ${r.failure()?.errorText ?? ""}`);
  });
  page.on("framenavigated", (f) => {
    if (f === page.mainFrame()) seen.push(`navigated ${f.url().replace(/^https?:\/\/[^/]+/, "")}`);
  });
  // A page load started by the dev server (a reload after compiling) cancels what is in flight: say when one starts.
  page.on("request", (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame())
      seen.push(`loading ${r.url().replace(/^https?:\/\/[^/]+/, "")}`);
  });
  page.on("console", (m) => {
    if (/reload|refresh|hmr|turbopack|error/i.test(m.text()))
      seen.push(`console ${m.type()} ${m.text().slice(0, 160)}`);
  });
  // A save is counted when the server answers it, not when its body ends: Next may drop the rest of a stream it has
  // already read, and the browser then calls the request failed (CI, 2026-12-26). The reload below says what was kept.
  page.on("response", (r) => {
    if (r.request().method() !== "POST") return;
    seen.push(`answered ${r.status()}`);
    if (r.ok()) saved++;
  });
  page.on("requestfinished", (r) => {
    if (r.method() === "POST") seen.push("finished");
  });
  // What came with the template is not counted as changes.
  await expect(page.getByText(/^\d+ modific/)).toHaveCount(0);
  await priority.fill("7");
  await panel.getByLabel("Messaggio").fill("Vetro di sicurezza sulle ante grandi");
  await priority.click();
  await expect(priority).toHaveValue("7");
  await expect
    .poll(() => saved)
    .toBeGreaterThanOrEqual(2)
    .catch(async (e) => {
      const message = await panel
        .getByLabel("Messaggio")
        .inputValue()
        .catch(() => "(no field)");
      console.log(
        `D3 saves: ${JSON.stringify(seen)} · priority ${await priority.inputValue().catch(() => "(no field)")} · message ${message}`,
      );
      throw e;
    });
  await page.reload();
  // The map is drawn by the browser: once its lines are there the page answers.
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await outline.getByRole("button", { name: called(rule), exact: true }).click();
  await expect(priority).toHaveValue("7");
  await expect(panel.getByLabel("Messaggio")).toHaveValue("Vetro di sicurezza sulle ante grandi");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/map-fields.png` });
  const undo = page.getByRole("button", { name: "Annulla" });
  await undo.click();
  await expect(panel.getByLabel("Messaggio")).not.toHaveValue("Vetro di sicurezza sulle ante grandi");
  await undo.click();
  await expect(priority).toHaveValue(was);

  // Only what the Rule touches: a few nodes, whole on the screen.
  await page.getByRole("radio", { name: "Solo collegati" }).click();
  await expect.poll(() => nodes.count()).toBeLessThan(8);
  await page.waitForTimeout(300);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/map-linked.png` });
  await page.getByRole("radio", { name: "Tutto" }).click();
  await expect(nodes).toHaveCount(total);

  // An attribute added in a module, through the draft's own command.
  const module = model.modules[0];
  await outline
    .getByRole("button", { name: module?.label ?? "", exact: true })
    .first()
    .click();
  await outline.getByRole("button", { name: "Attributo" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome").fill("Maniglia con chiave");
  await dialog.getByLabel("Tipo").selectOption("boolean");
  await expect(dialog.getByLabel("Modulo")).toHaveValue(module?.id ?? "");
  await dialog.getByRole("button", { name: "Salva" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(panel.getByText("Maniglia con chiave")).toBeVisible();

  // Taking away an attribute the logic uses: the engine's errors land on the nodes that read it; undo puts it back.
  const used = rule.actions[0]?.attr;
  const label = model.attributes.find((a) => a.id === used)?.label ?? used ?? "";
  await outline.getByRole("button", { name: label, exact: true }).click();
  await panel.getByRole("button", { name: "Elimina" }).click();
  await expect(page.locator("[data-slot=flow-node][data-finding=error]").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Invia in revisione" })).toBeDisabled();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/map-error.png` });
  await page.getByRole("button", { name: "Annulla" }).click();
  await expect(page.locator("[data-slot=flow-node][data-finding=error]")).toHaveCount(0);
  await expect(edges).toHaveCount(links);

  // The same map tells what changed (D40): before the first version, everything is new.
  const compare = url.replace("/editor", "/versions/compare?view=graph&to=draft");
  await page.goto(compare);
  await expect(page.locator("[data-slot=flow-node][data-change=added]")).toHaveCount(total);
  // Who changed an element last comes from the draft's command log.
  await page
    .locator("[data-slot=flow-node]")
    .getByRole("button", { name: new RegExp(called(rule), "i") })
    .click();
  await expect(page.getByText("Autore", { exact: true })).toBeVisible();

  await page.goto(url);
  // On a phone the same elements are a list; the map stays on the computer.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByText("Il grafo si vede da computer")).toBeVisible();
  await expect(page.locator(".react-flow")).toHaveCount(0);
  await expect(page.getByRole("button", { name: new RegExp(`^(Regola )?${called(rule)}`) })).toBeVisible();
  await expect(page.getByRole("tab", { name: `Regole ${model.rules.length}` })).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/map-phone.png` });
});

test("from every view of a product there is a way back: the trail, the views' switch, the browser's Back", async ({
  page,
}) => {
  const { url } = await windowDraft(page);
  const product = url.replace("/editor", "");
  await page.setViewportSize({ width: 1440, height: 900 });
  const at = (path: string) => expect(page).toHaveURL((u) => `${u.pathname}${u.search}` === path);
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  const views = page.getByRole("radiogroup", { name: "Fasi del lavoro sul modello" });
  const ways = page.getByRole("radiogroup", { name: "Modi di costruire" });
  const shape = page.getByRole("radiogroup", { name: "Vista", exact: true });

  // From the map to the lists and back, with the page's switch and with the browser. The switch does not move.
  await page.goto(url);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  const place = await ways.boundingBox();
  await ways.getByRole("radio", { name: "Elenco" }).click();
  await at(`${url}?view=list`);
  await expect(page.getByRole("tab", { name: "Vincoli" })).toBeVisible();
  await expect(page.locator(".react-flow")).toHaveCount(0);
  expect(await ways.boundingBox()).toEqual(place);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/list.png` });
  await ways.getByRole("radio", { name: "Grafo" }).click();
  await at(url);
  expect(await ways.boundingBox()).toEqual(place);
  await page.goBack();
  await at(`${url}?view=list`);
  await expect(ways.getByRole("radio", { name: "Elenco" })).toBeChecked();
  await page.goBack();
  await at(url);
  await expect(page.locator(".react-flow__edge").first()).toBeAttached();

  // From the map to the simulation and the dependencies, and back to the map.
  await views.getByRole("radio", { name: "Prova" }).click();
  await at(`${product}/simulate?view=graph`);
  await page.getByLabel("Tipologia", { exact: true }).selectOption("fisso");
  await expect(page).toHaveURL(/[?&]s=/);
  await page.goBack();
  await at(url);
  await page.goForward();
  await expect(page.getByLabel("Tipologia", { exact: true })).toHaveValue("fisso");
  await views.getByRole("radio", { name: "Controlla" }).click();
  await at(`${product}/dependencies`);
  await views.getByRole("radio", { name: "Costruisci" }).click();
  await at(url);
  await ways.getByRole("radio", { name: "Struttura" }).click();
  await at(`${product}/structure`);
  await expect(views.getByRole("radio", { name: "Costruisci" })).toBeChecked();
  await views.getByRole("radio", { name: "Prova" }).click();
  await at(`${product}/simulate?view=graph`);
  await views.getByRole("radio", { name: "Costruisci" }).click();
  await at(url);

  // The simulation step by step: the same choices on the graph and back.
  await trail.getByRole("link").last().click();
  await at(product);
  await page.getByRole("link", { name: "Simula", exact: true }).click();
  await at(`${product}/simulate`);
  await page.getByLabel("Tipologia", { exact: true }).selectOption("fisso");
  await expect(page).toHaveURL(/\/simulate\?s=/);
  await shape.getByRole("radio", { name: "Grafo" }).click();
  await expect(page).toHaveURL(/view=graph&s=/);
  await expect(page.getByLabel("Tipologia", { exact: true })).toHaveValue("fisso");
  await shape.getByRole("radio", { name: "Passo per passo" }).click();
  await expect(page).toHaveURL(/\/simulate\?s=/);
  await trail.getByRole("link").last().click();
  await at(product);

  // A tab left for another page is the one Back returns to.
  await page.getByRole("tab", { name: "Prezzi" }).click();
  await at(`${product}?tab=pricing`);
  await page.getByRole("link", { name: "Simula", exact: true }).click();
  await at(`${product}/simulate`);
  await page.goBack();
  await expect(page.getByRole("tab", { name: "Prezzi" })).toHaveAttribute("aria-selected", "true");

  // The comparison, and the list of products from the trail.
  await page.goto(`${product}/versions/compare?view=graph&to=draft`);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await views.getByRole("radio", { name: "Costruisci" }).click();
  await at(url);
  await trail.getByRole("link", { name: "Prodotti" }).click();
  await at("/it/app/products");
});

test("a configuration simulated on the map: random values, the reason of each exclusion, saved as a test (D42)", async ({
  page,
}) => {
  const { url, model } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const broken: string[] = [];
  page.on("pageerror", (e) => broken.push(e.message));
  await page.goto(url.replace("/editor", "/simulate?view=graph"));
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  // Every element of the model and the result.
  const total = model.modules.length + model.rules.length + model.constraints.length + model.formulas.length;
  await expect(page.locator("[data-slot=flow-node]")).toHaveCount(total + 1);
  const values = page.getByRole("complementary", { name: "Valori" });
  await values.getByRole("button", { name: "Valori casuali validi" }).click();
  await expect(page.getByText(/● valida/)).toBeVisible();
  await expect(page).toHaveURL(/[?&]s=/);

  // A fixed window has no handle to choose: the values say so, and so does the Constraint on the map.
  await values.getByRole("button", { name: "Azzera" }).click();
  await values.getByLabel("Tipologia", { exact: true }).selectOption("fisso");
  await expect(page.getByText(/[1-9]\d* valor[ei] esclus[oi]/)).toBeVisible();
  await page.waitForTimeout(300);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/simulate.png` });
  await page.getByRole("button", { name: "Salva come test" }).click();
  await expect(page.getByText("Test salvato")).toBeVisible();

  // The address brings the same configuration back.
  await page.reload();
  await expect(values.getByLabel("Tipologia", { exact: true })).toHaveValue("fisso");
  // What the server drew is what the browser draws.
  expect(broken).toEqual([]);
});

test("the dependency graph: a Rule nothing fired, a configuration that fires it, back to the editor (D38)", async ({
  page,
}) => {
  const { url, model } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await page.getByRole("radio", { name: "Controlla" }).click();
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await expect(page.getByText("● 0 cicli")).toBeVisible();
  const found = page.getByRole("complementary", { name: "Trovati dal motore" });
  // Nothing has been tried on a new product: no Rule is called idle for that.
  await expect(found.getByText("mai attiva", { exact: true })).toHaveCount(0);

  // A choice lights what it touches and says it beside the map.
  const [rule] = model.rules;
  if (!rule) throw new Error("no rule");
  await page
    .locator("[data-slot=flow-node]")
    .getByRole("button", { name: new RegExp(`^${called(rule)}`, "i") })
    .click();
  await expect(found.getByText(`Selezionato · ${called(rule)}`)).toBeVisible();
  // The panel folds to leave the map the room, and a choice brings it back.
  await found.getByRole("button", { name: "Chiudi il pannello" }).click();
  await expect(found).toHaveCount(0);
  const [attribute] = model.attributes;
  const node = page
    .locator("[data-slot=flow-node]")
    .getByRole("button", { name: new RegExp(`${attribute?.label}$`) })
    .first();
  await node.click();
  await expect(found.getByText(/^Selezionato · /)).toBeVisible();
  await node.click();
  await expect(found).toHaveCount(0);
  await page.getByRole("button", { name: "Apri il pannello" }).click();
  await page
    .locator("[data-slot=flow-node]")
    .getByRole("button", { name: new RegExp(`^${called(rule)}`, "i") })
    .click();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/dependencies.png` });
  await found.getByRole("link", { name: "Apri nell’editor" }).click();
  await expect(
    page.getByRole("complementary", { name: "Proprietà" }).getByText(`Regola · ${called(rule)}`),
  ).toBeVisible();

  // One test case saved from the simulation: the Rules it does not fire are listed, each with a way to fire it.
  await page.goto(url.replace("/editor", "/simulate?view=graph"));
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await page.getByLabel("Tipologia", { exact: true }).selectOption("fisso");
  await page.getByRole("button", { name: "Salva come test" }).click();
  await expect(page.getByText("Test salvato")).toBeVisible();
  await page.goto(url.replace("/editor", "/dependencies"));
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await expect(found.getByText("mai attiva", { exact: true }).first()).toBeVisible();
  // With something to look at, it starts from there.
  await expect(page.getByRole("radio", { name: "Solo problemi" })).toBeChecked();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/dependencies-problems.png` });
  await found.getByRole("button", { name: "Genera un test" }).first().click();
  await expect(page).toHaveURL(/\/simulate\?view=graph&s=/);
  await expect(page.getByText(/[1-9]\d* regol[ae] attivat[ae]/)).toBeVisible();
});

test("the structure: what modules provide and require, a new module, a requirement nobody covers (D39)", async ({
  page,
}) => {
  const { url, model } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await page.getByRole("radio", { name: "Struttura" }).click();
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  // The product and its modules.
  const nodes = page.locator("[data-slot=flow-node]");
  await expect(nodes).toHaveCount(model.modules.length + 1);
  await expect(page.getByText("● tutti i requisiti coperti")).toBeVisible();
  await expect(page.locator("[data-slot=flow-cue]").filter({ hasText: "fornisce" }).first()).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/structure.png` });

  // An attribute other modules need: who provides it, who requires it, and the Rules that say so.
  const pill = page.locator("[data-slot=flow-pill]").getByRole("button", { name: "Tipologia", exact: true });
  await pill.click();
  const panel = page.getByRole("complementary", { name: "Legami tra i moduli" });
  await expect(panel.getByText("Fornito da")).toBeVisible();
  await expect(panel.getByRole("link").first()).toHaveAttribute("href", /\/editor\?el=(rule|constraint):/);
  await page.waitForTimeout(300);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/structure-chosen.png` });

  // A module added through the draft's own command is on the map, chosen.
  await page.getByRole("button", { name: "Aggiungi modulo" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome").fill("Ferramenta");
  await dialog.getByRole("button", { name: "Salva" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(nodes).toHaveCount(model.modules.length + 2);
  await expect(panel.getByText("Modulo · Ferramenta")).toBeVisible();

  // Take away an attribute the others read: the requirement is red here, and says what to do.
  await page.goto(url);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await page
    .getByRole("complementary", { name: "Elementi" })
    .getByRole("button", { name: "Tipologia", exact: true })
    .last()
    .click();
  await page.getByRole("complementary", { name: "Proprietà" }).getByRole("button", { name: "Elimina" }).click();
  await expect(page.locator("[data-slot=flow-node][data-finding=error]").first()).toBeVisible();
  await page.goto(url.replace("/editor", "/structure"));
  await expect(page.getByText("● 1 requisito scoperto")).toBeVisible();
  await expect(page.locator("[data-slot=flow-pill][data-finding=error]")).toHaveCount(1);
  await expect(panel.getByText("Nessun modulo fornisce «tipologia»")).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/structure-missing.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator(".react-flow")).toHaveCount(0);
  await expect(page.getByText("Attributi condivisi", { exact: true })).toBeVisible();
  await expect(page.getByText("scoperto", { exact: true })).toBeVisible();
});

test("one frame for every view: the views, the bar and the panel stand in the same place", async ({ page }) => {
  const { url } = await windowDraft(page);
  const product = url.replace("/editor", "");
  const pages = {
    editor: url,
    list: `${url}?view=list`,
    rules: `${product}/rules/first-rule`,
    dependencies: `${product}/dependencies`,
    structure: `${product}/structure`,
    simulate: `${product}/simulate?view=graph`,
    steps: `${product}/simulate`,
    compare: `${product}/versions/compare?view=graph&to=draft`,
    versions: `${product}/versions/compare`,
  };
  const views = page.getByRole("radiogroup", { name: "Fasi del lavoro sul modello" });
  for (const [size, viewport] of Object.entries({
    desktop: { width: 1440, height: 900 },
    phone: { width: 390, height: 844 },
  })) {
    await page.setViewportSize(viewport);
    const place = size === "desktop" ? { x: 25, y: 83.5 } : { x: 8, y: expect.any(Number) };
    for (const [name, path] of Object.entries(pages)) {
      await page.goto(path);
      await expect(views).toBeVisible();
      if (size === "desktop" && !["list", "steps", "versions"].includes(name)) {
        await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
        expect(await page.locator("[data-slot=flow-panel]").boundingBox()).toMatchObject({ width: 360 });
      }
      // The app's menu folds away first.
      const at = async () => {
        const box = await views.boundingBox();
        return { x: box?.x, y: box?.y };
      };
      await expect.poll(at, `${name} on ${size}`).toEqual(place);
      // Every view in sight, without scrolling.
      const last = await views.getByRole("radio").last().boundingBox();
      expect((last?.x ?? 0) + (last?.width ?? 0)).toBeLessThanOrEqual(viewport.width - 8);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/frame-${name}-${size}.png` });
    }
  }
});

test("a Rule built on the map: a group, a condition, test values, saved to the draft (D37)", async ({ page }) => {
  const { url, model } = await windowDraft(page);
  const rule = model.rules[0];
  if (!rule) throw new Error("the pack has no rule");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${url.replace("/editor", "/rules")}/${rule.id}`);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  const list = page.getByRole("complementary", { name: "Regole e vincoli" });
  const panel = page.getByRole("complementary", { name: "Proprietà della regola" });
  const map = page.locator("[data-slot=flow]");
  const joints = page.locator("[data-slot=flow-joint]");
  // It opens at work: the engine found values that set it off.
  await expect(map.getByText("si applica")).toBeVisible();
  const save = page.getByRole("button", { name: "Salva nella bozza" });
  await expect(save).toBeDisabled();

  // A group round the whole condition, with a second one: the panel is on it.
  const before = await joints.count();
  await list.getByRole("button", { name: "OR", exact: true }).click();
  await expect(joints).toHaveCount(before + 1);
  await expect(panel.getByLabel("Attributo")).toBeVisible();
  const [target] = model.attributes.filter((a) => ["quantity", "integer", "decimal"].includes(a.type));
  if (!target) throw new Error("the pack has no measure");
  await panel.getByLabel("Attributo").selectOption(target.id);
  await panel.getByLabel("Operatore").selectOption(">");
  await panel.getByLabel("Valore").fill("1234");
  await expect(panel.getByText(`${target.id} > 1234`)).toBeVisible();
  // NOT turns the operator round; dragging a condition onto a joint puts it in that group.
  await list.getByRole("button", { name: "NOT", exact: true }).click();
  await expect(panel.getByLabel("Operatore")).toHaveValue("<=");
  const conditions = map.getByText("Condizione", { exact: true });
  const had = await conditions.count();
  await list.getByRole("button", { name: "Condizione", exact: true }).dragTo(joints.last());
  await expect(conditions).toHaveCount(had + 1);
  await panel.getByRole("button", { name: "Rimuovi" }).click();
  await expect(conditions).toHaveCount(had);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rule-edit.png` });

  // Not saved yet: another view and back, and it is still there.
  await page.getByRole("radio", { name: "Struttura" }).click();
  await page.waitForURL(/structure/);
  await page.getByRole("radio", { name: "Regole" }).click();
  await page.waitForURL(/rules/);
  await list.getByRole("button", { name: called(rule) }).click();
  await expect(page.getByText("modifiche da salvare")).toBeVisible();
  await save.click();
  await expect(page.getByText("modifiche da salvare")).toBeHidden();
  await page.reload();
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await expect(joints).toHaveCount(before + 1);
  await expect(panel.getByText(`${target.id} ≤ 1234`)).toBeVisible();

  // A new Rule, from nothing.
  await list.getByRole("button", { name: "Nuova regola" }).click();
  await panel.getByLabel("Nome").fill("Prova nuova");
  await list.getByRole("button", { name: "Condizione", exact: true }).click();
  // A condition on a choice says nothing until an option is ticked, and there is nothing to save.
  await expect(panel.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await panel.getByRole("checkbox").first().click();
  await list.getByRole("button", { name: "Azione", exact: true }).click();
  await panel.getByLabel("Azione").selectOption("hide");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rule-new.png` });
  await save.click();
  await expect(page).toHaveURL(/rules\/prova_nuova$/);
  await expect(list.getByRole("button", { name: "Prova nuova" })).toBeVisible();
});

test("the app's menu opens and closes from every view, and the map gives it the room", async ({ page }) => {
  const { url } = await windowDraft(page);
  const product = url.replace("/editor", "");
  await page.setViewportSize({ width: 1440, height: 900 });
  const button = page.getByRole("button", { name: "Mostra o nascondi la barra laterale" });
  const views = page.getByRole("radiogroup", { name: "Fasi del lavoro sul modello" });
  const left = async () => (await views.boundingBox())?.x ?? 0;
  for (const path of [
    "/editor",
    "/editor?view=list",
    "/rules/first-rule",
    "/dependencies",
    "/structure",
    "/simulate?view=graph",
    "/simulate",
    "/versions/compare?view=graph&to=draft",
    "/versions/compare",
  ]) {
    await page.goto(`${product}${path}`);
    // Folded once the page answers.
    await expect.poll(left, path).toBe(25);
    await expect(button).toBeEnabled();
    await button.click();
    await expect.poll(left, `${path}: open`).toBeGreaterThan(200);
    // Still open once things settle: nothing folds it back.
    await page.waitForTimeout(400);
    expect(await left(), `${path}: stays open`).toBeGreaterThan(200);
    await button.click();
    await expect.poll(left, `${path}: closed`).toBe(25);
  }

  // Opened in a view, it stays open in the next one and out of them.
  await page.goto(url);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await expect.poll(left).toBe(25);
  await button.click();
  await expect.poll(left).toBeGreaterThan(200);
  await page.getByRole("radio", { name: "Struttura" }).click();
  await page.waitForURL(/structure/);
  await expect.poll(left).toBeGreaterThan(200);

  // The panel on the right has its own button.
  await page.getByRole("button", { name: "Chiudi il pannello" }).click();
  await expect(page.locator("[data-slot=flow-panel]")).toBeHidden();
  await page.getByRole("button", { name: "Apri il pannello" }).click();
  await expect(page.locator("[data-slot=flow-panel]")).toBeVisible();
});

test("a change shows the condition as it is, the engine's warning is said everywhere, every link has a direction", async ({
  page,
}) => {
  const { url } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  const outline = page.getByRole("complementary", { name: "Elementi" });
  const panel = page.getByRole("complementary", { name: "Proprietà" });
  const dialog = page.getByRole("dialog");
  // A condition on a formula names the formula, not the first attribute.
  await outline.getByRole("button", { name: "Vetro di sicurezza", exact: true }).click();
  await panel.getByRole("button", { name: "Modifica", exact: true }).click();
  await expect(dialog.locator('select[id^="cond-attr-"]')).toHaveValue("area_mm2");
  await expect(dialog.locator('input[id^="cond-value-"]')).toHaveValue("3500000");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/dialog-formula.png` });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  // One on several options shows them all.
  await outline.getByRole("button", { name: "Altezza dei profili", exact: true }).click();
  await panel.getByRole("button", { name: "Modifica", exact: true }).click();
  await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(3);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/dialog-options.png` });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  // The Rule stands in the middle, with what it reads before it and what it changes after; every line says what it is.
  await outline.getByRole("button", { name: "Colori alluminio", exact: true }).click();
  await page.getByRole("radio", { name: "Solo collegati" }).click();
  const lines = page.locator(".react-flow__edge-path");
  await expect.poll(() => lines.count()).toBeLessThan(6);
  await expect(page.locator(".react-flow__edge-path[marker-end]")).toHaveCount(await lines.count());
  const map = page.locator(".react-flow");
  await expect(map.getByText("se", { exact: true })).toBeVisible();
  await expect(map.getByText("allora propone", { exact: true }).first()).toBeVisible();
  const left = async (name: string) =>
    (await map.locator("[data-slot=flow-node]", { hasText: name }).first().boundingBox())?.x ?? Number.NaN;
  const rule = await left("Colori alluminio");
  expect(await left("Vetro e colori")).toBeGreaterThan(rule);
  expect(
    await map
      .locator("[data-slot=flow-node]")
      .first()
      .boundingBox()
      .then((b) => b?.x),
  ).toBeLessThan(rule);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/linked-arrows.png` });

  // A Rule that can never apply: the bar does not call it valid.
  await page.goto(`${url.replace("/editor", "/rules")}/r_vetro_sicurezza`);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await expect(page.getByText("● valida")).toBeVisible();
  await page
    .getByRole("complementary", { name: "Regole e vincoli" })
    .getByRole("button", { name: "AND", exact: true })
    .click();
  // The condition starts with nothing chosen; with the first type of window it is one no window meets.
  await page.getByRole("complementary", { name: "Proprietà della regola" }).getByRole("checkbox").first().click();
  await expect(page.getByText("● con un avviso")).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rule-warned.png` });
});

test("a draft goes from review to published without leaving the editor", async ({ page, browser }) => {
  const { url } = await windowDraft(page);
  const admin = await inviteAdmin(browser, page);
  const approve = (p: Page) => p.getByRole("button", { name: "Approva", exact: true });
  const send = page.getByRole("button", { name: "Invia in revisione" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await admin.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await send.click();
  // Whoever asks does not approve: the bar says who it waits for.
  await expect(page.getByText("Aspetta il sì di un’altra persona")).toBeVisible();
  await expect(approve(page)).toHaveCount(0);
  await admin.goto(url);
  await approve(admin).click();
  await expect(admin.getByRole("button", { name: "Pubblica", exact: true })).toBeVisible();

  // A change takes the approval away, and says so.
  await page.goto(url);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await page
    .getByRole("complementary", { name: "Elementi" })
    .getByRole("button", { name: "Vetro di sicurezza", exact: true })
    .click();
  const panel = page.getByRole("complementary", { name: "Proprietà" });
  await panel.getByLabel("Priorità").fill("7");
  await panel.getByLabel("Messaggio").click();
  await expect(page.getByText("La bozza era approvata")).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/reopened.png` });
  await page.getByRole("button", { name: "Ho capito" }).click();
  await expect(page.getByText("La bozza era approvata")).toHaveCount(0);

  await send.click();
  await expect(send).toHaveCount(0);
  await admin.reload();
  await approve(admin).click();
  // Publishing is a stage of its own too: what changes, and the way on.
  await page.getByRole("radio", { name: "Pubblica" }).click();
  await expect(page).toHaveURL(/versions\/compare/);
  await page.getByRole("button", { name: "Pubblica", exact: true }).click();
  const confirm = page.getByRole("alertdialog");
  // Who approved, by the name they gave on joining.
  await expect(confirm.getByText("Anna Verdi")).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/editor-publish.png` });
  await confirm.getByRole("button", { name: "Pubblica v1" }).click();
  await expect(confirm).toHaveCount(0);
  await page.getByRole("radio", { name: "Costruisci" }).click();
  await expect(page).toHaveURL(/\/editor$/);
  // Nothing has changed since: there is no draft yet, on this page or on the others.
  await expect(page.getByText("v1 pubblicata", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/bozza #/i)).toHaveCount(0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/no-draft.png` });

  // The next draft can be thrown away from the same bar.
  await page
    .getByRole("complementary", { name: "Elementi" })
    .getByRole("button", { name: "Vetro di sicurezza", exact: true })
    .click();
  await panel.getByLabel("Priorità").fill("9");
  await panel.getByLabel("Messaggio").click();
  // The first change opens it.
  await expect(page.getByText(/^Bozza #\d+$/)).toBeVisible();
  await expect(page.getByText("v1 → ", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Scarta la bozza" }).click();
  await expect(confirm.getByText(/v1/).first()).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/discard.png` });
  await confirm.getByRole("button", { name: /^Scarta/ }).click();
  await expect(confirm).toHaveCount(0);
  await expect(page.getByText("nessuna modifica", { exact: true })).toBeVisible();

  // The product's page has one way to the editor, and the old address of its tab leads there.
  await page.goto(url.replace("/editor", "?tab=editor"));
  await expect(page).toHaveURL(/\/editor$/);
  await page.goto(url.replace("/editor", ""));
  await expect(page.getByRole("tab", { name: "Editor" })).toHaveCount(0);
});

test("a new attribute can propose a value, the engine speaks the modeler's language, what turns a module on is linked", async ({
  page,
}) => {
  const { url, model } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  const outline = page.getByRole("complementary", { name: "Elementi" });
  const panel = page.getByRole("complementary", { name: "Proprietà" });
  const dialog = page.getByRole("dialog");
  // It opens with its three columns in sight, constraints included.
  const canvas = await page.locator("[data-slot=flow]").boundingBox();
  const last = await page
    .locator("[data-slot=flow-node]")
    .filter({ hasText: /Vincolo/i })
    .first()
    .boundingBox();
  expect((last?.x ?? 0) + (last?.width ?? 0)).toBeLessThanOrEqual((canvas?.x ?? 0) + (canvas?.width ?? 0));
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/opening.png` });

  await outline.getByRole("button", { name: "Attributo" }).click();
  await dialog.getByLabel("Nome").fill("Garanzia estesa");
  await dialog.getByLabel("Tipo").selectOption("boolean");
  await dialog.getByLabel("Valore proposto").selectOption("false");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/attribute-default.png` });
  await dialog.getByRole("button", { name: "Salva" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(panel.getByLabel("Valore proposto")).toHaveValue("false");

  // The attribute that turns a module on says so, from both ends.
  const optional = model.modules.find((m) => m.toggle);
  const toggle = model.attributes.find((a) => a.id === optional?.toggle);
  if (!optional || !toggle) throw new Error("the pack has no optional module");
  await outline
    .getByRole("button", { name: toggle.label ?? toggle.id, exact: true })
    .first()
    .click();
  await expect(panel.getByText("Attiva", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Solo collegati" }).click();
  await expect(page.locator(".react-flow__edge").getByText("attiva", { exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/toggle-linked.png` });
  await page.getByRole("radio", { name: "Tutto" }).click();

  // An attribute goes: what used it says which one is missing, in words.
  await outline.getByRole("button", { name: "Altezza (mm)", exact: true }).click();
  await panel.getByRole("button", { name: "Elimina" }).click();
  await expect(panel.getByText("Usa «altezza», che nel modello non c’è più.").first()).toBeVisible();
  await expect(panel.getByText("type_error")).toHaveCount(0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/engine-words.png` });
});

test("one question makes a Rule or a Constraint: propose, oblige, forbid", async ({ page }) => {
  const { url } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  const outline = page.getByRole("complementary", { name: "Elementi" });
  const panel = page.getByRole("complementary", { name: "Proprietà" });
  const dialog = page.getByRole("dialog", { name: "Cosa vuoi fare?" });
  const open = () => outline.getByRole("button", { name: "Regola o vincolo" }).click();

  // To propose makes a Rule; what a Constraint does is not among its actions.
  await open();
  await expect(dialog.getByRole("radio", { name: /Proporre un valore/ })).toBeChecked();
  await dialog.getByLabel("Nome").fill("Vetro di partenza");
  await dialog.getByLabel("Attributo").selectOption("vetro");
  await expect(dialog.getByLabel("Attributo")).toHaveValue("vetro");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/intent-propose.png` });
  await dialog.getByRole("button", { name: "Crea la regola" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(outline.getByRole("button", { name: "Vetro di partenza", exact: true })).toBeVisible();
  await expect(panel.getByText("Regola · Vetro di partenza")).toBeVisible();

  // To forbid makes a Constraint, written as what must hold.
  await open();
  await dialog.getByText("Vietare", { exact: true }).click();
  await dialog.getByLabel("Nome").fill("Niente misure enormi");
  await dialog.getByRole("button", { name: "Aggiungi condizione" }).nth(1).click();
  // On a choice nothing is ticked beforehand: there is no Constraint until an option is said.
  await dialog.getByLabel("Attributo").selectOption("materiale");
  await dialog.getByLabel("Messaggio").fill("Non si produce");
  await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(dialog.getByText("Scegli almeno un’opzione.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Crea il vincolo" })).toBeDisabled();
  await dialog.getByRole("checkbox").first().click();
  await expect(dialog.getByRole("button", { name: "Crea il vincolo" })).toBeEnabled();
  await dialog.getByLabel("Attributo").selectOption("larghezza");
  await dialog.getByLabel("Operatore").selectOption(">");
  await dialog.getByRole("spinbutton", { name: "Valore" }).fill("3200");
  await dialog.getByLabel("Messaggio").fill("Oltre 3200 mm non si produce");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/intent-forbid.png` });
  await dialog.getByRole("button", { name: "Crea il vincolo" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(panel.getByText("Vincolo · Niente misure enormi")).toBeVisible();
  await panel.getByRole("button", { name: "Modifica", exact: true }).click();
  const edit = page.getByRole("dialog");
  await expect(edit.getByText("Deve valere")).toBeVisible();
  await expect(edit.getByLabel("Operatore")).toHaveValue("<=");
});

test("a formula written as text: the engine corrects it while it is typed, values try it, it is saved (D7, D34)", async ({
  page,
}) => {
  const { url, model } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await expect(page.locator(".react-flow__edge").first()).toBeAttached();
  const nodes = page.locator("[data-slot=flow-node]");
  const total = await nodes.count();
  const formula = model.formulas[0];
  if (!formula) throw new Error("the pack has no formula");
  await page
    .getByRole("complementary", { name: "Elementi" })
    .getByRole("button", { name: called(formula), exact: true })
    .click();
  const panel = page.getByRole("complementary", { name: "Proprietà" });
  const text = panel.getByLabel("Espressione");
  const save = panel.getByRole("button", { name: "Salva nella bozza" });
  const was = await text.inputValue();
  await expect(save).toBeDisabled();

  // A slip of the keys: said in words, with the name that was meant to put in its place.
  await text.fill("larghezzza / 1000");
  await expect(panel.getByText("«larghezzza» non è un attributo né una formula del modello.")).toBeVisible();
  await expect(save).toBeDisabled();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/formula-wrong.png` });
  await panel.getByRole("button", { name: "larghezza", exact: true }).click();
  await expect(text).toHaveValue("larghezza / 1000");
  // What it would do to the rest of the model is said before saving it.
  await expect(panel.getByText("Scritta così, il motore segnala")).toBeVisible();
  await expect(panel.getByText("Vetro di sicurezza").first()).toBeVisible();
  await text.fill("larghezza * (altezza + 1)");
  await expect(panel.getByText("Il motore la accetta")).toBeVisible();

  // A function from the list goes where the caret is.
  await text.fill("");
  await panel.getByRole("button", { name: "Inserisci" }).click();
  await page.getByPlaceholder("Cerca un attributo o una funzione").fill("eccesso");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/formula-insert.png` });
  await page.getByRole("option", { name: /Arrotonda per eccesso/ }).click();
  await expect(text).toHaveValue("ceil(");
  await text.pressSequentially("larghezza / 1000)");
  await panel.getByLabel("Larghezza (mm)").fill("1500");
  await expect(panel.getByText(/^2( |$)/)).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/formula.png` });
  await save.click();
  await expect(save).toBeDisabled();
  await page.reload();
  await expect(page.locator(".react-flow__edge").first()).toBeAttached();
  await page
    .getByRole("complementary", { name: "Elementi" })
    .getByRole("button", { name: called(formula), exact: true })
    .click();
  await expect(text).toHaveValue("ceil(larghezza / 1000)");
  await page.getByRole("button", { name: "Annulla", exact: true }).click();
  await expect(text).toHaveValue(was);

  // A new one, from the column on the left.
  await page.getByRole("button", { name: "Formula", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome").fill("Perimetro");
  await dialog.getByLabel("Espressione").fill("2 * (larghezza + altezza)");
  await dialog.getByLabel("Unità").selectOption("mm");
  await dialog.getByRole("button", { name: "Salva nella bozza" }).click();
  await expect(dialog).toBeHidden();
  await expect(nodes).toHaveCount(total + 1);
  await expect(panel.getByText("Perimetro", { exact: true })).toBeVisible();
});

test("a Constraint built on the map: when, what must hold, a condition written as text, saved (D37)", async ({
  page,
}) => {
  const { url, model } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await expect(page.locator(".react-flow__edge").first()).toBeAttached();
  const weight = model.constraints.find((c) => c.id === "c_peso_anta") ?? model.constraints[0];
  if (!weight) throw new Error("the pack has no constraint");
  await page
    .getByRole("complementary", { name: "Elementi" })
    .getByRole("button", { name: called(weight), exact: true })
    .click();
  await page.getByRole("link", { name: "Modifica la condizione" }).click();
  await expect(page).toHaveURL(new RegExp(`/constraints/${weight.id}$`));
  const panel = page.getByRole("complementary", { name: "Proprietà del vincolo" });
  await expect(panel.getByLabel("Gravità")).toHaveValue(weight.severity);
  await expect(page.getByText("rispettato", { exact: true })).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/constraint.png` });

  // A new one: what must hold, then the case it is asked in.
  await page.getByRole("button", { name: "Nuovo vincolo" }).click();
  await panel.getByLabel("Nome").fill("Rosso solo piccolo");
  await panel.getByLabel("Messaggio").fill("Le finestre scorrevoli grandi vanno verificate");
  await page.getByRole("button", { name: "Condizione", exact: true }).click();
  await panel.getByLabel("Attributo").selectOption("larghezza");
  await panel.getByLabel("Operatore").selectOption("<=");
  await panel.getByLabel("Valore").fill("2000");
  await panel.getByRole("button", { name: "Solo quando…" }).click();
  await panel.getByLabel("Attributo").selectOption("tipologia");
  await expect(page.getByRole("button", { name: "Salva nella bozza" })).toBeDisabled();
  await panel.getByRole("checkbox").first().click();
  await expect(page.getByRole("button", { name: "SE", exact: true }).first()).toBeVisible();
  await expect(panel.getByText(/^must larghezza ≤ 2000$/)).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/constraint-new.png` });
  await page.getByRole("button", { name: "Salva nella bozza" }).click();
  await expect(page).toHaveURL(/\/constraints\/rosso_solo_piccolo$/);
  await expect(page.getByText("da salvare")).toBeHidden();
  await page.reload();
  await expect(page.getByRole("button", { name: "SE", exact: true }).first()).toBeVisible();

  await expect(page.locator(".react-flow__edge").first()).toBeVisible();

  // From here to a Rule, and back with the browser.
  const rule = model.rules[0];
  if (!rule) throw new Error("the pack has no rule");
  await page.getByRole("button", { name: called(rule), exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/rules/${rule.id}$`));
  await expect(page.getByRole("complementary", { name: "Proprietà della regola" })).toBeVisible();
  await page.goBack();
  await expect(panel).toBeVisible();
});

test("the engine's verdict in every view, and in a form before it is saved (F3.2.3, D25)", async ({ page }) => {
  const { url } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await expect(page.locator(".react-flow__edge").first()).toBeAttached();
  await expect(page.getByText("● Nessun problema")).toBeVisible();

  // A Rule that can never fire: said while its form is still open.
  await page.getByRole("complementary", { name: "Elementi" }).getByRole("button", { name: "Regola o vincolo" }).click();
  const form = page.getByRole("dialog", { name: "Cosa vuoi fare?" });
  await form.getByLabel("Nome").fill("Mai vera");
  await form.getByRole("button", { name: "Aggiungi condizione" }).click();
  await form.getByLabel("Attributo").first().selectOption("larghezza");
  await form.getByLabel("Operatore").selectOption(">");
  const value = form.getByRole("spinbutton", { name: "Valore" });
  await value.fill("99000");
  await expect(form.getByText("Scritta così, il motore segnala")).toBeVisible();
  await expect(form.getByRole("status").getByText("Mai vera")).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/verdict-form.png` });
  await value.fill("1000");
  await expect(form.getByText("Scritta così, il motore segnala")).toBeHidden();
  await value.fill("99000");
  await form.getByRole("button", { name: "Crea la regola" }).click();
  await expect(form).toHaveCount(0);

  // The same count in another view: it opens the list, and the finding opens its element on the map.
  const count = page.getByRole("button", { name: "● 1 avviso" });
  await expect(count).toBeVisible();
  await page.getByRole("radio", { name: "Struttura" }).click();
  await expect(page).toHaveURL(/\/structure$/);
  await count.click();
  const verdict = page.getByRole("dialog");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/verdict.png` });
  await verdict.getByRole("button", { name: "Mai vera" }).click();
  await expect(page).toHaveURL(/\/editor\?el=rule:mai_vera/);
  const panel = page.getByRole("complementary", { name: "Proprietà" });
  await expect(panel.getByText("Mai vera", { exact: true })).toBeVisible();

  // In the builder it follows what is written, before saving.
  await panel.getByRole("link", { name: "Modifica la condizione" }).click();
  await expect(count).toBeVisible();
  await expect(page.locator(".react-flow__edge").first()).toBeAttached();
  await page.locator("[data-slot=flow-node]", { hasText: "Condizione" }).click();
  await page.getByRole("complementary", { name: "Proprietà della regola" }).getByLabel("Valore").fill("1000");
  await expect(page.getByText("● Nessun problema")).toBeVisible();
});

test("a refusal stays with its form, a new attribute comes into sight, the small map can be put away (D3)", async ({
  page,
}) => {
  const { url } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await expect(page.locator(".react-flow__edge").first()).toBeAttached();
  const outline = page.getByRole("complementary", { name: "Elementi" });
  await outline.getByRole("button", { name: "Attributo", exact: true }).click();
  const form = page.getByRole("dialog");
  const save = form.getByRole("button", { name: "Salva" });
  await form.getByLabel("Nome").fill("Finitura");
  // A choice without options is not an attribute yet.
  await expect(save).toBeDisabled();
  await form.getByLabel("Opzioni").fill("Lucida\nOpaca");
  await save.click();
  await expect(form).toHaveCount(0);
  await expect(page.locator("[data-slot=flow-node]", { hasText: "Finitura" })).toBeInViewport();

  // The same id again: refused, and what was written is still there.
  await outline.getByRole("button", { name: "Attributo", exact: true }).click();
  await form.getByLabel("Nome").fill("Finitura");
  await form.getByLabel("Opzioni").fill("Una\nDue");
  await save.click();
  await expect(form.getByRole("alert")).toBeVisible();
  await expect(form.getByLabel("Opzioni")).toHaveValue("Una\nDue");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/refused.png` });
  await page.keyboard.press("Escape");
  await expect(form).toHaveCount(0);
  await expect(page.getByText("Esiste già un elemento")).toHaveCount(0);

  const small = page.locator(".react-flow__minimap");
  await expect(small).toBeVisible();
  await page.getByRole("button", { name: "Mappa d’insieme" }).click();
  await expect(small).toHaveCount(0);
});

test("lines drawn by hand: a condition for a Rule, a Rule between two attributes, what cannot be joined (F3.7.3)", async ({
  page,
}) => {
  const { url, model } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await expect(page.locator(".react-flow__edge").first()).toBeAttached();
  const panel = page.getByRole("complementary", { name: "Proprietà" });
  const outline = page.getByRole("complementary", { name: "Elementi" });
  const form = page.getByRole("dialog");
  const rule = model.rules[0];
  if (!rule) throw new Error("the pack has no rule");
  /** From the dot at the end of a row to the middle of something else on the map. */
  const draw = async (row: string, to: Locator) => {
    const start = page.locator(`[data-row="${row}"]`).first();
    await start.hover();
    const dot = await start.locator("[data-slot=flow-draw]").boundingBox();
    const end = await to.boundingBox();
    if (!dot || !end) throw new Error("not on the screen");
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2, end.y + 20, { steps: 8 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/link-drawing.png` });
    await page.mouse.up();
  };

  // What the Rule touches, and what it reads one thing more of.
  await outline.getByRole("button", { name: called(rule), exact: true }).click();
  await panel.getByRole("button", { name: "Collega", exact: true }).click();
  await form.getByLabel("A cosa").selectOption("attribute:altezza");
  await form.getByRole("button", { name: "Continua" }).click();
  await expect(form.getByLabel("Azione")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(form).toHaveCount(0);

  // Two rows of the same card: a Rule of its own, both ends already in it.
  await outline.getByRole("button", { name: "Larghezza (mm)", exact: true }).click();
  await page.waitForTimeout(500);
  await draw("larghezza", page.locator('[data-row="altezza"]').first());
  await expect(page.getByRole("dialog", { name: "Cosa vuoi fare?" })).toBeVisible();
  await expect(form.getByLabel("Attributo").first()).toHaveValue("larghezza");
  await expect(form.getByLabel("Attributo").last()).toHaveValue("altezza");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/link-new.png` });
  await page.keyboard.press("Escape");
  await expect(form).toHaveCount(0);

  // To the Rule itself: one condition more, saved.
  await page.getByRole("radio", { name: "Solo collegati" }).click();
  await page.waitForTimeout(500);
  const target = page.locator('.react-flow__node[data-id^="constraint:"]').first();
  const id = (await target.getAttribute("data-id"))?.split(":")[1] ?? "";
  await draw("larghezza", target);
  await expect(form.getByText("Il vincolo si applica solo se")).toBeVisible();
  await form.getByLabel("Operatore").selectOption(">");
  await form.getByRole("spinbutton", { name: "Valore" }).fill("700");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/link-condition.png` });
  await form.getByRole("button", { name: "Collega e salva nella bozza" }).click();
  await expect(form).toHaveCount(0);
  await expect(panel.getByText(id, { exact: true })).toBeVisible();
  await expect(panel.getByText(/Larghezza \(mm\) > 700 ⇒/)).toBeVisible();
});
