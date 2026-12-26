# Evidence

## Summary

Six readers of `##` sections now use one shared reader. Every known Change gives the same result as
with 4.3.0. Defects found in the old readers were kept and are listed below for the owner's decision.

## Activities Performed

| Old reader | Where | Now |
|---|---|---|
| `splitSections` | `definition-enrichment.js` | `readSections` |
| `evidenceSectionIsPlaceholder` | `change.js` | `findSection` |
| `parseSpecApprovalLines` | `change.js` | `findSection` |
| `parseDependsOn` | `change.js` | `findSection` |
| `extractSection` | `change-verifier.js` | `firstLineAfterHeading`, over `readHeadings` |
| `sectionBodySpan` | `evidence-sections.js` | `readHeadings` |

They were moved one at a time; after each, the related tests and the corpus comparison were run.

Not moved, because they do not read a section: `## Status` and `## Type` (single values), the
evidence line count, the presence checks of Enrichment Changes, the insertion point in
`commands/shared.js`, and the heading strippers of the two Definition Skills.

## Verification

- Baseline, before any change: 818 tests pass; lint clean; 173 Changes of this repository and 394 of
  25 other local projects recorded with 15 results each. Only digests are stored, outside the repository.
- After each of the six moves, and at the end: **0 differences in 567 Changes**.
- Real output and exit code of `verify`, `verify --strict`, `verify --json` and `status`: 104 of 104
  runs identical between 4.3.0 and this Change.
- `section-readers-parity.test.js`: old and new agree on 6,000 generated documents, headings split in two
  lines included, and on every Change file here, with both line endings.
- `markdown-sections.test.js`: 15 tests for the shapes in R2 and R3, the reader's limits, and the known defects.
- The same test compares 20,000 more documents whose Acceptance Criteria mix every kind of line break:
  approvals and the empty-criteria check are equal to 4.3.0.
- `acceptance-criteria-blocking.test.js`: 43 tests. Open, abandoned and checked approvals through the real
  `verify`, `verify --strict` and `close --yes`, with the heading on one line and split, LF and CRLF, and
  with each unusual character before, after, on both sides of and inside the heading.
- Five deliberate mistakes in the readers: all detected. One (line endings) was missed at first; a
  unit test was added for it. Four more in the split-heading code: three detected; the fourth (Depends on)
  was not, and a test was added for it too.
- The other local projects were only read: no file or directory in them changed after the baseline.
- `npm test`: 930 pass, 0 fail, with Changes 0175 and 0176 included. Lint and `git diff --check` clean.

Repeat the comparison with `node corpus-check.mjs snapshot <cli/src> <out.json> <project>...`, once
per version, then `node corpus-check.mjs compare <before> <after>`.
- PR: https://github.com/avazquezmaza/aief-next/pull/127, shared by Changes 0174, 0175 and 0176.

## Findings

### Differences between the old and new readers

None in any known Change. Decisions by the owner on 2026-12-25; none of these shapes appears in the
2,323 files examined:

| Shape | 4.3.0 | Now | Classification |
|---|---|---|---|
| `##`, then the title on the next line | Accepted by three of the six readers | **Same as 4.3.0** | First version rejected it, which would have hidden `(human)` criteria. Not approved, so corrected: no difference remains |
| `##` and two or more spaces, no title, in a Definition Change | A section with a blank name | Text of the section above | Correction. **Approved** |
| A lone carriage return, or U+2028/U+2029, as line break | Some readers ended the line there | Only `\n` and `\r\n` end a line | Correction: the old readers disagreed with each other. **Approved provisionally**, except in Acceptance Criteria; see below |

In Acceptance Criteria and Depends on, `##` with or without spaces still ends the section, as in 4.3.0.
Reading it as text there would make criteria count that never did.

**Acceptance Criteria is an exception to the third difference**, by the owner's decision of 2026-12-25.
There, a line also ends at a lone carriage return, U+2028 or U+2029, as in 4.3.0. Without it, an open
`(human)` or `(review)` criterion next to such a character stopped blocking. Its result, and the check for
empty criteria in `--strict`, are now identical to 4.3.0 for any line break. Every other section keeps the
unified handling, so the third difference no longer reaches an approval.

4.3.0 never recognized an approval line that has one of these characters inside it, for example in a file
that uses only carriage returns. That is unchanged, here and in `tasks.md`.

### Defects kept as they were

| Id | Defect | Effect of correcting it |
|---|---|---|
| D-A | `verify --strict` judges a section by its first line. One that starts with a bare `-` is reported empty whatever follows; an empty one followed by another heading passes | 0 results change in the 567 Changes |
| D-B | `close --evidence-from` on an empty section takes the next section as part of it | 0 results change |
| D-C | `close --evidence-from` does not find a section in a file with `\r\n` line endings, and adds a second one | Not measurable: no known Change uses `\r\n` |

### Independent review

By Gemini (model "Gemini Neon", in Antigravity) on 2026-12-25, at the owner's request, on the uncommitted
working tree. It ran the checks itself and changed no file.

- **Verdict: approve**, including the removal of the old readers. No problem found in this Change.
- The eight copied functions are identical, character by character, to 4.3.0.
- Its own corpus comparison on this repository: 0 differences in 176 Changes. The parity test passed with two
  other seeds, and the deliberate mistakes in `stage-1-review.md` were detected.
- In a copy without the old readers, everything passed. Their removal still needs its own authorization.

## Risks

- The corpus is this owner's own projects; other projects may contain shapes not seen here.

## Recommendations

**Proposed deletion, not done** (ADR-014): remove `cli/src/core/domain/legacy-section-readers.js` and
`cli/tests/section-readers-parity.test.js`.

- Reviewer's material: `review-package.md`.
- Nothing in the product imports that file; the six consumers use the shared reader.
- What would be lost: the comparison against 4.3.0. The rules and known defects stay covered by
  `markdown-sections.test.js` and by the tests of each consumer.
- What would remain possible: the old code is in the Git history (`1ab8e52`).
- It needs an independent review by someone other than the implementer. This evidence is not that review.

## Artifacts Produced

- `cli/src/core/domain/markdown-sections.js`, `legacy-section-readers.js`
- `cli/tests/markdown-sections.test.js`, `section-readers-parity.test.js`,
  `acceptance-criteria-blocking.test.js`
- `corpus-check.mjs`, `review-package.md`, `deferred-defects.md`,
  `stage-1-review.md` in this directory
- `docs/architecture.md`, "Reading sections"

## Lessons Learned

- Two of the six readers were not reading sections as their names said. Copying the exact behavior
  first made those defects visible instead of silently changing them.

## Next Change

None created. `deferred-defects.md` describes D-A, D-B and D-C for a future one.
