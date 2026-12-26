# Change

## ID

`0177-strict-and-evidence-section-defects`

## Type

Fix

## Objective

Correct three defects that Change 0174 found and left as they were in 4.3.0. They are described, with how to
reproduce them, in `changes/0174-shared-markdown-section-reader/deferred-defects.md`:

- **D-A:** `aief verify --strict` judges a section by its first line, so it reports filled sections as empty
  and misses empty ones.
- **D-B:** `aief close --evidence-from` writes the report into the next section when `## Verification` is empty.
- **D-C:** with Windows line endings, the same command adds a second `## Verification` and mixes line endings.

Authorized by the owner on 2026-12-25.

## Scope

### In scope

- How `--strict` decides that Success Criteria, In scope, Out of scope, Requirements and Acceptance Criteria are empty.
- How `close --evidence-from` finds the section it writes to, and the line ending it uses.
- The tests that pinned the old results.

### Out of scope

- `legacy-section-readers.js`, which stays as it is until its removal is authorized.
- Every other `--strict` check, and which approvals block `close`.
- Repairing files that an earlier version already left with two `## Verification` sections.

## Success Criteria

- None of the three defects can be reproduced.
- No known Change gets a different result, unless 4.3.0 was wrong about it.

## Status

Closed (2026-12-26)
