# Specification

## Requirements

- No recommendation, notice, exit code or JSON field that a user has today may be lost, except the title `Hook recommendation:`.
- `doctor --verbose` stays valid.
- The removal can be reverted with one commit.

## Acceptance Criteria

- [x] No code, test or current document refers to the Hooks Runtime, except ADRs and notices that say it is retired.
- [x] With work left, `verify --change`, `verify` and `status --change` recommend `aief prompt`. When `close` would accept the Change,
      they recommend `aief close`.
- [x] `verify --json` and exit codes are the same as before in every known project.
- [x] The approval guard works as before.
