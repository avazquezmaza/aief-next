# Defects D-A, D-B and D-C

Input for a future Change. All three exist in 4.3.0 and are unchanged here, by the owner's decision
(2026-12-25). Each was reproduced with 4.3.0 and with this version, with the same result.

## D-A: `verify --strict` judges a section by its first line

- **Where:** `firstLineAfterHeading`, `cli/src/core/services/change-verifier.js`.
- **Reproduce, false alarm:** in `spec.md`, start Requirements with a bare `-` and put `- R1: real` below.
  `aief verify --strict` says "Requirements is empty".
- **Reproduce, missed gap:** leave Requirements empty, directly followed by `## Acceptance Criteria`.
  `--strict` reports nothing, because it reads the next heading as content.
- **Proposed tests:** both cases, for each of the five sections checked; a section holding only
  placeholders; a `###` sub-heading as first line; CRLF.

## D-B: `close --evidence-from` takes the next section when the section is empty

- **Where:** `sectionBodySpan`, `cli/src/core/domain/evidence-sections.js`.
- **Reproduce:** in `evidence.md`, leave `## Verification` empty, followed by `## Risks` and its text. Run
  `aief close --evidence-from report.xml`. The report is written at the end of Risks, not in Verification.
- **Proposed tests:** empty section followed by another, and as the last one; the text of the next section
  stays identical; running it twice leaves one report.

## D-C: `close --evidence-from` duplicates the section with Windows line endings

- **Where:** the same function: it only matches `## <title>` followed by `\n\n`.
- **Reproduce:** save `evidence.md` with `\r\n` and run the same command. A second `## Verification` is
  added at the end, and the file is left with mixed line endings.
- **Proposed tests:** CRLF with a filled, an empty and a placeholder section; one section and one kind of
  line ending afterwards; running it twice.

## Expected effect

Correcting D-A or D-B changes no result in the 567 known Changes. D-C cannot be measured there: none uses
`\r\n`. D-A can make `--strict` fail where it passed, so it needs the owner's approval.
