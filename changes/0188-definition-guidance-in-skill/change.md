# Change

## ID

`0188-definition-guidance-in-skill`

## Type

Feature

## Objective

The guidance of the two Definition Skills is in `aief-change`, so that the Skills Runtime can be retired later without losing it.

## Scope

### In scope

- `aief-change` 2.5.0: a section for Definition Changes.
- The retirement notices of the two Skills say where the guidance is.
- Confirm that `aief status --change` shows everything that the `change-context` Skill shows.

### Out of scope

- Retiring the Skills Runtime: it needs its own Change and an independent review (ADR-014).
- Choosing the guidance from keywords in the Change. The assistant reads the Change and decides what applies.

## Depends on

- 0187-retire-hooks-runtime

## Status

Closed (2026-12-31)
