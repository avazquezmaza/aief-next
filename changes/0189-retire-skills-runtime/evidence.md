# Evidence

## Summary

The Skills Runtime is removed, and `aief prompt --review` covers the assistants without native skills. `cli/src` goes from 6,481 to 5,429
lines. Pending: the independent review and the owner's approval.

## Verification

- `npm test`: 836 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- **Compared with the previous version** in known projects: 468 runs of `prompt`, `status --change` and `verify --change`, and 108 of `verify`,
  `verify --strict`, `verify --json` and `status`. All identical.
- PR: https://github.com/avazquezmaza/aief-next/pull/140
- 8 deliberate mistakes in the new code. Seven were caught at first, and a check was added for the other.

## Findings

- **The plan had a gap.** It named `aief-review` as the replacement of `adversarial-review`, but AIEF does not install skills for Cursor or for an
  assistant that it does not know. `prompt --review` was planned for a later Change, and is here for that reason.
- The security model said that a prompt labels project text as data. Only the two Definition Skills did it. Now the document
  says what `aief-change` does.

## Tests removed

116 tests of the runtime, and the tests of `--skill` and `--list-skills` in `prompt`. Two were added: one for `prompt --review` and one for the
removed options. The test that compared `status --change` with the `change-context` Skill now checks the facts directly.

## Risks

- A script that uses `--skill` or `--list-skills` stops with exit code 1.
- Rollback: revert the pull request.
