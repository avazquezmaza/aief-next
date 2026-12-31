# Specification

## Requirements

- Every rule of `architecture-definition` and `data-definition` is in the skill, or there is a reason to leave it out.
- The Skills Runtime does not change.
- An installed `aief-change` that nobody edited can be updated with `aief update`.

## Acceptance Criteria

- [x] The table in `evidence.md` says where each rule of the two Skills went.
- [x] A test fails if the section loses one of the rules.
- [x] `aief status --change` shows the five facts that `change-context` shows.
- [x] The notices of `prompt --skill` name the section.
