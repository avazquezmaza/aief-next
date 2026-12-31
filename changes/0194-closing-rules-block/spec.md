# Specification

## Requirements

- One list of rules decides in `close`, `verify --change` and `status`.
- A refused close writes nothing in `change.md`.
- A person can accept a failure or a check that was not run; an assistant cannot.

## Acceptance Criteria

- [x] An untouched `spec.md`, an unchecked criterion, a failed report and a missing result each stop `aief close`.
- [x] Each problem is reported once and says how to resolve it.
- [x] The Change that `aief bootstrap` creates closes after its tasks.
- [x] No closed Change of the known projects gives a different result.
- [x] The skill says how to write each outcome.
