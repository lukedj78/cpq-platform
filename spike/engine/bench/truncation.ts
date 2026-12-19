/** Counts propagation runs that hit the revision cap (reported as `truncated`). */
import { availableValues, compile } from "../src/engine.js";
import { pergolaCm, windowCm } from "../test/helpers.js";
import { randomWalk } from "../test/walk.js";
import { syntheticModel } from "./synthetic.js";
for (const cm of [windowCm(), pergolaCm(), ...[1, 2, 3, 4, 5].map((seed) => compile(syntheticModel({ seed })))]) {
  let n = 0;
  let t = 0;
  for (let s = 1; s <= 10; s++)
    for (const st of randomWalk(cm, s * 7919, 100, { lookahead: false }).steps) {
      n++;
      if (availableValues(cm, st.selections).stats.truncated) t++;
    }
  console.log(cm.model.id, "truncated", t, "/", n);
}
