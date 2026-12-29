# Specification

## Goal

`main` holds everything 4.4.0 ships, ready to tag.

## Requirements

- R1: Changes 0171–0183 are closed and on `main`.
- R2: Both packages are at 4.4.0.
- R3: The notes say what to do when updating, what behaves differently, and what 5.0 will require.
- R4: The release index lists 0171–0184 under 4.4.0.
- R5: The update of a project created with 4.3.0 is tested with the real commands.

## Acceptance Criteria

- [x] R1 to R5 are met and shown in `evidence.md`.
- [x] Tests, lint, audit, `aief verify` and `git diff --check` are clean.
