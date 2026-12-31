# Change

## ID

`0194-closing-rules-block`

## Type

Feature

## Objective

`aief close` refuses a Change that does not meet the closing rules of ADR-044. AIEF 4.4 only gave notices.

## Scope

### In scope

- The rules block in `aief close`; `aief verify --change` still only shows them.
- What `aief bootstrap` and `aief enrich` create can meet the rules.
- `aief-change` 2.7.0 explains how to declare a check.

### Out of scope

- New rules, or a different wording of the existing ones.
- Closed Changes, which are never judged.
- `aief verify --strict`.

## Depends on

- 0180-closing-rules-as-warnings

## Status

Closed (2026-12-31)
