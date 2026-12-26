# Change

## ID

`0174-shared-markdown-section-reader`

## Type

General

## Objective

Read `##` sections of Change files with one shared reader instead of six, without changing any
result. Stage 1, workstream W1, of the AIEF 5.0 implementation plan (authorized by the owner on
2026-12-25).

The same rule lived in several readers, so fixes had to be repeated (Changes 0075, 0107, 0109, 0115).

## Scope

### In scope

- Record what 4.3.0 derives from the known Changes, before touching code.
- Add `cli/src/core/domain/markdown-sections.js` and move the six readers to it, one at a time.
- Keep the replaced readers, unchanged, in `legacy-section-readers.js` for comparison.
- Compare old and new on the known corpus and on synthetic documents.
- Record defects found in the old readers, without correcting them.

### Out of scope

- Correcting those defects: each changes a result and needs the owner's approval.
- Deleting the old readers: pending an independent review (ADR-014).
- Closing rules, depths, templates, or any other workstream.
- `## Status` and `## Type`, which read one value by their own rules, not a section.

## Success Criteria

- No unexplained difference between the old and new readers.
- The six consumers use the shared reader.

## Status

Closed (2026-12-26)
