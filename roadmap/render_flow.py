"""Render flow.html (artefatto «Flusso dell'applicazione») da flow_data.py, status.py e roadmap_data.py.

    python3 roadmap/render_flow.py

Lo stato di ogni ingresso, uscita e freccia si calcola dai task della roadmap (status.py): la pagina
resta allineata alla roadmap senza toccare flow_data.py. Le tavole vengono da
docs/wireframes/screen-inventory.md; una rotta è «nel codice» se esiste una page.tsx in apps/web/app.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
from flow_data import EDGES, LANES, LAYOUT, STEPS  # noqa: E402
from roadmap_data import iter_features  # noqa: E402
from status import AGGIORNATA, STATUS, ULTIMA_PR  # noqa: E402

REPO = "https://github.com/lukedj78/cpq-platform"


def tasks_index():
    idx = {}
    for _pk, _pt, fkey, _ft, _rel, _area, _prio, _sum, tasks in iter_features():
        for i, (t, r) in enumerate(tasks, 1):
            tid = f"{fkey}.{i}"
            st, prs = STATUS.get(tid, ("da fare", []))
            idx[tid] = {"id": tid, "t": t, "r": r, "s": st, "prs": prs}
    return idx


def norm_route(r):
    r = r.split("?")[0].strip("`").rstrip("/") or "/"
    return re.sub(r"\[[^\]]+\]", "[*]", r)


def built_routes():
    app = ROOT / "apps/web/app"
    out = set()
    for f in app.rglob("page.tsx"):
        parts = [p for p in f.relative_to(app).parent.parts
                 if not (p.startswith("(") and p.endswith(")")) and p != "[locale]"]
        out.add(norm_route("/" + "/".join(parts)))
    return out


def screens_index():
    inv = (ROOT / "docs/wireframes/screen-inventory.md").read_text()
    idx = {}
    for line in inv.splitlines():
        m = re.match(r"\|\s*([A-Z]\d+)\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|", line)
        if m:
            sid, name, route, _roles, rel = (x.strip() for x in m.groups())
            m2 = re.search(r"`([^`]+)`", route)
            idx[sid] = {"name": name.split(";")[0], "route": m2.group(1) if m2 else route, "rel": rel}
    return idx


def status_of(tids, idx):
    sts = [idx[t]["s"] for t in tids]
    if sts and all(s == "fatto" for s in sts):
        return "fatto"
    if any(s in ("fatto", "in corso") for s in sts):
        return "in corso"
    return "previsto"


def build():
    idx = tasks_index()
    scr = screens_index()
    built = built_routes()
    ids = {s["id"] for s in STEPS}
    used = set()

    def check(tids, where):
        bad = [t for t in tids if t not in idx]
        if bad:
            sys.exit(f"flow_data.py: {where} names tasks that roadmap_data.py does not have: {bad}")
        used.update(tids)

    steps = []
    for s in STEPS:
        def items(lst, side, s=s):
            out = []
            for it in lst:
                check(it["tasks"], f"{s['id']} {side} «{it['label']}»")
                for ref in (it["from"], it["to"]):
                    if ref and ref not in ids:
                        sys.exit(f"flow_data.py: {s['id']} refers to unknown step {ref}")
                rel = min(idx[t]["r"] for t in it["tasks"])
                out.append({**it, "s": status_of(it["tasks"], idx), "r": rel})
            return out
        screens = []
        for sid in s["screens"]:
            if sid not in scr:
                sys.exit(f"flow_data.py: {s['id']} names screen {sid} not in screen-inventory.md")
            sc = scr[sid]
            route = sc["route"] if sc["route"].startswith("/") else ""
            screens.append({"id": sid, "name": sc["name"], "route": route, "rel": sc["rel"],
                            "built": bool(route) and norm_route(route) in built})
        steps.append({k: s[k] for k in ("id", "n", "title", "lane", "actors", "summary")}
                     | {"decide": s.get("decide", False), "ins": items(s["ins"], "in"),
                        "outs": items(s["outs"], "out"), "screens": screens,
                        "pos": LAYOUT[s["id"]]})
    edges = []
    for a, b, label, tids in EDGES:
        check(tids, f"edge {a}→{b}")
        edges.append({"a": a, "b": b, "label": label, "s": status_of(tids, idx)})
    tasks = {t: idx[t] for t in sorted(used, key=lambda x: [int(n) if n.isdigit() else n
                                                            for n in re.split(r"[.F]", x) if n])}
    return {"updated": AGGIORNATA, "lastPr": ULTIMA_PR, "repo": REPO, "steps": steps,
            "edges": edges, "lanes": [{"id": i, "title": t, "rows": r} for i, t, r in LANES],
            "tasks": tasks}


def main():
    data = build()
    payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    template = HERE.joinpath("flow.template.html").read_text()
    out = HERE / "flow.html"
    out.write_text(template.replace("/*DATA*/null", payload))
    n = sum(len(s["ins"]) + len(s["outs"]) for s in data["steps"])
    print(f"{out} — {len(data['steps'])} passi, {n} ingressi e uscite")


if __name__ == "__main__":
    main()
