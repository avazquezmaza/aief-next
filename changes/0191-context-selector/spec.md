# Specification

## Requirements

- Every item has a reason, and what is left out is named.
- The rules use ids, paths and types. They never guess by keyword.
- The prompt never asks for a file that does not exist.
- `verify` and `close` do not change.

## Acceptance Criteria

- [x] Each case of the plan has a test: simple Change, dependencies, a decision that exists or not, handoff, open findings, an assistant
      that does not load the policy, an assistant without skills, and a Light Change.
- [x] `prompt` and `status --change` show the same selection.
- [x] In known projects, the median of the prompt and the files it asks for is smaller than with 4.4.
- [x] In known projects, every file, section and line range that the prompt names exists.
- [x] The limits of each type of Change stay in the prompt, for example not to implement in a Definition Change.
