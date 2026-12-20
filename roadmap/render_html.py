"""Render roadmap.html (the published artifact) from roadmap_data.py and status.py.

    python3 roadmap/render_html.py

The page follows the app's look (.workflow/DESIGN.md, "Precision Ledger"): Geist and Geist Mono,
indigo #533AFD on cool white, sidebar on canvas, status badges in the engine's status colours.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from roadmap_data import PHASES, iter_features  # noqa: E402
from status import AGGIORNATA, STATUS, ULTIMA_PR  # noqa: E402

REPO = "https://github.com/lukedj78/cpq-platform"

phases = []
for key, title, desc in PHASES:
    phases.append({"key": key, "title": title.split(" — ", 1)[-1], "n": key, "desc": desc, "features": []})
by_key = {p["key"]: p for p in phases}
known = set()
for pkey, _pt, fkey, ftitle, rel, area, prio, summary, tasks in iter_features():
    items = []
    for i, (t, r) in enumerate(tasks, 1):
        tid = f"{fkey}.{i}"
        known.add(tid)
        st, prs = STATUS.get(tid, ("da fare", []))
        items.append({"id": tid, "t": t, "r": r, "s": st, "prs": prs})
    by_key[pkey]["features"].append({"key": fkey, "title": ftitle, "r": rel, "area": area,
                                     "prio": prio, "summary": summary, "tasks": items})
unknown = set(STATUS) - known
if unknown:
    sys.exit(f"status.py names tasks that roadmap_data.py does not have: {sorted(unknown)}")

data = {"updated": AGGIORNATA, "lastPr": ULTIMA_PR, "repo": REPO, "phases": phases}
payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
template = Path(__file__).with_name("roadmap.template.html").read_text()
out = Path(__file__).with_name("roadmap.html")
out.write_text(template.replace("/*DATA*/null", payload))
print(f"{out} — {len(known)} task, {sum(1 for s in STATUS.values() if s[0] == 'fatto')} fatti")

# Il flusso dell'applicazione prende lo stato dagli stessi task: si rigenera insieme alla roadmap.
from render_flow import main as render_flow  # noqa: E402

render_flow()
