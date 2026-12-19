# dev-flow scripts used by CI

Copies from lukedj78/dev-flow at 33be8aa (PR 60), so CI runs them without fetching the skills:

- `dev-flow/scripts/board_check.py`, `meta_io.py`: page = board (`record`, `waive`, `verify`).
- `screenshot-to-page/scripts/visual_diff.py`: the diff `record` measures with.

Refresh them with the skill: copy the same files again after `./install.sh`.
