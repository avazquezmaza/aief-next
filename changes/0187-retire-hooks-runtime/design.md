# Design

## Context

The runtime has 502 lines and 604 of tests. Its callers are `verify`, `prompt` and `doctor --verbose`. It uses the Skills Runtime, and
nothing in the Skills Runtime uses it.

| What it does | Used by | After the removal |
|---|---|---|
| Recommends a command after `verify --change` | Users | `Next:` |
| Adds a section to `prompt` | No Hook uses it | Nothing is lost |
| Lists the Hooks in `doctor --verbose` | Users | Nothing to list |
| Calls Skills from a Hook | No Hook uses it | Nothing is lost |

## Options

1. Remove it and correct `Next:`.
2. Remove it and leave `Next:` as it is. Not valid: with open tasks, `Next:` recommends `aief close`.
3. Keep it.

## Proposal

Option 1. The plan said that `Next:` already did the same. A real session showed that it did not.

## Risks and rollback

- A script may read `Hook recommendation:`. `verify --json` is the stable form.
- Rollback: revert the pull request. Code, tests and documents return together.
