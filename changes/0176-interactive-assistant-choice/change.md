# Change

## ID

`0176-interactive-assistant-choice`

## Type

Fix

## Objective

Let the user answer when `aief prompt` asks which assistant to use.

In a real terminal the question appears and the command stops with "No valid selection made" before
anyone can type. 4.3.0 has the same defect. Since Change 0175 creates `GEMINI.md` next to an existing
`CLAUDE.md`, more projects reach this question. Authorized by the owner on 2026-12-25 as a separate Change.

## Scope

### In scope

- Correct how `aief prompt` finds out whether it runs in a terminal.
- Tests that run the command in a real terminal and type the answer.

### Out of scope

- The order in which an assistant is chosen, the wording of the question, or a new way to choose.
- `aief bootstrap --interactive`, which already works in a terminal.
- The section readers of Change 0174.

## Success Criteria

- A user with `CLAUDE.md` and `GEMINI.md` can type either name and gets the prompt for it.
- Without a terminal nothing changes.

## Status

Closed (2026-12-26)
