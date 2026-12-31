# Change

## ID

`0196-strict-closed-changes`

## Type

Fix

## Objective

`aief verify --strict` no longer fails because of a closed Change. The approved 5.0 plan included it, and it was missing.

## Scope

### In scope

- For a closed Change, the `--strict` checks are notices.
- Correct the sentence that Change 0194 wrote in ADR-044: it said that `--strict` did not change in 5.0.

### Out of scope

- Open Changes: `--strict` fails for them as before.
- Structural errors, such as a missing file: they still fail, closed or not.

## Depends on

- 0194-closing-rules-block

## Status

Closed (2026-12-31)
