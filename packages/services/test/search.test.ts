// Boards C23 and C24: a search finds what its words name, in the person's organization and within their role.
import type { Db } from "@cpq-platform/db";
import { beforeEach, expect, it } from "vitest";
import { modelService as m, searchService } from "../src/index.ts";
import { publishedDoor } from "./fixtures.ts";
import { ctx, line, modeler, owner, sales, setup } from "./harness.ts";

let db: Db;
beforeEach(async () => {
  db = await setup();
});
const find = (text: string, who = owner) => searchService.search(db, who, text);

it("finds a product and its rules whatever the case and the marks between words", async () => {
  await publishedDoor(db);
  const r = await find("PORTA");
  expect(r.products).toMatchObject([{ key: "porta", name: "Porta industriale", published: 1 }]);
  // By its product's name, not by its own words.
  expect(r.rules).toMatchObject([{ id: "acciaio_max", kind: "constraint", productKey: "porta", own: false }]);
  expect((await find("Acciaio-Max")).rules).toMatchObject([{ id: "acciaio_max", own: true }]);
  expect((await find("porta tenda")).products).toEqual([]);
});

it("lists what can be sold before what is still a draft", async () => {
  await m.createProduct(db, modeler, { configuratorId: await line(db), key: "porta_a", name: "Porta a libro" });
  await publishedDoor(db);
  expect((await find("porta")).products.map((p) => [p.key, p.published])).toEqual([
    ["porta", 1],
    ["porta_a", null],
  ]);
});

it("finds nothing without a word, and nothing of another organization", async () => {
  await publishedDoor(db);
  for (const text of ["", "  ", "--"]) expect((await find(text)).products).toEqual([]);
  expect(await find("porta", ctx("u-altro", "owner", "org-b"))).toEqual({
    products: [],
    quotes: [],
    configurations: [],
    customers: [],
    rules: [],
  });
});

it("gives a sales person what they may open", async () => {
  await publishedDoor(db);
  expect((await find("porta", sales)).products).toHaveLength(1);
});
