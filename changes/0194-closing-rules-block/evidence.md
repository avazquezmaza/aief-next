# Evidence

## Summary

`aief close` now refuses a Change that does not meet the closing rules. In 4.4 the same rules were notices. `aief verify --change` still only shows them.

## Verification

- `npm test`: 862 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- 7 deliberate mistakes, all caught by the tests; the control without a mistake passes.
- Known projects, 539 closed Changes: none gives a different result.
- Known projects, 75 open Changes: `verify` passes or fails as before. 10 could close in 4.4, and 5 of them now need something else.
- 108 runs of `verify` and `status` for whole projects: identical.
- PR: https://github.com/avazquezmaza/aief-next/pull/146

## Findings

- **The Change that `aief bootstrap` creates could never close:** its scope, requirements and criteria were the empty template. Now it says what
  `bootstrap` did, and closes after its tasks.
- A missing `spec.md` was going to be reported twice. It is reported once.
- The `aief-change` skill did not say how to declare a check. Version 2.7.0 does, and forbids changing a result only to close.

## Tests changed

- `closing-rules.test.js` and one test in `spec-approvals.test.js` expected that 4.4 closes anyway. They now expect the refusal, as ADR-044 decided.
- Other tests closed Changes with empty files. Their files were completed, and what they check did not change. Two of them imported a
  report with a failure, and now import one without failures.

## Risks

- **An open Adoption Change created by 4.4 or earlier needs its scope, requirements and criteria written** before it can close. The messages name each one.
- A result written without a command or `Manual:` blocks. 1 of the 75 open Changes has this.
- Rules based on text can be wrong. A person can accept a failure or a check that was not run, but not the other problems.
- Rollback: remove one line from `checkChangeReadiness()`, and the rules only show again in `verify --change`.
