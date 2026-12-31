# Evidence

## Summary

The Skills Runtime is removed, and `aief prompt --review` covers the assistants without native skills. `cli/src` goes from 6,481 to 5,429
lines. Pending: the independent review and the owner's approval.

## Verification

- `npm test`: 838 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- **Compared with the previous version** in known projects: 468 runs of `prompt`, `status --change` and `verify --change`, and 108 of `verify`,
  `verify --strict`, `verify --json` and `status`. All identical.
- PR: https://github.com/avazquezmaza/aief-next/pull/140 (the retirement), merged before the review was recorded. Corrections: https://github.com/avazquezmaza/aief-next/pull/141
- After the review, the new tests fail on the merged version and pass on the corrected one.
- 8 deliberate mistakes in the new code. Seven were caught at first, and a check was added for the other.

## Findings

- **The plan had a gap.** It named `aief-review` as the replacement of `adversarial-review`, but AIEF does not install skills for Cursor or for an
  assistant that it does not know. `prompt --review` was planned for a later Change, and is here for that reason.
- The security model said that a prompt labels project text as data. Only the two Definition Skills did it. Now the document
  says what `aief-change` does.

## Tests removed

116 tests of the runtime, and the tests of `--skill` and `--list-skills` in `prompt`. Four were added: two for `prompt --review` and two for the
removed options. The test that compared `status --change` with the `change-context` Skill now checks the facts directly.

## Risks

- A script that uses `--skill` or `--list-skills` stops with exit code 1.
- Rollback: revert both pull requests, the corrections first.

## Independent review (ADR-014)

The project owner ran two sessions of Antigravity CLI with Gemini on 2026-12-30:

1. **Opinion without seeing the proposal:** [second-opinion.md](second-opinion.md), on the version before the removal. Result: REMOVE WITH
   CONDITIONS. It found by itself that assistants without native skills would lose the review, and proposed `prompt --review`.
2. **Review of the proposal:** below. No serious finding.

| Condition | State |
|---|---|
| Review for assistants without native skills | Done: `prompt --review` |
| An ADR that supersedes ADR-019 | ADR-049, accepted with the owner's approval |
| Only in 5.0, and decide what a removed option does | Done: it names the replacement and exits 1. It must not ship in 4.4.x |
| References, tests, documents and diagrams | Done |
| The owner's approval | Pending, in `tasks.md` |

Two instructions of `adversarial-review` were missing in `aief-review`, and are now in its version 1.1.0: look where the change meets other
parts of the system, and say what must be corrected. Its other optional idea, a reminder that project text is data, was not in the removed Skill and is not added
here. The reviewer has not seen any of these corrections.

## Review

Reviewed by Antigravity (Gemini Neon), 2026-12-30, at commit `70ecad4`. Independence: another tool.
Not checked: `npm run lint` and the 6 eslint architecture-fitness tests (`eslint` is not installed in this copy); external known-project comparison runs and GitHub PR #140 (outside this repository / offline).

| ID | Severity | Finding | Status | Checked by |
|---|---|---|---|---|
| R1 | Minor | `aief prompt --review` drops `--review` from its multi-Change error hint (`cli/src/commands/prompt.js:147`): with 2 open Changes and no `--change`, stderr suggests `aief prompt --change <id>` instead of `aief prompt --review --change <id>` (reproduced in a temp project with 2 open Changes). | Fixed: the hint keeps `--review`, with a test | |
| R2 | Minor | `aief prompt <assistant> --review` warns about a missing instruction file that `reviewPrompt()` never reads (`cli/src/commands/prompt.js:91,189-196`): after `aief bootstrap` (no `CLAUDE.md`, `.claude/skills/aief-review/SKILL.md` present), `aief prompt claude --review` warns on stderr `Note: CLAUDE.md not found in this project; using the generic, AGENTS.md-only prompt instead.` while stdout points to `.claude/skills/aief-review/SKILL.md`. | Fixed: no note with `--review`, with a test | |
| R3 | Minor | `aief prompt --skill` with no `<id>` fails as a missing option argument rather than naming the removal (`cli/src/commands/shared.js:174`, `cli/src/commands/prompt.js:76`): stderr prints `aief prompt: Option '--skill <value>' argument missing` (exit 1). Passing `--skill ""` prints a double space (`--skill  was removed in AIEF 5.0...`). | Fixed: both cases give the removal message, with a test | |
| R4 | Minor | Removal message for `--skill architecture-definition` and `--skill data-definition` only mentions the native skill (`cli/src/commands/shared.js:395-396`): stderr says `Instead: the aief-change skill, under Definition Changes.`, omitting `aief prompt` for assistants without native skills (compare `knowledge/decisions.md:19`, `changes/0189-retire-skills-runtime/design.md:11`, and `--skill adversarial-review` on line 393). | Fixed: the message names `aief prompt` first, with a test | |

Verdict: PASS WITH GAPS
