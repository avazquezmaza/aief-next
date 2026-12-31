# Change

## ID

`0193-approval-guard-offer`

## Type

Feature

## Objective

Let every new project know about the approval guard: `aief bootstrap` asks whether to install it, and an outdated guard is reported and refreshed.

## Scope

### In scope

- The question in `aief bootstrap`, only in a terminal, with "no" as default.
- `aief doctor` reports a guard from an older version; `aief update` refreshes it when nobody edited it.
- ADR-052, documentation and tests.

### Out of scope

- A guard for Codex, Kiro or Cursor (ADR-042).
- The credential rules of `aief guardrails install`.
- Changes to the guard itself.

## Status

Closed (2026-12-31)
