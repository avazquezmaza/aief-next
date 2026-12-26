# Specification

## Goal

`--strict` judges whole sections, and a captured report lands in `## Verification` whatever that section holds.

## Requirements

- R1: A section is empty when it holds only blank lines, bare bullets, or headings without a title. In
  Acceptance Criteria, empty checkboxes without text do not count either.
- R2: A section ends at the next heading of its own level or higher. A sub-heading with a title is content.
- R3: A missing section is still not reported. If a title is repeated, one section with content is enough.
- R4: `close --evidence-from` writes inside `## Verification` when it is empty, holds `Pending.`, or has text,
  with or without a blank line below the heading.
- R5: Other sections keep every byte, and what is written uses the line ending of the file.
- R6: Running it again replaces the earlier report.
- R7: Where 4.3.0 was right, the result does not change.

## Consequence

`--strict` can now fail where it passed: on a section left empty right before another heading. That is the
gap it was meant to report.

## Acceptance Criteria

- [x] Tests for the five sections, with LF and CRLF, that fail without the correction (R1, R2, R3).
- [x] Tests for the empty, placeholder and filled section, followed by another one or last, with LF and CRLF,
      run twice, that fail without the correction (R4, R5, R6).
- [x] The earlier tests of `replaceOrAppendEvidenceSection` pass unchanged (R7).
- [x] The known Changes give the same results as before, except where 4.3.0 had the defect (R7).
