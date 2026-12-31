# Evidence

## Summary

For a closed Change, the checks of `aief verify --strict` are notices. They no longer make the command fail.

## Verification

- `npm test`: 865 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- 108 runs in known projects: 99 identical. The other 9 are `verify --strict` in projects with a closed Change that failed it (9 of 538).
- The same `[strict]` lines appear before and after in every known project. Only the mark changes, from error to notice.
- PR: https://github.com/avazquezmaza/aief-next/pull/148

## Findings

- The approved plan for 5.0 said that `--strict` stops judging closed Changes. It was found missing while preparing the release.
- Change 0194 wrote in ADR-044 that `--strict` did not change in 5.0. That sentence was wrong and is corrected.

## Tests changed

- One test expected exit code 1 for a gap in a closed Change. It now expects a notice and exit code 0, and checks that an open Change still fails.

## Risks

- A project whose CI used `--strict` to judge closed Changes no longer fails for them. The notices remain visible.
- Rollback: revert the pull request.
