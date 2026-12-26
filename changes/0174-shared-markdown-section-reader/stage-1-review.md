# Stage 1: guide for the independent reviewer

For a reviewer who did not write this code (ADR-014). It says what changed, where to look and how to check
each claim without trusting the implementer. The review of 2026-12-25 is recorded in the `evidence.md` of each
Change, with the corrections it caused in 0175.

Written before the first commit, when everything was in the working tree. The base is `1ab8e52`, AIEF 4.3.0.

## What to review

| Part | Question | Code | Tests | Record |
|---|---|---|---|---|
| Section reader | Does any result change without being listed? | `markdown-sections.js`, and its callers `change.js`, `definition-enrichment.js`, `evidence-sections.js`, `change-verifier.js` | `markdown-sections`, `section-readers-parity`, `acceptance-criteria-blocking` | `evidence.md` here |
| Removal of the old readers | May the two files be deleted? | `legacy-section-readers.js` | `section-readers-parity` | `review-package.md` here |
| Assistant registry and policy check | Are the loading rules those of each vendor? | `assistants.js`, `policy-loading.js`, `bootstrap.js`, `doctor.js` | `policy-loading`, `assistant-parity`, `assistant-resolver` | `evidence.md` of 0175 |
| Interactive choice | Does it wait, and never choose alone? | `prompt.js`, `promptSync()` in `commands/shared.js` | `prompt-terminal`, `prompt-assistant-coexistence` | `evidence.md` of 0176 |
| ADR-043 | Does it claim more than its evidence? | `detectedBy` in `assistants.js` | `assistant-resolver` | `knowledge/decisions.md` |

Files are under `cli/src/core/domain/`, `cli/src/core/services/`, `cli/src/commands/` and `cli/tests/`.

## See the changes

```bash
git status --short              # new files appear here, not in git diff
git diff 1ab8e52 -- cli/src     # changed code
git diff 1ab8e52 -- cli/tests   # existing tests that changed
git diff 1ab8e52 -- docs knowledge cli/templates .agents .kiro
```

## Check the main claims

1. **Everything passes:** `npm test`, `npm run lint`, `node cli/bin/aief.js verify`, `git diff --check`.
2. **The new tests can fail.** In a copy of the working tree, make one change at a time and run the test named:
   - remove `anyLineBreak: true` in `change.js`: `acceptance-criteria-blocking` fails;
   - remove `splitTitle: true` in `change.js`: `acceptance-criteria-blocking` fails;
   - write `process.stdin.isTTY` instead of `tty.isatty(0)` in `prompt.js`: `prompt-terminal` fails.
3. **Results equal 4.3.0.** Extract it with `git archive 1ab8e52 cli`, then use `corpus-check.mjs` in this
   directory on your own AIEF projects. Its first lines say how; it only reads them.
4. **The old readers are faithful copies.** `review-package.md`, "How to check it".
5. **The interactive choice.** In a project with `CLAUDE.md`, `GEMINI.md` and one open Change, run
   `node <worktree>/cli/bin/aief.js prompt` and type a name.

## Results the implementer obtained (2026-12-25, Linux, Node 24)

| Check | Result |
|---|---|
| Test suite | 930 pass, 0 fail, 0 skipped (818 in 4.3.0) |
| Coverage of `src/` | 99.12% lines, 89.09% branches, 97.86% functions |
| 567 known Changes, 15 results each | 0 differences |
| 104 outputs of `verify` and `status` | Identical |
| Copy without the old readers and their test | 926 pass, lint and `aief verify` clean |

## Where to look hardest

- **Two accepted differences** from 4.3.0, neither in Acceptance Criteria: `##` with spaces and no title in a
  Definition Change, and unusual line breaks in the other sections.
- **Line breaks.** Acceptance Criteria follows its own rule on purpose. Is the exception clear in the code?
- **`firstLineAfterHeading`** has two ways to find the line, one for Acceptance Criteria only.
- **Defects D-A, D-B and D-C** are left in on purpose: `deferred-defects.md`.
- **Not observed, only documented:** how each assistant loads `AGENTS.md`. `manual-validation.md`
  (0175) is only partly done. Codex has not been run at all.
- **Not run:** macOS, Windows, Node 22.

## Record the review

Write the outcome in the `evidence.md` of each Change, with the reviewer's name. Only then may the
`(review)` item in each `tasks.md` be checked. The three Changes can be accepted separately, except that the
updated `prompt-assistant-coexistence.test.js` (0175) needs the correction of 0176.
