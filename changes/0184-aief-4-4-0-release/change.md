# Change

## ID

`0184-aief-4-4-0-release`

## Type

General

## Objective

Prepare AIEF 4.4.0: version, release notes and release index for Changes 0171–0183.

## Context

Gate 1 of the AIEF 5.0 plan. The owner decided on 2026-12-28 to publish 4.4, with the new closing rules as notices,
before 5.0.

## Scope

### In scope

- Version 4.4.0 in both packages, `releases/v4.4.0.md` and `changes/README.md`.
- A test of the update from 4.3.0.

### Out of scope

- The tag and the GitHub release, which need the owner's confirmation after the merge.
- Any change in what the CLI does.

## Success Criteria

- `aief --version` prints `aief 4.4.0`.
- A user of 4.3.0 can follow the notes to update a project.

## Status

Closed (2026-12-29)
