# Specification

## Goal

`change.md` alone is a valid Change when it holds what a small task needs, and an error when it does not.

## Requirements

- R1: A Change is Light when `change.md` is its only Change file and it has no `design.md`. Any other combination
  names the missing files, as before.
- R2: A Light Change needs `Scope`, `Why light`, `Acceptance Criteria` and `Verification`. A missing one is an error.
- R3: `(human)`, `(review)` and `(gate:…)` items, a `Decision` section, and the types Analysis, Definition and
  Enrichment are errors in it, open or closed.
- R4: Empty sections, unchecked items, and a missing, failed or not-run verification block its close.
- R5: `--evidence-from` writes the report in `change.md`.
- R6: `status` shows the depth. `prompt` names only files that exist.

## Acceptance Criteria

- [x] Every combination of the Change files is tested.
- [x] A Change that lost three files is still an error.
- [x] What blocks a close is listed once, with the way to resolve it.
- [x] All known Changes, and `verify` and `status` in every known project, give the same result as before.
- [x] ADR-045 records the decision, and the docs show an example.
