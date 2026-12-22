import { describe, expect, it } from "vitest";
import { pb300Model, pb300PriceList } from "../sectors/pb300.ts";
import type { DraftDocument } from "../src/commands.ts";
import { simulate } from "../src/testing.ts";
import { roundTrip } from "./helpers.ts";

const doc = { model: roundTrip(pb300Model), priceLists: [roundTrip(pb300PriceList)] } as unknown as DraftDocument;

describe("simulating a configuration (board E4)", () => {
  it("prices a valid pergola and says which rules hold", () => {
    const s = simulate(doc, {}, "2026-12-21");
    expect(s.status).toBe("valid");
    expect(s.gross).not.toBeNull();
    expect(s.steps.every((x) => x.state !== "violated")).toBe(true);
    expect(s.steps.find((x) => x.id === "r_07")?.kind).toBe("rule");
  });

  it("names the constraint a recessed, deep pergola breaks, and gives no price", () => {
    const s = simulate(doc, { larghezza: 5000, profondita: 3500, installazione: "incasso" }, "2026-12-21");
    expect(s.status).toBe("invalid");
    expect(s.violations).toBe(1);
    expect(s.gross).toBeNull();
    expect(s.steps.filter((x) => x.state === "violated").map((x) => x.id)).toHaveLength(1);
  });

  it("is deterministic: the same inputs give the same simulation", () => {
    const sel = { larghezza: 4000, installazione: "addossata" };
    expect(simulate(doc, sel, "2026-12-21")).toEqual(simulate(doc, sel, "2026-12-21"));
  });
});
