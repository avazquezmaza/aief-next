# Change

## ID

`0182-read-light-changes`

## Type

Feature

## Objective

AIEF 4.4 can read, verify and close a Change whose only file is `change.md`, before 5.0 starts creating them.

## Context

Stage 2 of AIEF 5.0 (W4a). The owner approved three depths on 2026-12-28. AIEF 4.3 reports a Light Change as
three missing files, so everyone in a project needs a version that reads the form before one appears.

## Scope

### In scope

- Reading, verifying and closing a Light Change, and importing a report into it.
- Refusing approvals, decisions and Analysis, Definition or Enrichment types in it.
- `aief status`, `aief prompt` and the `aief-change` skill recognize it.

### Out of scope

- Creating a Light Change, growing it into a Normal one, warnings based on the diff, and shorter templates (5.0).
- The summary of closed Changes in `verify`.

## Success Criteria

- A Light Change can be verified and closed.
- Every known Change gives the same result as before.

## Status

Closed (2026-12-29)
