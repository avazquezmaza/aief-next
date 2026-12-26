# Review package: removal of the old section readers

For the independent reviewer ADR-014 requires. Written by the implementer: it is input for that review,
not the review. Nothing has been deleted.

**Question to decide:** may `cli/src/core/domain/legacy-section-readers.js` and
`cli/tests/section-readers-parity.test.js` be removed?

## What each old reader does and what replaces it

All six consumers have moved. The product does not import the old file; only the parity test does.

| Old reader | What it does | Used by | Replacement |
|---|---|---|---|
| `splitSections` | Every `##` section of a Definition Change, by title; the last one wins | `analyzeDefinitionSections`: `status`, `verify --strict`, `close` | Same name, over `readSections` (`untitled: false`) |
| `evidenceSectionIsPlaceholder` | Whether Summary or Verification has no real text | `classifyEvidence`: `status`, `verify`, `close` | Same name, over `findSection` (`indented: true, untitled: false`) |
| `parseSpecApprovalLines` | `(human)` and `(review)` criteria in Acceptance Criteria | `close`, `verify --strict`, approval history | Same name, over `findSection` (`splitTitle: true, anyLineBreak: true`) |
| `parseDependsOn` | Ids under Depends on | `status`, `verify`, `close` | Same name, over `findSection` (`splitTitle: true`) |
| `extractSection` | First line of text after a `##` or `###` heading, despite its name | `verify --strict` | `firstLineAfterHeading`, over `readHeadings` (`splitTitle: true`) |
| `sectionBodySpan` | Where a section's text starts and ends, to write into it | `close --evidence-from` | Same name, over `readHeadings` |

## Evidence that behavior is preserved

- 567 known Changes, 15 results each: 0 differences.
- 104 real outputs of `verify` (plain, `--strict`, `--json`) and `status`: identical to 4.3.0.
- 6,000 generated documents, including headings split in two lines, and every Change file here with both
  line endings: equal, reader by reader.
- 20,000 more generated documents mixing every kind of line break: Acceptance Criteria gives the same result.
- Two differences remain outside Acceptance Criteria, both accepted by the owner and listed in `evidence.md`. The parity test states
  the old and the new result of each. Neither reaches an approval.

## Risks of the removal

- The comparison with 4.3.0 can no longer be run from the repository. The old code stays in Git (`1ab8e52`).
- A difference in a shape nobody has generated or seen would be harder to recognize as new.
- Known defects D-A, D-B and D-C stay pinned in `markdown-sections.test.js`, which is not removed.

## How to check it

1. Compare `legacy-section-readers.js` with the originals: `git show 1ab8e52:cli/src/core/domain/change.js`
   (and `definition-enrichment.js`, `evidence-sections.js`, `cli/src/core/services/change-verifier.js`).
2. `grep -rn "legacy-section-readers" cli/src cli/tests`: only the parity test may appear.
3. Run the parity test, also with another seed in `random(174)`.
4. Repeat the corpus comparison with `corpus-check.mjs`, on projects of your own if possible.
5. In a copy, delete both files and run `npm test`, `npm run lint` and `aief verify`. These must still
   pass: `markdown-sections`, `acceptance-criteria-blocking`, `change-verifier`, `definition-enrichment`,
   `evidence-sections` and the `cli-close` tests. The implementer tried this in a temporary copy; the result is
   in `stage-1-review.md`.
