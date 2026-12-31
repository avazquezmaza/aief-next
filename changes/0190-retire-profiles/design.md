# Design

## Context

| Part | What it does today | Replacement |
|---|---|---|
| `prompt --profile <role>` | Puts any word in "Act as the … profile." | The prompt gives the task for each type of Change |
| Default role | "developer", also in a Definition or Analysis Change, where the prompt says not to implement | None: it was wrong there |
| Reviewer role | The same word, without instructions | `aief prompt --review` and the `aief-review` skill |
| `use-profile` | Prints three sentences | The user says it in the request |
| Role files of this repository | Nothing reads them, and they never reach a project | `aief-change`, `aief-review` and `knowledge/standards/` |

## Options

1. Retire it, and accept `--profile` without effect during 5.x.
2. Retire it, and make `--profile` fail as `--skill` does. Not needed: the prompt without the role is complete.
3. Make it real: carry the role files to each project. It adds a concept without evidence of demand (ADR-013, ADR-036).

## Proposal

Option 1.

## Risks and rollback

- A person who used a specialist role, such as "security", must write it in the request. The notice says so.
- A script with `use-profile` stops with exit code 1. AIEF 4.4 already announces it.
- Rollback: revert the pull request.
