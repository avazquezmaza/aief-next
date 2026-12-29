# Change

## ID

`0178-update-vulnerable-dependencies`

## Type

Fix

## Objective

Clear the nine open Dependabot alerts. None reaches users of AIEF: the CLI has no runtime dependencies. They
are in ESLint's dependencies and in three sample applications kept from Change 0096. Authorized by the owner
on 2026-12-28.

## Scope

### In scope

- `cli/package-lock.json` and the lockfiles of the three samples in Change 0096.

### Out of scope

- Any `package.json`, source file or test.
- The behavior of the samples, some of which are flawed on purpose for the usability study.

## Success Criteria

- `npm audit` reports nothing in the four projects.
- Lint and tests give the same results as before.

## Status

Closed (2026-12-28)
