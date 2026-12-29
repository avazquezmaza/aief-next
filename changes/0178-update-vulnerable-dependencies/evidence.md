# Evidence

## Summary

Four lockfiles updated. `npm audit` finds nothing in any of them.

## Activities Performed

- `npm audit fix --ignore-scripts` in `cli/`, and the same with `--package-lock-only` in the samples.

| Package | Before | After | Alerts |
|---|---|---|---|
| `cross-spawn` | 7.0.6 | 7.1.2 | 13, 15 |
| `minimatch` | 10.2.6 | 11.0.27 | 14 |
| `brace-expansion` | 5.0.9 | 5.1.6 | 9 |
| `eslint` | 10.9.1 | 10.17.0 | Brings the three above |
| `proxy-addr` (samples) | 2.0.7 | 2.0.8 | 10, 11, 12 |
| `semver` (two samples) | below 7.8.6 | 7.8.6 | 16, 17 |

`body-parser` and `qs` in the samples were also updated; `npm audit` reported them and Dependabot did not.

## Verification

- `npm audit`: 0 vulnerabilities in the four projects.
- `npm test`: 968 pass, 0 fail. Lint, `npm sbom`, `git diff --check` and `aief verify` clean.
- PR: https://github.com/avazquezmaza/aief-next/pull/129
- The three samples build. In `executions-service`, one of two tests fails, with the old versions too: it
  returns rows of another tenant. The other two samples pass.

## Findings

- None of the alerts could be exploited in AIEF: the CLI does not ship these packages, ESLint is not run with
  the options that start other programs, and the samples do not configure trusted proxies.

## Risks

- One new development dependency asks for Node 22.18 or later. Older 22.x versions may show a warning when
  installing the lint tools. Users of the CLI are not affected.

## Recommendations

- None.

## Artifacts Produced

- `cli/package-lock.json`
- `package-lock.json` in the three samples of `changes/0096-run-usability-validation-study/fixtures/`

## Lessons Learned

- None.

## Next Change

None created.
