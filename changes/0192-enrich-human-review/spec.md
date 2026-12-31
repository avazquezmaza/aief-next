# Specification

## Requirements

- An assistant that follows AIEF cannot take the human review of a requirement as done.
- A provider that is not available gives a clear message with an alternative.
- Enrichment Changes that already exist are read as before.

## Acceptance Criteria

- [x] A new Enrichment Change has four `(human)` tasks, and `aief close` refuses it while one is not checked, also if it is marked `[-]`.
- [x] The human approvals are only in `tasks.md`, so a person does not check the same thing twice.
- [x] Four simultaneous runs with different sources create four Changes. With the same source, they create one, and it is complete.
- [x] A removed provider says which ones exist, suggests `manual`, writes nothing and exits 1.
- [x] The approval guard refuses an assistant's edit that checks one of these tasks.
