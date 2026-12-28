# Specification

## Goal

The shared reader stays as well protected as before, without the old code.

## Requirements

- R1: The two files are gone and nothing refers to them outside `changes/`.
- R2: A deliberate mistake that the comparison detected is still detected by another test.
- R3: Results do not change.

## Acceptance Criteria

- [x] No reference remains in code, tests or `docs/` (R1).
- [x] The same deliberate mistakes are tried with and without the comparison, and none is lost (R2).
- [x] The known Changes give the same results (R3).
