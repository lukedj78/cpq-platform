"""Create labels, milestones (one per phase), feature issues and task issues on GitHub.

Idempotent: matches existing labels, milestones and issues by name/title.
Usage: python3 push_github.py OWNER/REPO [--dry-run]
Needs `gh` authenticated with push access to the repository.
"""
import json, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from roadmap_data import PHASES, LABELS, iter_features, task_kind

REPO = sys.argv[1]
DRY = "--dry-run" in sys.argv
STATE = Path(__file__).with_name(f"pushed-{REPO.replace('/', '_')}.json")
state = json.loads(STATE.read_text()) if STATE.exists() else {"features": {}, "tasks": {}}


def gh(method, path, fields=None, paginate=False):
    if DRY and method != "GET":
        print("DRY", method, path, (fields or {}).get("title", (fields or {}).get("name", "")))
        return {"number": 0, "id": 0}
    cmd = ["gh", "api", "-X", method, f"repos/{REPO}/{path}", "--input", "-"]
    r = subprocess.run(cmd, input=json.dumps(fields or {}), capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"{method} {path}: {r.stdout} {r.stderr}")
    return json.loads(r.stdout) if r.stdout.strip() else {}


def list_all(path):
    items, page = [], 1
    while True:
        r = subprocess.run(["gh", "api", f"repos/{REPO}/{path}{'&' if '?' in path else '?'}per_page=100&page={page}"],
                           capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError(r.stderr)
        chunk = json.loads(r.stdout)
        items += chunk
        if len(chunk) < 100:
            return items
        page += 1


def save():
    if not DRY:
        STATE.write_text(json.dumps(state, indent=1, ensure_ascii=False))


# 1. labels
existing = {l["name"].lower() for l in list_all("labels")}
for group in LABELS.values():
    for name, color, desc in group:
        if name.lower() not in existing:
            gh("POST", "labels", {"name": name, "color": color, "description": desc})

# 2. milestones
ms = {m["title"]: m["number"] for m in list_all("milestones?state=all")}
for key, title, desc in PHASES:
    if title not in ms:
        ms[title] = gh("POST", "milestones", {"title": title, "description": desc})["number"]

# 3. issues
titles = {i["title"]: i for i in list_all("issues?state=all") if "pull_request" not in i}


by_key = {}
for t, i in titles.items():
    if t.startswith("[") and "]" in t:
        by_key[t[1:t.index("]")]] = i


def ensure_issue(title, body, labels, milestone):
    key = title[1:title.index("]")]
    cur = titles.get(title) or by_key.get(key)
    if cur:
        cur_labels = sorted(l["name"] if isinstance(l, dict) else l for l in cur.get("labels", []))
        cur_ms = (cur.get("milestone") or {}).get("number") if isinstance(cur.get("milestone"), dict) else cur.get("milestone")
        if cur["title"] != title or cur_labels != sorted(labels) or cur_ms != milestone:
            patch = {"title": title, "labels": labels, "milestone": milestone}
            if cur["title"] != title:
                patch["body"] = body
            gh("PATCH", f"issues/{cur['number']}", patch)
            time.sleep(1)
            print("updated", title)
        return cur["number"], cur["id"]
    res = gh("POST", "issues", {"title": title, "body": body, "labels": labels, "milestone": milestone})
    time.sleep(1)
    titles[title] = res
    by_key[key] = res
    return res["number"], res["id"]


for pkey, ptitle, fkey, ftitle, rel, area, prio, summary, tasks in iter_features():
    mnum = ms[ptitle]
    ftitle_full = f"[{fkey}] {ftitle}"
    fbody = (f"{ptitle} · release {rel} · {prio}\n\n**Obiettivo:** {summary}\n\n"
             "## Task\n\n" + "\n".join(f"- [ ] {t}" for t, _ in tasks) +
             "\n\n_Generata dalla roadmap (`roadmap_data.py`). Le user story e i criteri di accettazione arrivano "
             "dal PRD con `prd-to-tasks`; i corpi completi delle task con lo standard di `scrum`._")
    fnum, fid = ensure_issue(ftitle_full, fbody,
                             ["tipo: feature", f"release: {rel}", f"area: {area}", f"priority: {prio}"], mnum)
    state["features"][fkey] = fnum
    links = []
    for i, (t, trel) in enumerate(tasks, 1):
        tkey = f"{fkey}.{i}"
        ttitle = f"[{tkey}] {t}"
        tbody = (f"{ptitle} · feature #{fnum} {ftitle} · release {trel} · {prio}\n\n"
                 f"**Cosa fare:** {t}.\n\n"
                 "## Fatto per la verifica\n\n- [ ] Criteri di accettazione dal PRD soddisfatti\n"
                 "- [ ] Test verdi\n- [ ] `spec-review` sul diff\n\n"
                 "_Corpo provvisorio: verrà completato con lo standard delle issue di `scrum` dopo `prd-to-tasks`._")
        tnum, tid = ensure_issue(ttitle, tbody,
                                 [task_kind(fkey, t), f"release: {trel}", f"area: {area}", f"priority: {prio}"], mnum)
        state["tasks"][tkey] = tnum
        links.append((tnum, tid, t))
        save()
    # link tasks: sub-issues (best effort) + checklist with numbers
    if not DRY:
        for tnum, tid, _ in links:
            try:
                gh("POST", f"issues/{fnum}/sub_issues", {"sub_issue_id": tid})
            except RuntimeError as e:
                if "already" not in str(e).lower() and "422" not in str(e):
                    print("sub-issue skipped:", e)
        body = fbody.replace("\n".join(f"- [ ] {t}" for t, _ in tasks),
                             "\n".join(f"- [ ] #{n} {t}" for n, _, t in links))
        gh("PATCH", f"issues/{fnum}", {"body": body})
    print(f"{fkey}: #{fnum} with {len(links)} tasks")
save()
print("done")
