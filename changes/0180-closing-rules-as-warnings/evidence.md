# Evidence

## Summary

`aief close` and `aief verify --change` now name what AIEF 5.0 will require. Nothing new blocks in 4.4.

## Activities Performed

- `verification-outcome.js` reads what `## Verification` declares: failed, not run, or something recorded.
- `closingProblems()` in `change-verifier.js` is the one list. Both commands print it as notices. The checks for
  empty sections are shared with `--strict`, with the same text.
- `junit-report.js` counts a suite inside another one once. It also ignores comments and captured output, and
  accepts `>` inside a name.
- ADR-044 records the owner's decisions of 2026-12-28.

## Verification

- `npm test`: 985 pass, 0 fail, 0 skipped. Coverage: 99.13 % lines, 89.55 % branches, 97.92 % functions.
- 22 deliberate mistakes in the new code: all make a test fail.
- **Known Changes:** 590 compared with the previous code. What blocks a close is the same in all of them.
  The output of `verify --change` changes only in 32 open Changes, which now show notices.
- `verify`, `verify --strict`, `verify --json` and `status` for whole projects: identical in 104 comparisons.
- PR: https://github.com/avazquezmaza/aief-next/pull/131
- Lint, `git diff --check` and `aief verify` clean.
- CodeQL alert 8 on the PR (removing comments could join the text around them into a tag): comments and CDATA
  are now skipped while reading, not removed. A new test fails with the previous code. Coverage and the
  comparisons above were measured before this fix.

## Findings

**Which notices would appear.** The rules were applied to every known Change as if it were open:

| Notice | This repository (178) | Other projects (411) |
|---|---|---|
| Any | 76 | 60 |
| Unchecked criteria | 74 | 38 |
| Sections empty or untouched | 1 | 13 |
| No Acceptance Criteria section | 0 | 4 |
| No verification recorded | 5 | 3 |
| Declared failure | 0 | 1 |

- A first version gave the "no verification" notice in 41 Changes of other projects. Most had free-form evidence
  or a numbered heading. Evidence without a `## Verification` heading is now read whole.

## Risks

- A result written without a command, such as "all tests pass", gives a notice. `Manual:` resolves it.
- Markers are in English. A failure declared with other words is not detected.
- One acceptance clears every failure in the Change, and AIEF does not check what it names.
- Nested suites that disagree are read with the larger number, so a total may be lower than the real one. A
  failure is never hidden.

## Recommendations

- Use 4.4 in real projects before 5.0, and note every notice that is wrong or unclear.

## Artifacts Produced

- `cli/src/core/domain/verification-outcome.js` (new), `cli/src/core/domain/junit-report.js`
- `cli/src/core/services/change-verifier.js`, `cli/src/commands/close.js`
- `cli/tests/closing-rules.test.js` (new), `cli/tests/junit-report.test.js`
- `knowledge/decisions.md`, `docs/cli.md`, `docs/workflow.md`

## Lessons Learned

- Measuring a rule on real Changes before shipping it removed most of its wrong notices.

## Next Change

None created. Next in the plan: read Changes that have only `change.md`.
