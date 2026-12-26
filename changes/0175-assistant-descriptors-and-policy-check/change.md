# Change

## ID

`0175-assistant-descriptors-and-policy-check`

## Type

Feature

## Objective

Describe each assistant in one place, and tell the user when an assistant is not configured to load
`AGENTS.md`. Stage 1, workstream W2, of the AIEF 5.0 implementation plan (authorized by the owner on
2026-12-25).

What AIEF knows about assistants was spread over several modules, and nothing reported that a project
could have a policy its assistant never receives.

## Scope

### In scope

- One registry, `cli/src/core/domain/assistants.js`; existing constants are derived from it.
- Detect Codex by `.codex/`, not by `CODEX.md`.
- `aief doctor` reports policy loading per assistant and the exact correction.
- `aief bootstrap` creates a one-line `GEMINI.md` only when Gemini CLI is chosen and it is missing.
- The `aief-change` skill asks to read `AGENTS.md` when it is not already in context.
- `doctor` names a setting of an unexpected type instead of crashing.

### Out of scope

- Changing any existing instruction file or any Gemini setting.
- An approval guard for Codex, or any claim that Codex is fully supported.
- Running an assistant, or other workstreams of the plan.

## Success Criteria

- `doctor` gives the documented answer for every loading case in the plan (section 7.4).
- No other module keeps its own list of assistants.

## Status

Closed (2026-12-26)
