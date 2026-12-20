# Wireframe generator

Python that writes the Design canvas "CPQ Platform · wireframes" (one `.dc.html` per artboard plus `canvas.json`).

- `common.py`: shell (sidebar, top bar), components, states (skeleton, empty, alert), tokens from `.workflow/DESIGN.md`.
- `hi.py`: inlines Hugeicons free icons from `@hugeicons/core-free-icons` (set `DIR` to the unpacked package's `dist/esm/`).
- `area_*.py`: one module per inventory area (A–Z, M for emails, P for the platform console).
- `main.py area_b,area_c,…`: builds `root/project/`; `measure.js` renders every board with Playwright and reports overflow.

The canvas is the review surface; this code only keeps the boards reproducible.

## Boards that the pages are measured against (page = board)

- `png.js <out> '<regex>'` renders the boards to `docs/wireframes/png` at their own size, after `main.py`.
- `soon.py` keeps the boards in step with what the app shows today: the controls it shows off («In arrivo»,
  faded like the page), and each board's sidebar counts, which follow the data its capture seeds. Both lists come
  from the captures: `scripts/board-captures.sh` writes `<ID>-<variant>.page.json` beside each render.
- `scripts/board-captures.sh` renders the built screens on a fresh database with the clock at 20 December 2026,
  09:00 UTC (libfaketime), so a capture is the same on every run; then `board_check.py record` for each screen.
