# Evidence

## Summary

`aief prompt` names no role, `use-profile` says what to do instead, and `bootstrap` creates no `profiles/`. The role files of this
repository are removed. Pending: the independent review and the owner's approval.

## Verification

- `npm test`: 839 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- **Compared with the previous version** in known projects: 468 runs of `prompt`, `status --change` and `verify --change`, and 108 of `verify`,
  `verify --strict`, `verify --json` and `status`. The only differences are the role line of `prompt` and the "Profiles" line of `status`.
- 6 deliberate mistakes in the new code, all caught by the tests. The same tests pass in the copy without mistakes.
- PR: https://github.com/avazquezmaza/aief-next/pull/142

## Findings

- The default role was "developer" also in Definition and Analysis Changes, where the same prompt says not to implement.
- `templates/specboot/profile-prompt.md` stays: an accepted ADR about SpecBoot depends on it, and it is not an AIEF Profile.

## Tests changed

- The test that `--profile` sets the role now checks that it has no effect. The test that `use-profile` works now checks its message.
- Three tests of other subjects passed `--profile architect` without need, and no longer do.
- `use-profile` is not in the list of commands with help. A new test covers `help use-profile`.
- A new test checks that `bootstrap` leaves an existing `profiles/` folder as it was.

## Risks

- A script that uses `use-profile` stops with exit code 1.
- Rollback: revert the pull request.
