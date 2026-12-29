# Change

## ID

`0179-remove-legacy-section-readers`

## Type

Fix

## Objective

Delete the copies of the 4.3.0 section readers. Change 0174 kept them only to compare them with the shared
reader, and nothing in the product uses them.

ADR-014 asks for a second, independent review before a deletion. Gemini made it on 2026-12-25 and approved
(`changes/0174-shared-markdown-section-reader/evidence.md`, "Independent review"). The owner authorized the
deletion on 2026-12-28.

## Scope

### In scope

- Remove `cli/src/core/domain/legacy-section-readers.js` and `cli/tests/section-readers-parity.test.js`.
- Keep tested whatever only that comparison protected.

### Out of scope

- Any change in how sections are read.

## Success Criteria

- One section reader remains.
- No known Change gives a different result.

## Status

Closed (2026-12-28)
