# Specification

## Requirements

- Each Skill has a replacement that works for every assistant, also without native skills.
- A removed option never fails as an unknown one: it says what to use.
- Commands without those options do not change.
- The removal can be reverted with one commit.

## Acceptance Criteria

- [x] `prompt --review` gives the review text, or names the installed skill, and writes nothing.
- [x] `prompt --skill <id>` and `--list-skills` name the replacement, print no prompt and exit 1.
- [x] `prompt`, `status`, `verify` and `verify --json` give the same output as before in known projects.
- [x] No code, test or current document refers to the Skills Runtime, except ADRs and the messages about its removal.
