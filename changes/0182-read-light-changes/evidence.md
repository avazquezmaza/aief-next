# Evidence

## Summary

AIEF reads, verifies and closes a Change that has only `change.md`. Nothing changes for any other Change.

## Activities Performed

- `loadChange()` sets `light`. `change-verifier.js` checks its sections, refuses what needs the other files, and
  uses the closing rules of ADR-044 as blocking.
- `close --evidence-from` writes in `change.md`; `status` shows the depth; `prompt` names only that file.
- `aief-change` skill 2.2.0 says how to work one. The hash of 2.1.0 is recorded, so `aief update` refreshes it.
- Two assertions in `assistant-skill.test.js` name the new skill version.

## Verification

- `npm test`: 997 pass, 0 fail, 0 skipped.
- 33 deliberate mistakes in the new code: all make a test fail. One survived at first (only `spec.md` present);
  the test now covers it.
- **Known Changes:** 594 compared with `main`, 15 fields each: 0 differences. None has only `change.md`.
- `verify`, `verify --strict`, `verify --json` and `status` in whole projects: identical in 104 comparisons.
- Lint, `git diff --check` and `aief verify` clean.
- PR: https://github.com/avazquezmaza/aief-next/pull/133

## Findings

- Blocking from 4.4 needs no notice period, because no existing work has this form.

## Risks

- AIEF cannot tell whether work is simple. `Why light` is visible so that a reviewer can disagree.
- A line such as `Status: 200` in the Verification of a Light Change is read as its status. The result is an
  error that quotes the line, never a wrong close.
- AIEF 4.3 reports a Light Change as three missing files.

## Recommendations

- Do not write Light Changes in shared projects until everyone uses 4.4.

## Artifacts Produced

- `cli/src/core/domain/change.js`, `cli/src/core/services/change-verifier.js`
- `cli/src/commands/close.js`, `status.js`, `prompt.js`, `misc.js`
- `cli/tests/light-changes.test.js` (new)
- `aief-change` skill, `knowledge/decisions.md`, `docs/concepts.md`, `docs/cli.md`, `docs/workflow.md`

## Lessons Learned

- Asking for the sections a small Change needs also catches a Change that lost its files.

## Next Change

None created. Next in the plan: summarize closed Changes in `verify`, then prepare 4.4.
