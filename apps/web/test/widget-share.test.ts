import type { DraftDocument } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { allowedPage, SHARE_PARAM, sharedSelections, shareLink, shareToken } from "@/lib/widget/share";

const document = {
  model: {
    attributes: [
      { id: "material", type: "enum", label: "Materiale", options: [{ id: "alu" }, { id: "pvc" }] },
      { id: "width", type: "quantity", unit: "mm" },
      { id: "note", type: "string" },
    ],
  },
} as unknown as DraftDocument;

describe("a configuration shared as a link (F6.8.6)", () => {
  it("opens on the same choices", () => {
    const selections = { material: "alu", width: 1200, note: "Città è più bella" };
    expect(sharedSelections(shareToken(selections), document)).toEqual({ selections, dropped: [] });
  });

  it("keeps only the product's own attributes, and nothing from a link it can't read", () => {
    const none = { selections: {}, dropped: [] };
    expect(sharedSelections(shareToken({ material: "alu", other: "x" }), document)).toEqual({
      selections: { material: "alu" },
      dropped: [],
    });
    expect(sharedSelections("%%%not-a-token", document)).toEqual(none);
    expect(sharedSelections(shareToken({ material: { nested: true } } as never), document)).toEqual(none);
    expect(sharedSelections(undefined, document)).toEqual(none);
  });

  it("lets go of a choice the version no longer has, and names its question", () => {
    expect(sharedSelections(shareToken({ material: "titanio", width: 1200 }), document)).toEqual({
      selections: { width: 1200 },
      dropped: ["Materiale"],
    });
    expect(sharedSelections(shareToken({ width: "largo", note: "ok" }), document)).toEqual({
      selections: { note: "ok" },
      dropped: ["width"],
    });
  });

  it("goes to the customer's page only on a domain the organization allowed", () => {
    const origins = ["https://www.valbrina.it"];
    expect(allowedPage("https://www.valbrina.it/finestre?x=1&cpq=old#top", origins)).toBe(
      "https://www.valbrina.it/finestre?x=1",
    );
    expect(allowedPage("https://evil.example/finestre", origins)).toBeNull();
    expect(allowedPage("javascript:alert(1)", origins)).toBeNull();
    const token = shareToken({ material: "alu" });
    expect(shareLink(token, "https://www.valbrina.it/finestre?x=1", "https://app/it/embed/v/f?page=p")).toBe(
      `https://www.valbrina.it/finestre?x=1&${SHARE_PARAM}=${token}`,
    );
    expect(shareLink(token, null, "https://app/it/embed/v/f?page=p&cpq=old")).toBe(
      `https://app/it/embed/v/f?${SHARE_PARAM}=${token}`,
    );
  });
});
