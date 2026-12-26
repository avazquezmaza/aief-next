# Evidence

## Summary

`verify --strict` reads whole sections, and `close --evidence-from` writes into `## Verification` whatever it
holds and whatever the file's line endings are. D-A, D-B and D-C can no longer be reproduced.

## Activities Performed

- **D-A.** `firstLineAfterHeading()` is replaced by `sectionHasContent()` in `change-verifier.js`.
- **D-B and D-C.** `sectionBodySpan()` in `evidence-sections.js` finds the section by its heading alone, and what
  is written uses the first line ending found in the file.
- The new tests were written first: 28 of them failed on the old code.
- **Two tests that pinned the old results changed on purpose.** `known defects are unchanged` now states the
  corrected results. The comparison with the 4.3.0 readers covers these two readers only where 4.3.0 was right,
  and checks that it did compare. `legacy-section-readers.js` is untouched.

## Verification

- `npm test`: 968 pass, 0 fail, 0 skipped. Lint, `git diff --check` and `aief verify` clean.
- Coverage: 99.06 % lines, 89.16 % branches, 97.88 % functions, measured before the last five tests were added.
- **Known Changes:** 567 compared, 15 results each. Two results differ, see Findings. The output of `verify`,
  `verify --strict`, `verify --json` and `status` is identical in all 104 comparisons.
- **Generated files:** 32,593 with LF and text in the section give, byte for byte, what the previous code gave.
  In 60,000, the CRLF version gives the same text as LF, a second run changes nothing, and the next section stays.
- **Mutations:** 21 of 22 make a test fail. The other one treats an indented `###` after the report as a
  heading; the code reads it as text, as before.
- Linux, Node 24. CI covers Node 22 and 24.
- PR: https://github.com/avazquezmaza/aief-next/pull/128

## Findings

- **The two differences** are the captures for Changes 0007 and 0008. Their `## Verification` has no blank line
  below, and the previous code added a second section at the end. It is D-C in another form. Both are closed, so
  the command does not run on them.
- `deferred-defects.md` (Change 0174) says no result changes for D-A or D-B. That holds; this third form was not
  described there.

## Risks

- `--strict` can fail where it passed: a section left empty right before another heading is now reported. None
  of the known Changes is affected.
- `## Verification` must still be written exactly so. With another case or extra spaces, a new section is added
  at the end, as before.
- A file that an earlier version left with two `## Verification` sections is not repaired.

## Recommendations

- None.

## Artifacts Produced

- `cli/src/core/services/change-verifier.js`, `cli/src/core/domain/evidence-sections.js`
- `cli/tests/strict-section-content.test.js` (new), `cli/tests/evidence-sections.test.js`,
  `cli/tests/markdown-sections.test.js`, `cli/tests/section-readers-parity.test.js`
- `docs/cli.md`

## Lessons Learned

- Comparing with real files found a form of the defect that nobody had described.

## Next Change

None created.
