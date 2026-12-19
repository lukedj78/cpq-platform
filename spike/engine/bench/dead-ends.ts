/** Prints dead ends found by random walks, with the conflict explanation. */
import { availableValues } from "../src/engine.js";
import { pergolaCm, windowCm } from "../test/helpers.js";
import { randomWalk } from "../test/walk.js";
import { compile } from "../src/engine.js";
import { syntheticModel } from "./synthetic.js";
const lookahead = !process.argv.includes("--no-lookahead");
const WALKS = 300;
for (const cm of [windowCm(), pergolaCm(), ...[1, 2, 3].map((seed) => compile(syntheticModel({ seed })))]) {
  const walks = cm.model.id.startsWith("synthetic") ? 60 : WALKS;
  let dead = 0;
  for (let s = 1; s <= walks; s++) {
    const w = randomWalk(cm, s, 100, { lookahead });
    if (!w.deadEnd) continue;
    if (dead++ < 3) {
      const prev = w.steps.at(-2)!.selections;
      const last = Object.keys(w.deadEnd).find((k) => !(k in prev))!;
      const dm = availableValues(cm, prev, { lookahead });
      const a = dm.attributes.find((x) => x.id === last)!;
      console.log(cm.model.id, "before:", JSON.stringify(prev), "\n  picked", last, "=", JSON.stringify(w.deadEnd[last]), "domain", JSON.stringify(a.range ?? a.options?.filter((o) => o.allowed).map((o) => o.id)), "\n  conflict", JSON.stringify(availableValues(cm, w.deadEnd, { lookahead }).conflict));
    }
  }
  console.log(cm.model.id, lookahead ? "with" : "without", "lookahead: dead ends", dead, "/", walks, "walks");
}
