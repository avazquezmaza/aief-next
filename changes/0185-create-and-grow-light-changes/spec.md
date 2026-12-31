# Specification

## Requirements

- R1: `--depth light` creates only `change.md`; `normal`, the default, the four files; `full` also `design.md`, with a
  `(human)` and a `(review)` item in `tasks.md`.
- R2: An unknown depth, or `light`/`full` with Analysis or Definition, fails before anything is written.
- R3: `aief grow` creates only missing files, never changes an existing one, and can be repeated.
- R4: While criteria or `Why light` remain in the `change.md` of an open Change with four files, `verify` says so and
  `close` blocks.
- R5: For an open Light Change, `close` and `verify --change` point out dependencies, migrations, CI configuration or
  more than ten files changed in the branch. They never block for it.
- R6: Existing Changes give the same result as in 4.4.0.

## Acceptance Criteria

- [x] R1 to R5 have tests, including an interrupted growth and a project without git.
- [x] A Light Change can be created, closed and grown without losing text.
- [x] R6 is measured on all known Changes and projects.
- [x] `aief update` refreshes an unedited `AGENTS.md` and skill from 4.4.0.
- [x] ADR-046 and the docs explain the three depths.
