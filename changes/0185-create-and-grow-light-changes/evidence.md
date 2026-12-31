# Evidence

## Summary

`aief new-change --depth` creates Light, Normal and Full Changes, and `aief grow` turns a Light one into Normal. A new
Normal Change starts with 18 headings instead of 27; a Light one, with 8.

## Verification

- `npm test`: 1015 pass, 0 fail, 0 skipped. Lint, `git diff --check` and `aief verify` clean.
- **Same results as 4.4.0:** 614 known Changes, 15 fields each, 0 differences. 108 outputs of `verify`,
  `verify --strict`, `verify --json` and `status` in known projects, all identical.
- **Update:** in a project created with 4.4.0, `aief update` refreshes `AGENTS.md` and the three skill copies.
- 31 deliberate mistakes in the new code. 29 were caught at first. One more is caught by a test added for it
  (`aief grow <wrong id>`). The last one gives the same result: without git, both paths return no files.
- Six existing tests were updated for the new templates, the skill version and the message that names `aief grow`.
- PR: https://github.com/avazquezmaza/aief-next/pull/136

## Findings

- No open known Change has Acceptance Criteria or `Why light` in `change.md`, so the block after growing affects only
  Changes that grew.
- The global `aief` command on the owner's machine runs the main working tree. This Change was made in a separate
  worktree, so that the trial of 4.4 does not use unfinished code.

## Risks

- A Light Change can be used for risky work. The five questions in the skill, `Why light` and the notices help, but the
  reviewer decides.
- The branch signals can be wrong when a branch holds several Changes. That is why they never block.
- `cli/src` has 6,924 lines. The plan expects fewer than 6,305 at the end, after the retirements of Stage 4.
- A script that expects `Success Criteria`, `Goal` or the nine evidence headings in new Changes will not find them.

## Next Change

None created. Next in the plan: handoff and independent review (W5).
