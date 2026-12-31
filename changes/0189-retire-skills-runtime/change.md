# Change

## ID

`0189-retire-skills-runtime`

## Type

Feature

## Objective

Remove the Skills Runtime without losing what its four Skills give, for any assistant.

## Scope

### In scope

- Remove `cli/src/skills/`, `skill.js`, `skill-service.js`, `skill-context.js` and their tests.
- `aief prompt --review`: the independent review for assistants without native skills.
- `aief prompt --skill` and `--list-skills` name the replacement and exit 1.
- Documentation and diagrams. ADR-049 supersedes ADR-019.

### Out of scope

- The Skill Catalog, and the `aief-change` and `aief-review` skills.
- Profiles and `use-profile`: they have their own Change.
- Choosing which files a prompt names.

## Depends on

- 0187-retire-hooks-runtime
- 0188-definition-guidance-in-skill

## Status

Closed (2026-12-31)
