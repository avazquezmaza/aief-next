# Evidence

## Summary

`aief prompt` now waits for the answer when it asks which assistant to use. One condition changed.

## Activities Performed

- **Cause.** `prompt.js` asked `process.stdin.isTTY`. Reading `process.stdin` makes Node prepare the terminal
  for asynchronous use, in non-blocking mode. `promptSync()` then reads with `fs.readSync`, which does not
  wait and fails with `EAGAIN`; that error was taken as an empty answer.
- **Shown by** a small program in a terminal: after `process.stdin.isTTY` the read fails with `EAGAIN` at once;
  after `tty.isatty(0)`, which asks the same without touching `process.stdin`, it waits and returns the answer.
- **Correction.** `cli/src/commands/prompt.js` uses `tty.isatty(0)`. The comment on `promptSync()` in
  `commands/shared.js` says why nothing may touch `process.stdin` before it.
- `cli/tests/helpers/pty.py` runs a command in a pseudo-terminal and types when the question appears. Python was
  already used by this repository's diagram tests; the package has no new dependency.

## Verification

- `prompt-terminal.test.js`, 12 tests, 11 of them in a real terminal. Without the correction, the 9 that type
  an answer fail; with it, all pass.
- Linux, Node 24. Not run on macOS or with Node 22; CI covers Node 22 on Linux.
- `bootstrap --interactive`, tried in a terminal: it already worked, because it never reads `process.stdin`.
- `npm test`: 930 pass, 0 fail, 0 skipped. Lint, `git diff --check` and `aief verify` clean.
- PR: https://github.com/avazquezmaza/aief-next/pull/127, shared by Changes 0174, 0175 and 0176.

## Findings

- The defect was older than Stage 1. No test had opened a real terminal, and a simulated one hid it.

### Independent review

By Gemini (model "Gemini Neon", in Antigravity) on 2026-12-25, at the owner's request, on the uncommitted
working tree. It ran the checks itself and changed no file.

- **Verdict: approve.** No problem found. Putting the old terminal check back made `prompt-terminal.test.js` fail.

## Risks

- Windows is not covered: it has no pseudo-terminal of this kind, and the tests are skipped there.
- If another program leaves the terminal in non-blocking mode, the same error could return. The command
  would then stop, not choose.

## Recommendations

- None beyond the independent review.

## Artifacts Produced

- `cli/src/commands/prompt.js`, comment in `cli/src/commands/shared.js`
- `cli/tests/prompt-terminal.test.js`, `cli/tests/helpers/pty.py`
- `cli/tests/prompt-assistant-coexistence.test.js` (Change 0175): its simulated terminal follows the new check
- `docs/cli.md`

## Lessons Learned

- A question to the user needs a test that types the answer.

## Next Change

None created.
