# Design

## Context

`prompt` mixed what to read, the rules and the text in one function. It always asked for the README, the assistant's file and every standard.
It never named `design.md`, the dependencies or the decisions.

## Options

1. A selector that returns data, and two commands that show it.
2. Shorten the text of `prompt`. It would not help an assistant that is already in a session and uses `status`.
3. Copy the needed text into the prompt. It would be longer, and the text would be a copy that gets old.

## Proposal

Option 1. The rules are in `docs/cli.md`, "What the assistant is asked to read".

Three choices differ from the plan:

- **The README is requested for Analysis and Definition Changes.** They study the project, so its general description is needed.
- **A standard that AIEF did not create is always requested.** AIEF cannot know when it applies.
- **The old prompt is not kept next to the new one.** AIEF 4.4 has it for comparison, and reverting one pull request brings it back.

## Risks and rollback

- Something needed is left out. "Not included" names it, and the assistant can open it. The pilots must confirm it.
- A tool that reads the text of `prompt` or `status` must adapt. `verify --json` is the stable output, and does not change.
- Rollback: revert the pull request.
