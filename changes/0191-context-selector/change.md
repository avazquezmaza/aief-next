# Change

## ID

`0191-context-selector`

## Type

Feature

## Objective

Tell the assistant to read only what a Change needs, why, and what was left out.

## Scope

### In scope

- One selector, `context-selector.js`, for `aief prompt` and `aief status --change`.
- Rules for the files of the Change, dependencies, decisions, standards, technologies, the assistant's own file and the README.
- The latest handoff note and the open review findings in the prompt.
- Move the long instructions for each type of Change to the `aief-change` skill, version 2.6.0.
- Documentation of the rules, diagram, and ADR-051, which amends ADR-010.

### Out of scope

- `aief prompt --review`: a reviewer must not start from the author's account.
- Choosing standards from the files that changed.
- Confirming with real work that nothing is missing: it belongs to the pilots before 5.0.

## Depends on

- 0190-retire-profiles

## Status

Closed (2026-12-31)
