# Change

## ID

`0185-create-and-grow-light-changes`

## Type

Feature

## Objective

Let a person or an assistant choose how much a Change documents, and change that later without losing text.

## Context

Stage 3 of AIEF 5.0 (W4b). AIEF 4.4 reads Light Changes, but nothing creates them. Every Change starts with four files
and nine evidence headings, even for a typo. The owner approved three depths and shorter templates on 2026-12-28, and
the start of this stage on 2026-12-30.

## Scope

### In scope

- `aief new-change --depth light|normal|full` and `aief grow`.
- Shorter templates: no `Success Criteria` or `Goal`; evidence starts with `Summary` and `Verification`.
- Notices when the branch of a Light Change suggests more than small work.
- `AGENTS.md` and the `aief-change` skill say when to use each depth.

### Out of scope

- Handoff, review and the `aief-review` skill (W5).
- What `aief prompt` includes (W6).
- Converting existing Changes, or going from Normal to Light.

## Status

Closed (2026-12-31)
