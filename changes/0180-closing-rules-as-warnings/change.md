# Change

## ID

`0180-closing-rules-as-warnings`

## Type

Feature

## Objective

Show, before a Change closes, what AIEF 5.0 will require. Today `aief close` accepts a `spec.md` that nobody
edited and an imported test report with failures.

First part of the closing contract in ADR-044. The owner decided on 2026-12-28 to publish 4.4 with notices and
5.0 with blocking, and that a check not run needs a person's acceptance.

## Scope

### In scope

- One list of new closing rules, shown by `aief close` and `aief verify --change`.
- Reading failed, not run, not applicable and accepted outcomes from `evidence.md`.
- Counting a JUnit suite inside another suite once.

### Out of scope

- Blocking, which belongs to 5.0.
- Changes with fewer files (Light), and the summary of closed Changes in `verify`.
- The rules that already block, and what `--strict` reports.

## Success Criteria

- An untouched `spec.md` and a report with failures are named before closing.
- Every Change that could close still can.

## Status

Closed (2026-12-28)
