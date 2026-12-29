# Specification

## Goal

The output of `aief verify` is about what needs attention.

## Requirements

- R1: A closed Change that is complete adds to a count: `✓ 181 closed Changes`.
- R2: Every error and warning of a closed Change is still printed with its name.
- R3: Without closed Changes, no count is printed.
- R4: `verify --change <id>` still names the Change, closed or not.

## Acceptance Criteria

- [x] Each requirement has a test.
- [x] In every known project, the new output is the old one with those lines replaced by a correct count.
- [x] `docs/cli.md` describes it.
