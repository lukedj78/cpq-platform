# Wireframe generator

Python that writes the Design canvas "CPQ Platform · wireframes" (one `.dc.html` per artboard plus `canvas.json`).

- `common.py`: shell (sidebar, top bar), components, states (skeleton, empty, alert), tokens from `.workflow/DESIGN.md`.
- `hi.py`: inlines Hugeicons free icons from `@hugeicons/core-free-icons` (set `DIR` to the unpacked package's `dist/esm/`).
- `area_*.py`: one module per inventory area (A–Z, M for emails, P for the platform console).
- `main.py area_b,area_c,…`: builds `root/project/`; `measure.js` renders every board with Playwright and reports overflow.

The canvas is the review surface; this code only keeps the boards reproducible.
