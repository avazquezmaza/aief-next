# Specification

## Goal

A person sees what is missing before closing, and 4.4 closes exactly what 4.3 closed.

## Requirements

- R1: `close` and `verify --change` show the same notices for an open Change, and none for a closed one.
- R2: Notices name: sections empty or untouched; unchecked criteria without a label; no Acceptance Criteria
  section; no recorded verification; a declared failure; a check declared as not run.
- R3: Only markers and imported counts declare an outcome. Prose and fenced output do not.
- R4: A checked `(human) Accepted: …` item clears failures and checks not run. Nothing else does.
- R5: Exit codes, PASS/FAIL and what blocks do not change.
- R6: Suites inside another suite are counted once, and a failure inside is never hidden.
- R7: No message says that tests passed: AIEF only knows what the file declares.

## Acceptance Criteria

- [x] Tests for each rule, met and not met, and for both commands giving the same list (R1, R2, R3).
- [x] Tests that only a checked human acceptance clears a failure (R4).
- [x] Tests that an untouched `spec.md` and a failing report still close (R5).
- [x] Tests for nested suites, with and without totals (R6).
- [x] The known Changes are measured, and wrong notices are reviewed (R2, R3).
