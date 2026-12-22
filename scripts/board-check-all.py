#!/usr/bin/env python3
"""Page = board on every built screen, from fresh captures (CI, after scripts/board-captures.sh).

    python3 scripts/board-check-all.py --renders /tmp/boards [--out /tmp/board-diffs] [--baseline FILE --write-baseline FILE]

board-check-changed.py looks only at the screens whose page a branch touches. A change to a shared part (a
primitive, the shell, a message) moves other pages too, and the drift used to surface weeks later as a
waiver on an unrelated pull request. This script measures every screen that has a recorded check against
its board with the captures of this run, and fails when one goes over its threshold. Waived screens are
listed, not measured. A screen the capture spec names but did not render fails; one the spec no longer names
(the page was replaced, as G2 and G26 by G27) is only listed.

With --baseline (CI) a screen fails when its delta rises more than RISE points over the delta the CI runner
measured for it before (.workflow/board-ci-baseline.json), not against the 2% threshold: the runner draws
text a little differently from the machine the checks are recorded on, so each screen sits 1-5 points
higher there, the same on every run. A screen with no baseline yet only prints its number. --write-baseline
writes this run's deltas: commit them when a board or a check is recorded again on purpose.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RISE = 0.5
DIFF = ROOT / "scripts/dev-flow/screenshot-to-page/scripts/visual_diff.py"


def measure(board: Path, render: Path, threshold: float, out: Path) -> float:
    proc = subprocess.run([sys.executable, str(DIFF), str(board), str(render), "--threshold", str(threshold),
                           "--out", str(out)], capture_output=True, text=True)
    m = re.search(r"delta=([\d.]+)%", proc.stdout)
    if proc.returncode not in (0, 1) or not m:
        sys.exit(f"visual_diff.py failed on {render}: {proc.stderr.strip() or proc.stdout.strip()}")
    return float(m.group(1))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--renders", type=Path, required=True)
    ap.add_argument("--out", type=Path, default=Path("/tmp/board-diffs"))
    ap.add_argument("--baseline", type=Path)
    ap.add_argument("--write-baseline", type=Path)
    a = ap.parse_args()
    base = json.loads(a.baseline.read_text()) if a.baseline else None
    seen: dict[str, dict[str, float]] = {}
    a.out.mkdir(parents=True, exist_ok=True)
    spec = (ROOT / "apps/web/e2e/boards/capture.spec.ts").read_text()
    checks = json.loads((ROOT / ".workflow/board-checks.json").read_text())["screens"]
    over = []
    for sid, entry in sorted(checks.items()):
        if entry.get("waived"):
            print(f"  · {sid}: waived — {entry['waived']['reason'][:90]}")
            continue
        threshold = float(entry.get("threshold", 2.0))
        cells, bad = [], False
        for variant in ("desktop", "phone"):
            board = ROOT / "docs/wireframes/png" / f"{sid}-{variant}.png"
            render = a.renders / f"{sid}-{variant}.png"
            if not render.is_file() and not re.search(rf"\b{sid}\b", spec):
                cells.append(f"{variant} not in the capture spec")
                continue
            if not render.is_file():
                over.append(f"{sid} {variant}: no capture")
                bad = True
                cells.append(f"{variant} no capture")
                continue
            delta = measure(board, render, threshold, a.out / f"{sid}-{variant}.diff.png")
            recorded = (entry.get(variant) or {}).get("delta_pct")
            seen.setdefault(sid, {})[variant] = round(delta, 2)
            if base is not None:
                was = (base.get(sid) or {}).get(variant)
                cells.append(f"{variant} {delta:.2f}% (CI before {was if was is not None else 'none'}%)")
                if was is not None and delta > was + RISE:
                    over.append(f"{sid} {variant}: {delta:.2f}%, was {was}% on CI (allowed rise {RISE} points)")
                    bad = True
                continue
            cells.append(f"{variant} {delta:.2f}% (recorded {recorded}%)")
            if delta >= threshold:
                over.append(f"{sid} {variant}: {delta:.2f}% (threshold {threshold}%)")
                bad = True
        print(f"  {'✗' if bad else '✓'} {sid}: {', '.join(cells)}")
    if a.write_baseline:
        a.write_baseline.write_text(json.dumps(seen, indent=2, sort_keys=True) + "\n")
    if over:
        print("\nPage = board: these screens are off their board on this branch, though their page may be untouched "
              "(a shared part moved them):\n  " + "\n  ".join(over) +
              "\nFix the primitive or the page, or record the check again if the board changed; diffs in the artifact"
              + (" (with board-ci-baseline.json from this run, to commit)." if a.write_baseline else "."))
        return 1
    print("\nPage = board: every built screen is within its threshold.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
