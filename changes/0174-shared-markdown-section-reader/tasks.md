# Tasks

## Implementation

- [x] Identify the readers and their consumers.
- [x] Record the baseline.
- [x] Add the shared reader and its unit tests.
- [x] Move `definition-enrichment.js`; compare.
- [x] Move the evidence classification in `change.js`; compare.
- [x] Move the Acceptance Criteria approvals in `change.js`; compare.
- [x] Move `parseDependsOn`; compare.
- [x] Move `extractSection` in `change-verifier.js`; compare.
- [x] Move `evidence-sections.js`; compare.
- [x] Compare old and new readers on generated documents.
- [x] Restore the split heading of 4.3.0 and test the blocking of approvals (owner, 2026-12-25).
- [x] Read Acceptance Criteria as in 4.3.0 with unusual line breaks (owner, 2026-12-25).

## Documentation

- [x] Describe the reader in `docs/architecture.md`.
- [x] Write the removal proposal for the old readers in evidence.md, and the review package.
- [x] Describe D-A, D-B and D-C for a future Change.

## Verification

- [x] Suite, lint, `aief verify`, `git diff --check`, final corpus comparison.

## Evidence

- [x] Update evidence.md

## Approvals

- [x] (human) Decide whether to correct each defect listed in evidence.md, or keep it.
      Owner's choice (2026-12-25, in chat): D-A, D-B and D-C stay as they are here; a future Change corrects them.
- [x] (human) Decide how Acceptance Criteria treats unusual line breaks.
      Owner's choice (2026-12-25, in chat): block as in 4.3.0, as an exception for this section. Implemented.
- [x] (review) Independent review of the removal of the old readers, by someone other than the implementer (ADR-014).
