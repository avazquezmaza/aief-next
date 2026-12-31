# Specification

## Requirements

- Nothing is installed without an explicit yes.
- Without a terminal, or in CI, `aief bootstrap` behaves as before.
- An edited guard is never changed.

## Acceptance Criteria

- [x] `y` or `yes` installs and registers the guard, and changes nothing else in the settings.
- [x] Enter, `n`, Ctrl+D, Ctrl+C or any other answer installs nothing, and the project is complete.
- [x] No question without a terminal, in CI, with the output in a file, for an assistant without a guard, or when the project has one.
- [x] The installed guard refuses an edit that checks a `(human)` box, for Claude Code and Gemini CLI.
- [x] `aief doctor` does not show an older guard as correct, and `aief update` refreshes it.
