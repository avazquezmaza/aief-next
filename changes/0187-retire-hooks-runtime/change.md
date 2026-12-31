# Change

## ID

`0187-retire-hooks-runtime`

## Type

Feature

## Objective

Remove the Hooks Runtime without losing its one useful result: the correct next command after `verify`.

## Scope

### In scope

- Remove `cli/src/hooks/`, `hook.js`, `hook-service.js`, `hook-context.js`, their tests and their lint rule.
- Make the `Next:` line of `verify` use the same readiness rules as `close`.
- Remove Hooks from the documentation and the diagrams. ADR-048 supersedes ADR-020.

### Out of scope

- The approval guard, which is a hook of Claude Code and Gemini CLI.
- The Skills Runtime and profiles: each has its own Change.
- Old Changes and `docs/history/`, which describe the past.

## Status

Closed (2026-12-31)
