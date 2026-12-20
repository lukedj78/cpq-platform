"""Render roadmap.md from roadmap_data.py."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from roadmap_data import PHASES, F, iter_features
from status import STATUS

out = ["# Roadmap completa — piattaforma di configurazione AI-native", "",
       "Generata da `roadmap_data.py`. Su GitHub: una milestone per fase, una issue per feature (`tipo: feature`) "
       "e una per task (`tipo: task`, `tipo: spike`, `tipo: adr`), con le label `release:`, `area:` e `priority:`.", "",
       "Release: **R1** = primo rilascio (MVP: fette A, B, C) · **R2** = piattaforma completa · **R3** = enterprise.", ""]
counts = {"R1": [0, 0], "R2": [0, 0], "R3": [0, 0]}
cur = None
for pkey, ptitle, fkey, ftitle, rel, area, prio, summary, tasks in iter_features():
    if pkey != cur:
        cur = pkey
        desc = next(d for k, t, d in PHASES if k == pkey)
        out += [f"## {ptitle}", "", desc, ""]
    counts[rel][0] += 1
    out.append(f"### {fkey} {ftitle} — {rel} · {prio} · area: {area}")
    out += ["", summary, ""]
    for i, (t, r) in enumerate(tasks, 1):
        counts[r][1] += 1
        st, prs = STATUS.get(f"{fkey}.{i}", ("da fare", []))
        box = "x" if st == "fatto" else " "
        note = (" — *in corso*" if st == "in corso" else "") + ("".join(f" #{n}" for n in prs))
        out.append(f"- [{box}] {t}" + ("" if r == rel else f" *({r})*") + note)
    out.append("")
nf = sum(c[0] for c in counts.values()); nt = sum(c[1] for c in counts.values())
summary = ["## Totali", "", "| Release | Feature | Task |", "| --- | --- | --- |"]
summary += [f"| {r} | {c[0]} | {c[1]} |" for r, c in counts.items()]
summary += [f"| Totale | {nf} | {nt} |", ""]
text = "\n".join(out[:6] + summary + out[6:])
Path(__file__).with_name("roadmap.md").write_text(text)
print(summary)
