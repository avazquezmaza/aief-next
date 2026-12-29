# Evidence

## Summary

Four options that AIEF 5.0 retires now print what to use instead. They work as before.

## Activities Performed

- `warnRetired()` in `commands/shared.js` holds one replacement text per option and per registered Skill.
- `aief analyze`, `aief help` and the error for an unknown assistant no longer suggest `--profile`.
- The guides no longer use `--profile` in their examples, and mark profiles and the Skills Runtime as retired in 5.0.
- **Two existing tests changed on purpose.** One expected `--profile` in the error for an unknown assistant. The
  other compares prompts with stdout and stderr joined; it now separates the notice and still requires the
  prompt to be identical.

## Verification

- `npm test`: 974 pass, 0 fail, 0 skipped. Lint, `git diff --check` and `aief verify` clean.
- PR: https://github.com/avazquezmaza/aief-next/pull/132
- `retired-options.test.js`, 6 tests: the standard output with `--profile` differs from a plain prompt only in the
  role name, and every registered Skill has a replacement.

## Findings

- After `aief analyze`, the suggested prompt used the `architect` role. It now uses the default role; the
  instructions for an Analysis Change are the same.

## Risks

- Two replacements arrive only in 5.0: the `aief-review` skill and the Definition guidance in `aief-change`. The
  notices say so. Until then the retired options remain the way to get that text.

## Recommendations

- None.

## Artifacts Produced

- `cli/src/commands/shared.js`, `prompt.js`, `misc.js`, `analyze.js`
- `cli/tests/retired-options.test.js` (new), `cli-skills-and-maturity.test.js`, `cli-next-change-and-runtime.test.js`
- `docs/cli.md`, `workflow.md`, `concepts.md`, `configuration.md`, `examples.md`, `getting-started.md`, `README.md`

## Lessons Learned

- None.

## Next Change

None created.
