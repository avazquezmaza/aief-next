# Evidence

## Summary

`aief prompt` and `aief status --change` name only what a Change needs, why, and what they leave out. In 137 real Changes, the median of the
prompt and the files it asks for goes from 40.0 KB with AIEF 4.4 to 21.9 KB. Pending: the owner's approval of ADR-051.

## Verification

- `npm test`: 842 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- **Size,** `aief prompt claude`, 137 Changes of known projects, median in bytes:

  | Assistant's skill | Changes | Prompt, 4.4 | Prompt, new | Prompt and files, 4.4 | Prompt and files, new |
  |---|---|---|---|---|---|
  | Installed | 68 | 3,468 | 1,984 | 41,737 | 12,392 |
  | Not installed | 69 | 6,454 | 9,940 | 37,043 | 26,840 |
  | All | 137 | 5,159 | 9,617 | 39,996 | 21,894 |

  `AGENTS.md` is in neither. Without the skill the prompt is longer, because it includes the procedure, which has grown since 4.4. In 7 Changes the total is larger than before.
- **Everything named exists:** 48 line ranges of decisions start at a heading, 43 sections of dependencies are there, and no file is missing.
- **Nothing else changed:** 117 runs of `verify --change` and 108 of `verify`, `verify --strict`, `verify --json` and `status` give the same output as
  before. `status --change` only changes for open Changes.
- 16 deliberate mistakes in the selector, all caught. The copy without mistakes passes.
- PR: https://github.com/avazquezmaza/aief-next/pull/143

## Findings

- The first version asked for a missing file in an incomplete Change, and left the README out of Analysis Changes. The measurement showed the first one.
  Both are corrected and have a test.
- Known projects name decisions as `ADR-n`, `DEC-n` and `D-n`. A `D-n` that is not in the log gives no warning, because many Changes number their own
  options that way.

## Tests changed

- Tests that looked for the text of the old prompt now look for the new one: standards, technologies and the assistant's file.
- Three tests about how weak and empty technology recommendations were written in the prompt are replaced: the prompt no longer copies them.
- `context-selector.test.js` is new, with a test for each rule.

## Risks

- **Not checked:** if an assistant misses something while it does real work. It is planned for the pilots, before 5.0.
- The skill 2.6.0 replaces an unmodified copy with `aief update`. An edited copy keeps its text.
