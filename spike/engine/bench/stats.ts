import { availableValues } from "../src/engine.js";
import { pergolaCm, windowCm } from "../test/helpers.js";
import { randomWalk } from "../test/walk.js";
for (const [n, cm] of [["finestra", windowCm()], ["pergola", pergolaCm()]] as const) {
  const revs: number[] = [];
  for (let s = 1; s <= 40; s++) for (const st of randomWalk(cm, s).steps) revs.push(availableValues(cm, st.selections).stats.revisions);
  revs.sort((a, b) => a - b);
  console.log(n, "hard", cm.hard.length, "revisions p50", revs[revs.length >> 1], "p95", revs[Math.floor(revs.length * 0.95)], "max", revs.at(-1));
}
