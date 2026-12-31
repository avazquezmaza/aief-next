# Evidence

## Summary

The Hooks Runtime is removed, and `Next:` in `verify` now gives the right command. `cli/src` goes from 7,037 to 6,481 lines.
Gemini reviewed it twice. The owner approved the retirement on 2026-12-30.

## Verification

- `npm test`: 957 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- **Compared with the previous version** in known projects, 117 runs of `verify --change` and the same with `--json`: JSON and
  exit codes are identical. The text differs only in the Hook lines and in `Next:`.
- **No recommendation lost:** in 116 of the 117, `Next:` now starts with what the Hook said, or the Hook said nothing. In the other one
  `verify` fails, and `Next:` says to fix the problems first, as before.
- 108 runs of `verify`, `verify --strict`, `verify --json` and `status`: 99 identical. The other 9 are `verify` for the whole project.
- PR: https://github.com/avazquezmaza/aief-next/pull/138
- 5 deliberate mistakes in the new code, all caught.

## Findings

- **The plan was wrong about the replacement.** It said that `Next:` already did what the Hook does. In 63 of the 117 runs they
  did not agree, and the Hook was right.
- One existing test expected `verify` to say that a new adoption Change "looks ready", while `close` refuses it for two
  open `(human)` tasks. Its expected text was corrected, and the test now also checks that `close` refuses.

## Tests removed

67 tests of the runtime itself, two of its lint rule, and four about its lines in `prompt` and `verify`. One test was added for
`Next:`. The test that `verify --change` writes nothing stays.

## Risks

- A script that reads `Hook recommendation:` stops finding it.
- Rollback: revert the pull request.

## Independent review (ADR-014)

The project owner ran two sessions of Antigravity CLI with Gemini on 2026-12-30:

1. **Opinion without seeing the proposal:** [second-opinion.md](second-opinion.md), on the version before the removal. Result: REMOVE WITH
   CONDITIONS. It found by itself that `Next:` did not replace the Hook, and proposed the same correction.
2. **Review of the proposal:** below. No serious finding.

| Condition | State |
|---|---|
| Consensus and the owner's approval | Done: both reviews agree, and the owner approved it in `tasks.md` |
| An ADR that supersedes ADR-020 | ADR-048, accepted with the merge |
| `Next:` uses the readiness rules | Done, with a test |
| Decide about `doctor --verbose` | Accepted, adds nothing and says so |
| Clean removal, before the Skills Runtime | Done. A comment in `shared.js` was missing, and is corrected |

## Review

Reviewed by Antigravity CLI (Gemini), 2026-12-30, at commit 5d4205f. Independence: another tool.
Not checked: `npm run lint` and the 6 ESLint tests in `cli/tests/architecture-fitness.test.js` (`cli/node_modules` is not installed in this copy); the external known-project comparison runs cited in `evidence.md` (not present in this repository).

| ID | Severity | Finding | Status | Checked by |
|---|---|---|---|---|
| R1 | Minor | `docs/architecture.md:68-69` states that `next-action.js` turns `checkChangeReadiness()` into the single "what's next" shared by `status`, `prompt`, `verify` and Skills. `cli/src/commands/verify.js` and `cli/src/core/services/change-verifier.js` do not import or call `next-action.js`; `verify` calls `checkChangeReadiness()` directly (as `cli/src/core/services/next-action.js:23` reflects). | Fixed: the text says that `verify` applies the same rule | |
| R2 | Minor | `cli/src/core/services/change-verifier.js:366-368` keeps an outdated comment ("a Change whose evidence is complete must be pointed at `close`, never back at `prompt`") directly above line 369, which now uses `!checkChangeReadiness(activeChange).length` and points incomplete readiness back to `prompt`. | Fixed: comment rewritten | |
| R3 | Minor | `cli/tests/architecture-fitness.test.js:24` still refers to "these three rules" and line 85 still filters for `m.ruleId === "no-restricted-properties"`, which only belonged to the removed `src/hooks/**/*.js` lint rule in `cli/eslint.config.js`. | Fixed: both references removed | |

Verdict: PASS WITH GAPS
