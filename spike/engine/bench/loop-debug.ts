import { resolve } from "../src/engine.js";
import { propagate } from "../src/propagate.js";
import { pergolaCm, windowCm } from "../test/helpers.js";
import { randomWalk } from "../test/walk.js";
for (const cm of [windowCm(), pergolaCm()]) {
  outer: for (let s = 1; s <= 40; s++) for (const st of randomWalk(cm, s).steps) {
    const r = resolve(cm, st.selections, { skipDefaults: true });
    if (r.propagation.revisions > 500) {
      console.log(cm.model.id, JSON.stringify(st.selections), r.propagation.revisions, r.propagation.truncated);
      const env = cm.attrs.map((a) => a.initial);
      // re-run with a hook: count revisions per constraint
      const counts = new Map<string, number>();
      const orig = cm.hard.map((c) => c);
      for (const [k, v] of Object.entries(st.selections)) { const i = cm.attrIndex.get(k)!; const d = resolve(cm, { [k]: v }, { skipDefaults: true }).env[i]!; env[i] = d; }
      let n = 0;
      const wrapped = { ...cm, hard: orig };
      const res = propagate(wrapped, env, {});
      console.log(res, cm.attrs.filter(a=>a.initial.t==="n").map(a => `${a.def.id}=${JSON.stringify((env[a.i] as any))}`).join(" "));
      break outer;
    }
  }
}
