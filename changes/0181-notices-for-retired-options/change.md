# Change

## ID

`0181-notices-for-retired-options`

## Type

Feature

## Objective

Tell users, one release before, which options AIEF 5.0 retires and what to use instead. The owner accepted the
retirement of profiles and the Skills Runtime on 2026-12-28. Each removal still needs its independent review
(ADR-014) and its own approval.

## Scope

### In scope

- A notice for `prompt --profile`, `--skill`, `--list-skills` and `use-profile`.
- Stop recommending those options in the CLI's own hints, help and guides.

### Out of scope

- Removing or changing any of them.
- The Hooks Runtime, which has no option for the user to stop using.
- The `profiles/` folder that `bootstrap` creates.

## Success Criteria

- Using a retired option says what replaces it.
- The generated prompt does not change.

## Status

Closed (2026-12-28)
