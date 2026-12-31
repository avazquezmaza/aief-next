# Change

## ID

`0192-enrich-human-review`

## Type

Feature

## Objective

Protect the human review of a Change created by `aief enrich`, and stop offering providers that do not exist.

## Scope

### In scope

- The four Human Review tasks are `(human)` items.
- `enrich` creates its Change through `createChange()`, as the other commands do.
- Remove `notion`, `github`, `azure-devops` and `markdown`, which were announced and never built.
- Documentation.

### Out of scope

- Changes that already exist: AIEF does not edit them. The documentation says how to add the label.
- New providers, and any network call.
- The approval guard: it has its own Change.

## Status

Closed (2026-12-31)
