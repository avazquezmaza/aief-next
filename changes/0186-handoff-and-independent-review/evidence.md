# Evidence

## Summary

In progress. A Change can hold a handoff note and review findings, `close` refuses an unresolved Blocker or Major, and
`aief-review` is installed next to `aief-change`. The real tests with Gemini CLI are pending.

## Verification

- `npm test`: 1029 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- **Same results as 4.4.0:** 614 known Changes, 15 fields each, 0 differences. 108 outputs of `verify`,
  `verify --strict`, `verify --json` and `status` in known projects, all identical.
- 38 deliberate mistakes in the new code. 33 were caught at first. Tests were added for four, and the fifth showed a condition
  that did nothing, which was removed. The 37 that remain are caught.
- Two existing tests were updated, only for the new `aief-change` version (2.3.0 to 2.4.0).
- PR: https://github.com/avazquezmaza/aief-next/pull/137
- Real tests between Claude Code and Gemini CLI: not run yet. Procedure in [real-tests.md](real-tests.md).

## Findings

- None of the 614 known Changes has `## Handoff` or `## Review`, so blocking now affects no existing Change.
- The failed attempt in the first handoff test was really tried: the second build returned `home-3`.

## Risks

- `Checked by` is text. AIEF cannot know who wrote it, or whether the reviewer was independent.
- Findings written as a list are not read, so they do not block.
- `cli/src` has about 7,040 lines. The plan expects fewer than 6,305 after the retirements of Stage 4.
