/** CPU profile helper: node --cpu-prof --import tsx bench/profile.ts */
import { availableValues, compile } from "../src/engine.js";
import { randomWalk } from "../test/walk.js";
import { syntheticModel } from "./synthetic.js";
const cm = compile(syntheticModel({ seed: 1 }));
const states = [];
for (let s = 1; s <= 5; s++) states.push(...randomWalk(cm, s * 7919, 100, { lookahead: false }).steps.map((x) => x.selections));
for (const s of states) availableValues(cm, s);
