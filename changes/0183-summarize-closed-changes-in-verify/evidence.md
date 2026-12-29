# Evidence

## Summary

`aief verify` prints one line for all closed Changes without problems. Here the output goes from 11,222 to 805
characters.

## Activities Performed

- `verifyProject()` counts them. `addChangeLines()` still prints every problem.
- Three existing tests looked for a closed Change by name in `aief verify`. They now use `verify --change`, with the
  same assertion. One in `change-status.test.js` expects the count.

## Verification

- `npm test`: 992 pass, 0 fail, 0 skipped.
- Known projects: 104 outputs of `verify`, `verify --strict`, `verify --json` and `status` compared with `main`. All are
  equal once the replaced lines are counted, including errors and exit code.
- 5 deliberate mistakes in the new code: all make a test fail.
- Lint, `git diff --check` and `aief verify` clean.
- PR: https://github.com/avazquezmaza/aief-next/pull/134

## Findings

- For all known projects together, the output of `aief verify` goes from 37,682 to 11,371 characters.

## Risks

- A script that looks for `(closed)` lines in the text will not find them. `verify --json` never had them.

## Recommendations

- Mention the new line in the 4.4 release notes.

## Artifacts Produced

- `cli/src/core/services/change-verifier.js`, `docs/cli.md`
- `cli/tests/verify-closed-summary.test.js` (new), three existing test files

## Lessons Learned

- A list that only grows hides what needs attention.

## Next Change

None created. Next in the plan: prepare release 4.4.
