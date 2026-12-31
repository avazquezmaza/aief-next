# Change

## ID

`0186-handoff-and-independent-review`

## Type

Feature

## Objective

One assistant can continue what another left, and another can review it, from the Change id alone and without the user
repeating the context.

## Scope

### In scope

- `## Handoff` and `## Review` as optional sections: `status --change` shows them, and an unresolved Blocker or Major
  blocks `close`.
- The `aief-review` skill, installed, refreshed and reported like `aief-change`.
- `aief-change` 2.4.0: how to leave and read a note, and how to answer findings.
- Real tests between Claude Code and Gemini, in both directions.

### Out of scope

- `prompt --review` and the context selector (W6), and the retirements (W7).
- A handoff channel outside the Change's files.
- Codex: it is still not validated.

## Depends on

- 0185-create-and-grow-light-changes

## Status

Closed (2026-12-31)
