# Specification

## Goal

The interactive choice waits for an answer, and never chooses by itself.

## Requirements

- R1: In a terminal, with several assistants detected and nothing else deciding, the command waits for the
  user and uses the assistant typed, for that run only.
- R2: No answer, Ctrl+D or a name that was not offered stops with exit code 1 and no prompt. Ctrl+C
  interrupts the command.
- R3: A name, `AIEF_ASSISTANT` and a saved default still decide first, without asking.
- R4: Without a terminal, the command still stops at once and lists the ways to choose.
- R5: No file is written, and no instruction file changes.
- R6: No new dependency.

## Acceptance Criteria

- [x] The failure is reproduced by a test that fails without the correction (R1).
- [x] Tests in a real terminal: both files choosing Claude and Gemini, only one of them, invalid answers,
      cancelling, and a saved default (R1, R2, R3).
- [x] A test without a terminal, with closed and with piped input (R4).
- [x] Every test compares the project's files before and after (R5).
- [x] `package.json` is unchanged (R6).
