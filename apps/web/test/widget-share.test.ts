import type { DraftDocument } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { allowedPage, SHARE_PARAM, sharedSelections, shareLink, shareToken } from "@/lib/widget/share";

const document = {
  model: { attributes: [{ id: "material" }, { id: "width" }, { id: "note" }] },
} as unknown as DraftDocument;

describe("a configuration shared as a link (F6.8.6)", () => {
  it("opens on the same choices", () => {
    const selections = { material: "alu", width: 1200, note: "Città è più bella" };
    expect(sharedSelections(shareToken(selections), document)).toEqual(selections);
  });

  it("keeps only the product's own attributes, and nothing from a link it can't read", () => {
    expect(sharedSelections(shareToken({ material: "alu", other: "x" }), document)).toEqual({ material: "alu" });
    expect(sharedSelections("%%%not-a-token", document)).toEqual({});
    expect(sharedSelections(shareToken({ material: { nested: true } } as never), document)).toEqual({});
    expect(sharedSelections(undefined, document)).toEqual({});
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
