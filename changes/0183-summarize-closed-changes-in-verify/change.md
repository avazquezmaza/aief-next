# Change

## ID

`0183-summarize-closed-changes-in-verify`

## Type

Feature

## Objective

`aief verify` shows open Changes and problems, and counts the closed Changes that have none.

## Context

Stage 2 of AIEF 5.0 (finding N6). `aief verify` printed one line for every closed Change: 11,222 characters in
this repository, more with each Change. The open ones and the problems were hard to find.

## Scope

### In scope

- One line with the number of closed Changes without problems, in `aief verify` with or without `--strict`.

### Out of scope

- `verify --change`, `verify --json`, PASS or FAIL, and the exit code: none changes.
- `aief status`, which already shows only the last five Changes.

## Success Criteria

- The output no longer grows with closed Changes.
- No problem that was shown before is hidden.

## Status

Closed (2026-12-29)
