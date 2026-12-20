#!/usr/bin/env python3
"""Page = board on every built screen, from fresh captures (CI, after scripts/board-captures.sh).

    python3 scripts/board-check-all.py --renders /tmp/boards [--out /tmp/board-diffs]

board-check-changed.py looks only at the screens whose page a branch touches. A change to a shared part (a
primitive, the shell, a message) moves other pages too, and the drift used to surface weeks later as a
waiver on an unrelated pull request. This script measures every screen that has a recorded check against
its board with the captures of this run, and fails when one goes over its threshold. Waived screens are
listed, not measured. A screen without a capture fails: the capture spec has to render it.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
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
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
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
            if not render.is_file():
                over.append(f"{sid} {variant}: no capture")
                bad = True
                cells.append(f"{variant} no capture")
                continue
            delta = measure(board, render, threshold, a.out / f"{sid}-{variant}.diff.png")
            recorded = (entry.get(variant) or {}).get("delta_pct")
            cells.append(f"{variant} {delta:.2f}% (recorded {recorded}%)")
            if delta >= threshold:
                over.append(f"{sid} {variant}: {delta:.2f}% (threshold {threshold}%)")
                bad = True
        print(f"  {'✗' if bad else '✓'} {sid}: {', '.join(cells)}")
    if over:
        print("\nPage = board: these screens are off their board on this branch, though their page may be untouched "
              "(a shared part moved them):\n  " + "\n  ".join(over) +
              "\nFix the primitive or the page, or record the check again if the board changed; diffs in the artifact.")
        return 1
    print("\nPage = board: every built screen is within its threshold.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
