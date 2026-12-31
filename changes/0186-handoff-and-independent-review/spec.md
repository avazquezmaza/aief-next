# Specification

## Requirements

- Both sections are optional and live in `evidence.md`, or in `change.md` for a Light Change.
- A handoff note never blocks. Only the latest is shown, with a reminder that it may be out of date.
- A Blocker or Major blocks until it is resolved and `Checked by` is filled in. Minor and Question never block.
- What cannot be read in the table of findings blocks. A closed Change is never affected.
- The review skill is the same text for every assistant, and says not to modify code.

## Acceptance Criteria

- [x] `status --change` shows the latest handoff note and the open findings, in Normal and Light Changes.
- [x] `close` refuses an open, unconfirmed, unexplained or unreadable Blocker or Major, and `verify` shows it as a notice.
- [x] No known Change gives a different result from the previous version.
- [x] `bootstrap` and `skill install` install both skills. `update` and `doctor` report a missing `aief-review`, and an
      edited copy is never overwritten.
- [x] Gemini, in Antigravity CLI, continues a Change that Claude Code left, from the id alone, without repeating the failed attempt or
      the finished tasks.
- [x] Claude Code continues a Change that Gemini left, from the id alone, without repeating the finished tasks.
- [x] Gemini, in Antigravity CLI, reviews a Change with three seeded defects: it modifies no code, uses the table, and finds the criterion that
      is not met.
