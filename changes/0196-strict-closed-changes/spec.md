# Specification

## Requirements

- A closed Change is never judged by rules that came later (ADR-044).
- Nothing that was reported stops being shown.

## Acceptance Criteria

- [x] A gap in a closed Change is a notice, and the command exits with 0.
- [x] The same gap in an open Change is an error, and the command exits with 1.
- [x] Known projects differ only in closed Changes that failed `--strict`.
