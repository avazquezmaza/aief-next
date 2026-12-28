# Specification

## Goal

Nobody learns about a retirement from an error in 5.0.

## Requirements

- R1: Each retired option prints one notice that names its replacement.
- R2: The notice goes to stderr. Standard output and exit codes stay the same.
- R3: Every registered Skill has its own replacement text.
- R4: The CLI and its guides do not recommend a retired option.

## Acceptance Criteria

- [x] Tests for the notice of each option and of every registered Skill (R1, R3).
- [x] Tests that compare the output with and without the option (R2).
- [x] A test for the hints and help; guides reviewed by search (R4).
