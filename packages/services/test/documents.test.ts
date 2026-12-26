import { describe, expect, it } from "vitest";
import { documentsService as docs, documentPolicy, documentPrefix } from "../src/documents.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, modeler, organizations, sales, setup } from "./harness.ts";

const pdf = "application/pdf";
const file = (name: string, over: Record<string, unknown> = {}) => ({
  name,
  contentType: pdf,
  sizeBytes: 3_200_000,
  pathname: `${documentPrefix("org-a")}x1/${name}`,
  ...over,
});

describe("documents eve reads (F4.2.1, boards F2, F10)", () => {
  it("records a product's uploaded files and lists them newest first, with a first guess of their kind", async () => {
    const db = await setup();
    await organizations(db, "org-a");
    const { product } = await publishedDoor(db);
    await docs.record(db, modeler, { ...file("listino_2027.pdf"), productId: product.id }, new Date("2026-12-02"));
    await docs.record(
      db,
      modeler,
      { ...file("foto_cantiere.jpg", { contentType: "image/jpeg" }), productId: product.id },
      new Date("2026-12-03"),
    );
    await docs.record(db, modeler, file("generale.pdf"));
    const list = await docs.list(db, sales, { productId: product.id });
    expect(list.map((d) => [d.name, d.kind, d.status])).toEqual([
      ["foto_cantiere.jpg", "image", "uploaded"],
      ["listino_2027.pdf", "price_list", "uploaded"],
    ]);
    expect((await docs.list(db, sales)).map((d) => d.name)).toEqual(["generale.pdf"]);
  });

  it("refuses a file of another type, too large, or outside the organization's own place in the store", async () => {
    const db = await setup();
    await organizations(db, "org-a", "org-b");
    expect(await code(docs.record(db, modeler, file("a.exe", { contentType: "application/x-msdownload" })))).toBe(
      "invalid",
    );
    expect(await code(docs.record(db, modeler, file("a.pdf", { sizeBytes: documentPolicy.maxBytes + 1 })))).toBe(
      "invalid",
    );
    expect(await code(docs.record(db, modeler, file("a.pdf", { pathname: `${documentPrefix("org-b")}x/a.pdf` })))).toBe(
      "invalid",
    );
    expect(await code(docs.record(db, modeler, file("a.pdf", { productId: "nope" })))).toBe("not_found");
  });

  it("lets only who may change models upload and remove, and keeps each organization's documents its own", async () => {
    const db = await setup();
    await organizations(db, "org-a", "org-b");
    expect(await code(docs.record(db, sales, file("a.pdf")))).toBe("forbidden");
    const { id } = await docs.record(db, modeler, file("a.pdf"));
    expect(await docs.list(db, ctx("u-b", "owner", "org-b"))).toEqual([]);
    expect(await code(docs.get(db, ctx("u-b", "owner", "org-b"), id))).toBe("not_found");
    expect((await docs.get(db, sales, id)).pathname).toBe(`${documentPrefix("org-a")}x1/a.pdf`);
    expect(await code(docs.remove(db, ctx("u-b", "owner", "org-b"), id))).toBe("not_found");
    expect(await code(docs.remove(db, sales, id))).toBe("forbidden");
    expect(await docs.remove(db, modeler, id)).toEqual({ pathnames: [`${documentPrefix("org-a")}x1/a.pdf`] });
    expect(await docs.list(db, sales)).toEqual([]);
  });
  it("records how reading a document went, and keeps its Markdown in the organization's place (F4.2.2)", async () => {
    const db = await setup();
    await organizations(db, "org-a", "org-b");
    const { id } = await docs.record(db, modeler, file("a.pdf"));
    await docs.setConversion(db, modeler, id, { status: "converting" });
    expect((await docs.get(db, sales, id)).status).toBe("converting");
    const md = `${documentPrefix("org-a")}x1/a.pdf.md`;
    await docs.setConversion(db, modeler, id, { status: "ready", markdownPathname: md, pages: 2 });
    expect(await docs.get(db, sales, id)).toMatchObject({ status: "ready", pages: 2 });
    expect((await docs.remove(db, modeler, id)).pathnames).toEqual([`${documentPrefix("org-a")}x1/a.pdf`, md]);
    const other = await docs.record(db, modeler, file("b.pdf"));
    expect(
      await code(
        docs.setConversion(db, modeler, other.id, {
          status: "ready",
          markdownPathname: `${documentPrefix("org-b")}b.md`,
          pages: 1,
        }),
      ),
    ).toBe("invalid");
    expect(await code(docs.setConversion(db, sales, other.id, { status: "converting" }))).toBe("forbidden");
    expect(await code(docs.setConversion(db, ctx("u-b", "owner", "org-b"), other.id, { status: "converting" }))).toBe(
      "not_found",
    );
    await docs.setConversion(db, modeler, other.id, { status: "failed", error: "needsOcr" });
    expect((await docs.get(db, sales, other.id)).status).toBe("failed");
  });
  it("keeps a document's passages, in order, and only the last reading's (F4.2.3)", async () => {
    const db = await setup();
    await organizations(db, "org-a", "org-b");
    const { id } = await docs.record(db, modeler, file("a.pdf"));
    const md = `${documentPrefix("org-a")}x1/a.pdf.md`;
    const passages = [
      { position: 0, page: 1, heading: "Listino", text: "Prezzo base 120 euro." },
      { position: 1, page: 2, heading: "Vincoli", text: "Larghezza massima 3000 mm." },
    ];
    await docs.setConversion(db, modeler, id, { status: "ready", markdownPathname: md, pages: 2, passages });
    expect(await docs.passages(db, sales, id)).toEqual(passages);
    await docs.setConversion(db, modeler, id, {
      status: "ready",
      markdownPathname: md,
      pages: 2,
      passages: [passages[1]!],
    });
    expect((await docs.passages(db, sales, id)).map((p) => p.text)).toEqual(["Larghezza massima 3000 mm."]);
    expect(await code(docs.passages(db, ctx("u-b", "owner", "org-b"), id))).toBe("not_found");
    await docs.remove(db, modeler, id);
    expect(await code(docs.passages(db, sales, id))).toBe("not_found");
  });

  it("reads a long document in parts, none lost, and only once it is ready (F4.3)", async () => {
    const db = await setup();
    await organizations(db, "org-a");
    const { id } = await docs.record(db, modeler, file("a.pdf"));
    expect(await code(docs.read(db, modeler, id))).toBe("conflict");
    const passages = Array.from({ length: 50 }, (_, position) => ({
      position,
      page: 1,
      heading: null,
      text: `${position} `.repeat(300),
    }));
    const md = `${documentPrefix("org-a")}x1/a.pdf.md`;
    await docs.setConversion(db, modeler, id, { status: "ready", markdownPathname: md, pages: 1, passages });
    const seen: number[] = [];
    let from: number | null = 0;
    let readings = 0;
    while (from !== null) {
      const r: Awaited<ReturnType<typeof docs.read>> = await docs.read(db, modeler, id, from);
      seen.push(...r.passages.map((p) => p.position));
      from = r.next;
      readings++;
    }
    expect(seen).toEqual(passages.map((p) => p.position));
    expect(readings).toBeGreaterThan(1);
  });
});
