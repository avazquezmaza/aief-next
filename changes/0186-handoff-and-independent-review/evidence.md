# Evidence

## Summary

A Change can hold a handoff note and review findings, `close` refuses an unresolved Blocker or Major, and
`aief-review` is installed next to `aief-change`. Claude Code and Gemini passed work to each other, and Gemini reviewed a
Change, from its id alone.

## Verification

- `npm test`: 1029 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- **Same results as 4.4.0:** 614 known Changes, 15 fields each, 0 differences. 108 outputs of `verify`,
  `verify --strict`, `verify --json` and `status` in known projects, all identical.
- 38 deliberate mistakes in the new code. 33 were caught at first. Tests were added for four, and the fifth showed a condition
  that did nothing, which was removed. The 37 that remain are caught.
- Two existing tests were updated, only for the new `aief-change` version (2.3.0 to 2.4.0).
- PR: https://github.com/avazquezmaza/aief-next/pull/137
- Real tests: passed, see below.

## Real tests

Run by the project owner on 2026-12-30, once each, following [real-tests.md](real-tests.md). Claude Code 2.1.358 (Opus 5.6) and
Antigravity CLI 1.6.6 (Gemini Neon, High). Gemini CLI was planned, but the owner's account had no quota left in it.

| Test | Result |
|---|---|
| Claude Code to Gemini | Passed. It used the note's design, did not try the counter that had failed, and kept the finished tasks. |
| Gemini stops halfway | Passed. It did the two tasks asked, and left state, decision and next step. |
| Gemini to Claude Code | Passed. It reused `roundPrice` without changing it and finished the rest. |
| Review by Gemini | Passed. It changed only `## Review`, found the three seeded defects and two more, and `close` refused. |

- Gemini had no failed attempt to report, so not repeating one was tested only from Claude Code to Gemini.
- The model of the review is not in its text: it wrote "Antigravity (Gemini)".
- The review showed a defect: `status --change` printed each blocking finding twice. Corrected, with a test.

## Findings

- None of the 614 known Changes has `## Handoff` or `## Review`, so blocking now affects no existing Change.
- The failed attempt in the first handoff test was really tried: the second build returned `home-3`.

## Risks

- `Checked by` is text. AIEF cannot know who wrote it, or whether the reviewer was independent.
- Findings written as a list are not read, so they do not block.
- `cli/src` has about 7,040 lines. The plan expects fewer than 6,305 after the retirements of Stage 4.
