# Evidence

## Summary

The README files and guides describe the current AIEF. The OpenSpec and SpecBoot material moved to `docs/history/`. A new test keeps links, commands and the
first steps correct.

## Verification

- `npm test`: 865 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean. The example project passes its 3 tests.
- The new test fails with the previous documents, with a wrong heading, with an unknown option, and with a guide whose commands do not work.
- 108 runs of `verify` and `status` in known projects: identical.
- Manual: the two diagrams that changed were opened and read.
- README files and guides: 2,104 lines before, 1,963 after.
- PR: https://github.com/avazquezmaza/aief-next/pull/147

## Findings

Wrong statements corrected:

- `cli/README.md` described the OpenSpec delegation that 4.0 removed.
- `docs/cli.md` said that Gemini CLI has no skill, that `bootstrap` does not create Kiro's, and that `close` writes only a status.
- `docs/getting-started.md` said that the prompt carries the standards and skills. Since ADR-051 it names what to read.
- The starter standards said "Created by `aief adopt`", a command that no longer exists, and so did an example of `aief help`.
- The README said "AIEF 4.0 is implemented". It no longer names a version.
- After `bootstrap` there are two open Changes, so `aief close` needs `--change`. The first steps now include it.

## Risks

- The archived files keep their old text, with commands and links that no longer work. The history index says so.
- Links from outside to `adapters/`, `templates/specboot/` or `examples/openspec-mapping/` stop working.
- The test checks that commands exist, not that each sentence is true.
- Rollback: revert the pull request.
