# Design

## Context

The runtime has 1,011 lines and 1,185 of tests, for four texts. After Change 0187 only `prompt` uses it.

| Skill | What a user gets | Replacement with native skills | Without them |
|---|---|---|---|
| `adversarial-review` | Instructions for a review | `aief-review` | `prompt --review` (new) |
| `change-context` | Summary of the Change | `status --change` | `status --change` |
| `architecture-definition`, `data-definition` | Guidance for a Definition Change | `aief-change` | `prompt` includes it |

## Options

1. Remove it, and add `prompt --review`.
2. Remove it without `prompt --review`. Not valid: Cursor and others would lose the review.
3. Keep it. The review instructions stay in two places and can differ.

## Proposal

Option 1. `--skill` exits 1 and does not print a prompt, because a prompt without the section that was asked for looks correct and is not.

## Risks and rollback

- A script with `--skill` stops. AIEF 4.4 already announces it.
- The Definition guidance is shorter: see the table in Change 0188.
- Rollback: revert the pull request.
