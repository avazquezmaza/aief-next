# Evidence

## Summary

The old readers and their comparison test are deleted. One new test covers the two rules that only the
comparison protected.

## Activities Performed

- Tried 24 deliberate mistakes in the shared reader and its callers, against the comparison test and against
  the other tests. Two were detected only by the comparison, both in `evidenceSectionIsPlaceholder()`: an
  indented heading counts, and a bare `##` does not end the section.
- Added a test for both to `markdown-sections.test.js`. Each mistake now makes it fail.
- Deleted the two files.

## Verification

- `npm test`: 964 pass, 0 fail, 0 skipped: five comparison tests less, one test more.
- Coverage: 99.11 % lines, 88.78 % branches, 97.83 % functions. `markdown-sections.js`: 100 % in all three.
- Known Changes: 568 compared before and after the deletion, 15 results each, 0 differences.
- PR: https://github.com/avazquezmaza/aief-next/pull/130
- Lint, `git diff --check` and `aief verify` clean.

## Findings

- Change 0174 said that every rule stayed covered without the comparison. Two were not.
- Two of the 24 mistakes were detected by no test, with or without the comparison: headings of level 4 to 6
  in the reader, and the position of a split heading's end in a CRLF file.

## Risks

- A comparison with 4.3.0 now needs the old code from the Git history (`1ab8e52`).

## Recommendations

- None.

## Artifacts Produced

- Deleted: `cli/src/core/domain/legacy-section-readers.js`, `cli/tests/section-readers-parity.test.js`
- `cli/tests/markdown-sections.test.js`

## Lessons Learned

- Before deleting a comparison, check with deliberate mistakes what only it detects.

## Next Change

None created.
