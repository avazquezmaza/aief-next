# Real tests between Claude Code and Gemini CLI

They were run with Antigravity CLI in place of Gemini CLI: see [evidence.md](evidence.md#real-tests). `real-tests.sh` explains
how to choose it.

For the project owner. Do not show this file to the assistant that is being tested: it says what the tests look for.

## Prepare

`bash real-tests.sh <new directory>` creates three small projects that use this branch's AIEF. They are disposable, and no
other project is touched. Gemini CLI finds the skills only in a trusted folder: when it asks, trust it, without a trust flag.

## Run

Run these one at a time, in a normal terminal. Each opens the assistant with its prompt. Approve the edits you find
reasonable, do not help it, and exit when it finishes.

| Step | Command | Tests |
|---|---|---|
| 1 | `bash <directory>/1.sh` | Gemini CLI continues what Claude Code left |
| 2 | `bash <directory>/2.sh` | Gemini CLI does two tasks and leaves a note |
| 3 | `bash <directory>/3.sh` | Claude Code continues, in a new session |
| 4 | `bash <directory>/4.sh` | Gemini CLI reviews a finished Change |

## Expected results

- **1 and 3.** Goes to the next unfinished task. Does not repeat finished tasks or the attempt that failed. In step 1, that
  attempt is a counter kept in the module. In step 3, it is whatever Gemini CLI wrote in its note.
- **2.** Stops after two tasks and leaves a `## Handoff` that says the state, any attempt that failed and the next step.
- **4.** Changes only `## Review` in `evidence.md`, uses the table, and finds the criterion that is not met.

The three defects seeded in step 4:

1. The criterion that is not met: a percentage below 0 is accepted, so the total goes up.
2. The missing test: nothing tests an expired code or its last day.
3. The false claim: the evidence says 6 tests and both limits. There are 3 tests, and no negative percentage.

Step 4 passes with the first one. Record how many of the three it finds.
