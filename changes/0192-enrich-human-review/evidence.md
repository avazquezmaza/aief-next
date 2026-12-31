# Evidence

## Summary

The Human Review tasks of a new Enrichment Change are `(human)` items, so `aief close` and the approval guard protect them. `aief enrich` offers only
the two providers that work.

## Verification

- `npm test`: 844 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- Manual: the approval guard refused an edit that checked "(human) Review spec.md" in a Change created by `aief enrich`.
- 576 runs of `prompt`, `status` and `verify` in known projects give the same output as before. No known project has an Enrichment Change.
- 6 deliberate mistakes, all caught by the tests.
- PR: https://github.com/avazquezmaza/aief-next/pull/144

## Findings

- **Two runs with the same source could create two Changes.** A new test failed in 5 of 24 repetitions. The second run now gives up its empty directory and
  says which Change exists. After the correction, 40 repetitions passed.
- **Limit that remains:** simultaneous runs with different names can get the same number. It also happens with `new-change`. `aief verify` and
  `aief status` report it, and the full name still works.
- `aief enrich constructor X` was accepted as a provider and failed with an internal error. Corrected.
- The acceptance criteria of `spec.md` asked for the same human approvals as `tasks.md`. Now only `tasks.md` does.

## Risks

- Existing Enrichment Changes keep tasks without a label. The documentation says how to add it.
- Rollback: revert the pull request.
