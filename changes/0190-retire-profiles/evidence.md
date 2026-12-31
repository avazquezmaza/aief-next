# Evidence

## Summary

`aief prompt` names no role, `use-profile` says what to do instead, and `bootstrap` creates no `profiles/`. The role files of this
repository are removed. Pending: the independent review and the owner's approval.

## Verification

- `npm test`: 839 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- **Compared with the previous version** in known projects: 468 runs of `prompt`, `status --change` and `verify --change`, and 108 of `verify`,
  `verify --strict`, `verify --json` and `status`. The only differences are the role line of `prompt` and the "Profiles" line of `status`.
- 6 deliberate mistakes in the new code, all caught by the tests. The same tests pass in the copy without mistakes.
- After the review, the corrected test fails if `bootstrap` creates `profiles/README.md` again.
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

## Independent review (ADR-014)

The project owner ran two sessions of Antigravity CLI with Gemini on 2026-12-30:

1. **Opinion without seeing the proposal:** [second-opinion.md](second-opinion.md), on the version before the removal. Result: REMOVE WITH
   CONDITIONS.
2. **Review of the proposal:** below. No serious finding.

| Condition | State |
|---|---|
| An ADR that supersedes ADR-012 and ADR-036, and changes the hierarchy of ADR-004 | ADR-050, proposed until the owner approves it |
| `use-profile` names the replacement and exits 1; the message names `prompt --review` | Done |
| `--profile` exits 1 | **Not followed.** The owner decided on 2026-12-28 that old options are accepted during 5.x. The prompt without the role is complete, and the notice says that the option has no effect |
| No `profiles/` in `bootstrap` and `status`; existing folders not touched | Done, with tests |
| Tests, documents, help and diagram | Done. The SpecBoot template stays, as explained in Findings |
| Only in 5.0, in one reversible Change | Done. It must not ship in 4.4.x |

The opinion lists small losses in the role files: short checklists for testing, security, DevOps and releases. No command read them and no
project received them. The reviewer has not seen the corrections below.

## Review

Reviewed by Antigravity CLI (Gemini), 2026-12-30, at commit 3df3a82. Independence: another tool.
Not checked: `npm run lint` and the 6 eslint-dependent architecture-fitness tests (`eslint` / `node_modules` not installed in this copy), the external known-projects comparison (468 + 108 runs), and PR #142.

| ID | Severity | Finding | Status | Checked by |
|---|---|---|---|---|
| R1 | Minor | Notice wording contradicts `design.md:25` (`cli/src/commands/shared.js:389-390`, `docs/cli.md:54`): `design.md:25` says a user who used a specialist role such as `"security"` must write it in the request and "The notice says so", and `design.md:9` names `aief prompt --review` for the reviewer role, but running `aief prompt --profile architect` and `aief use-profile` prints `Instead: say in your request whether the assistant should implement or review.` (unlike `cli/src/commands/prompt.js:91`, which says `If you meant a role, say it in your request to the assistant.`). Update the notice in code/tests/docs (`shared.js`, `retired-options.test.js`, `docs/cli.md`) to mention stating a role in the request (and `aief prompt --review` for review), or amend `design.md:25`. | Fixed: the messages and `docs/cli.md` say to write the role in the request, and name `aief prompt --review` | |
| R2 | Minor | Existing-`profiles/` preservation test does not guard against `bootstrap` writing `profiles/README.md` (`cli/tests/retired-options.test.js:92-97`): the fixture pre-creates `profiles/README.md`, and `writeFile()` (`cli/src/commands/shared.js:25`) skips existing files by default, so that test would still pass if `writeFile(cwd("profiles", "README.md"), ...)` had not been removed from `bootstrap.js` (runtime behavior is correct: manual check with only `profiles/custom.md` added no file). Add a case or drop `profiles/README.md` from that fixture so the test verifies `bootstrap` adds nothing inside an existing `profiles/` directory. | Fixed: the folder of the test has no `README.md`, so a file that `bootstrap` adds makes it fail | |

Verdict: PASS WITH GAPS
