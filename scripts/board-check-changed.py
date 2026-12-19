#!/usr/bin/env python3
"""Page = board in CI, for the screens a branch touches.

Runs dev-flow's `board_check.py verify --json` and fails when a built screen without a passing check
(or the user's waiver) has its page changed against the base branch. Screens not touched wait for their
turn in the rebuild (Luca's choice, 2026-12-19); `verify` alone reports them all.

    python3 scripts/board-check-changed.py [--base origin/main]
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERIFY = ROOT / "scripts/dev-flow/dev-flow/scripts/board_check.py"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="origin/main")
    a = ap.parse_args()
    out = subprocess.run([sys.executable, str(VERIFY), "verify", str(ROOT), "--json"], capture_output=True, text=True)
    report = json.loads(out.stdout)
    diff = subprocess.run(["git", "diff", "--name-only", f"{a.base}...HEAD"], cwd=ROOT, capture_output=True, text=True, check=True)
    changed = {line.strip() for line in diff.stdout.splitlines() if line.strip()}
    blocked = []
    for item in report["built"]:
        page = str(item["page"])
        folder = str(Path(page).parent)
        # The page, the files beside it and its own _components: not the routes nested under it.
        touched = any(str(Path(f).parent) == folder or f.startswith(folder + "/_components/") for f in changed)
        mark = "✓" if item["ok"] else ("✗" if touched else "·")
        print(f"  {mark} {item['id']} {item['route']}: {item['why']}{'  ← changed here' if touched else ''}")
        if touched and not item["ok"]:
            blocked.append(item["id"])
    if blocked:
        print(f"\nPage = board: {', '.join(blocked)} changed without matching their board. Record the check "
              "(board_check.py record) or ask Luca for a waiver.")
        return 1
    print(f"\nPage = board: no changed screen is off its board ({len(report['failing'])} untouched still to rebuild).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
