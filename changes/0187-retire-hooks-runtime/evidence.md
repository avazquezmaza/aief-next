# Evidence

## Summary

The Hooks Runtime is removed, and `Next:` in `verify` now gives the right command. `cli/src` goes from 7,037 to 6,481 lines.
Pending: the independent review and the owner's approval.

## Verification

- `npm test`: 957 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- **Compared with the previous version** in known projects, 117 runs of `verify --change` and the same with `--json`: JSON and
  exit codes are identical. The text differs only in the Hook lines and in `Next:`.
- **No recommendation lost:** in 116 of the 117, `Next:` now starts with what the Hook said, or the Hook said nothing. In the other one
  `verify` fails, and `Next:` says to fix the problems first, as before.
- 108 runs of `verify`, `verify --strict`, `verify --json` and `status`: 99 identical. The other 9 are `verify` for the whole project.
- PR: https://github.com/avazquezmaza/aief-next/pull/138
- 5 deliberate mistakes in the new code, all caught.

## Findings

- **The plan was wrong about the replacement.** It said that `Next:` already did what the Hook does. In 63 of the 117 runs they
  did not agree, and the Hook was right.
- One existing test expected `verify` to say that a new adoption Change "looks ready", while `close` refuses it for two
  open `(human)` tasks. Its expected text was corrected, and the test now also checks that `close` refuses.

## Tests removed

67 tests of the runtime itself, two of its lint rule, and three about its lines in `prompt` and `verify`. One test was added for
`Next:`. The test that `verify --change` writes nothing stays.

## Risks

- A script that reads `Hook recommendation:` stops finding it.
- Rollback: revert the pull request.
