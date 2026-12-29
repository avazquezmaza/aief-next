# Specification

## Goal

The four lockfiles resolve to versions without known vulnerabilities.

## Requirements

- R1: `npm audit` finds 0 vulnerabilities in `cli/` and in the three samples.
- R2: Versions stay inside the ranges that each `package.json` already allows.
- R3: Lint, the test suite and the samples behave as before.
- R4: The CLI still has no runtime dependencies.

## Acceptance Criteria

- [x] `npm audit` is clean in the four projects (R1).
- [x] No `package.json` changes (R2, R4).
- [x] Suite and lint pass; each sample builds and gives its earlier test results (R3).
