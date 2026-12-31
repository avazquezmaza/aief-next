# Evidence

## Summary

AIEF 5.0.0 is prepared: version, release notes, release index and a script to try it on a copy. The pilots and the owner's approval are pending.

## Verification

- `npm test`: 865 pass, 0 fail. Coverage: 99.24 % lines, 91.58 % branches, 98.87 % functions (4.4: 99.13, 89.55 and 97.92).
- Lint clean. `npm audit`: 0 vulnerabilities. `node cli/bin/aief.js --version`: `aief 5.0.0`.
- `cli/src`: about 5,650 lines, below the limit of 6,305. No runtime dependency.
- Update from 4.4.0, with a project created by the 4.4.0 tag: `aief update` refreshes `AGENTS.md` and the skills, `aief verify` passes, and `aief close` names what
  the old Adoption Change lacks.
- Back to 4.4.0: `aief verify` passes with a Light and a Full Change created by 5.0.
- `pilot.sh`, in disposable projects: the original is identical, byte by byte, and keeps its branch. The copy has no remotes, no `.env` and no link that leads
  out of it. It also works from a git worktree. It refuses an existing folder, a copy inside the project, and a project without AIEF.
- Not run: the pilots in real projects. The owner runs them.
- PR: https://github.com/avazquezmaza/aief-next/pull/149

## Acceptance criteria of the 5.0 plan

| Criteria | State |
|---|---|
| Same results for closed Changes; the closing rules block; Light works; way back to 4.4 | Met |
| `doctor`, handoff and independent review with real assistants | Met in Changes 0175 and 0186 |
| Retired functions have a replacement and an independent review | Met in 0187, 0189 and 0190 |
| Size, dependencies, tests, coverage; Codex described as not tested | Met |
| The prompt omits nothing necessary in real work | Pending: pilots |
| Two or three pilots without unexpected errors | Pending: pilots |

## Risks

- The new closing rules can be wrong for a way of writing that no known project uses. The pilots look for that.
- Rollback: install 4.4.0 again.
