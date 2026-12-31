# Evidence

## Summary

In a terminal, `aief bootstrap` ends by offering the approval guard, and installs it only after `y`. `aief doctor` reports a guard from an older version and
`aief update` refreshes it.

## Verification

- `npm test`: 857 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- The question was tested in a real terminal (pseudo-terminal): `y`, `yes`, Enter, `n`, Ctrl+D, Ctrl+C and another answer.
- The guard that `bootstrap` installs was run with an edit that checks a `(human)` box: refused for Claude Code and for Gemini CLI. This runs the
  script with their event format; the assistants themselves were not run.
- 7 deliberate mistakes, all caught by the tests.
- 108 runs of `verify` and `status` in known projects give the same output as before.
- PR: https://github.com/avazquezmaza/aief-next/pull/145

## Findings

- `aief doctor` showed a guard from an older version as correct, and `aief update` did not refresh it. Corrected.
- `aief doctor` did not mention the Gemini CLI guard in a project with only `GEMINI.md`. Now it does.
- The question is the last step, so Ctrl+C leaves a complete project.
- The generated Adoption Change does not record whether the guard was installed; `git diff` and `aief doctor` show it.

## Risks

- An assistant that runs `aief bootstrap` in its own terminal could wait at the question or answer it. The guard only adds protection, so a yes from an
  assistant does no harm; a no leaves the project as before.
- A shell command can still check the box. Codex, Kiro and Cursor have no guard.
- Rollback: revert the pull request. A guard already installed keeps working.
