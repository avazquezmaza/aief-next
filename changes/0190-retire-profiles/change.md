# Change

## ID

`0190-retire-profiles`

## Type

Feature

## Objective

Remove Profiles, a role name in the prompt that nothing defines, without breaking the commands that still pass one.

## Scope

### In scope

- `aief prompt` names no role. `--profile` is accepted without effect, with a notice.
- `aief use-profile` names what to do instead and exits 1.
- `bootstrap` does not create `profiles/`, and `status` does not list it.
- Remove the role files of this repository. Documentation and diagram.
- ADR-050 supersedes ADR-036 and what remained of ADR-012.

### Out of scope

- `profiles/` folders in other projects: AIEF never touches them.
- `adapters/` and `templates/specboot/`, except the lines that named AIEF Profiles. They have their own decision.
- Choosing which files a prompt names.

## Depends on

- 0189-retire-skills-runtime

## Status

Closed (2026-12-31)
