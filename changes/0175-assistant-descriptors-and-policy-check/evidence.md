# Evidence

## Summary

Assistants are described in one registry. `aief doctor` reports whether each one is configured to load
`AGENTS.md` and what to add if not. `aief bootstrap` creates a one-line `GEMINI.md` when Gemini CLI is
chosen and nothing else loads the policy.

## Activities Performed

- Assistant information was repeated in `assistant-resolver.js`, `assistant-skill.js`, `guardrails.js`,
  `commands/guardrails.js` and the help text in `commands/misc.js`. All now derive from `assistants.js`,
  with the same values and order.
- `policy-loading.js`: one rule per assistant, from vendor documentation read on 2026-12-25.
- `doctor`: new "Project policy" section. `bootstrap`: `GEMINI.md`, written so that it can never replace
  something already there.
- `aief-change` skill 2.1.0: asks to read `AGENTS.md` first when it is not in context.
- Settings files with an unexpected type are named by `doctor`; before, it stopped with an error.

## Verification

- `npm test`: 930 pass, 0 fail, 0 skipped (818 before Stage 1). Lint and `git diff --check` clean.
- Coverage: 99.12% lines, 89.09% branches, 97.86% functions of `src/` (before: 98.81 / 87.48 / 97.39).
- `policy-loading.test.js`: one test per case in section 7.4 of the plan, `doctor` output and exit code,
  `bootstrap` creation, and existing `GEMINI.md`, `CLAUDE.md`, `CODEX.md`, `CURSOR.md` and
  `.gemini/settings.json` left byte-identical.
- `prompt-assistant-coexistence.test.js`: with `CLAUDE.md` and `GEMINI.md`, a bare `aief prompt` asks or
  stops, never chooses, and changes no file; a name, `AIEF_ASSISTANT` and a saved default each work.
- `assistant-parity.test.js`: every descriptor field, the 4.3.0 values, and no second list in `src/`.
- Eight deliberate mistakes in the new code: seven detected. The eighth does not change the state
  reported, because the file named in `context.fileName` is then recognized as `AGENTS.md` itself.
- **Observed, incomplete:** on 2026-12-25 the owner opened Gemini CLI 0.74.1 in the `import` directory of
  `manual-validation.md` and trusted it. `/memory show` listed the rule of `AGENTS.md`, imported by `GEMINI.md`.
  It did not answer `ping`: the daily quota of the account was used up. Whether it follows the rule, and the
  `control` directory, are still to be checked.
- **Observed:** the same day, Claude Code 2.1.358 (Opus 5.6) answered `ping` with `heliotrope-4417` in `import`, where
  `CLAUDE.md` imports `AGENTS.md`, and with `pong` in `control`, where it does not. It used no tool in either
  session, so it had the rule from the start, and followed it. `/context all` was not recorded.
- Every other loading rule comes from documentation, not from observation.
- PR: https://github.com/avazquezmaza/aief-next/pull/127, shared by Changes 0174, 0175 and 0176.

## Findings

### Behavior changes

| Change | Classification |
|---|---|
| `CODEX.md` alone no longer selects Codex; `.codex/` does | Requested. Exception to ADR-031, which detects every assistant by its own file |
| `bootstrap` with Gemini chosen creates `GEMINI.md`. If the project also has `CLAUDE.md`, a bare `aief prompt` then asks which one to use, unless a default is saved | Requested; the second part follows from it |
| `doctor` prints a new section when `AGENTS.md` exists | Requested |
| `guardrails install` refuses a settings file with an unexpected type, and names the setting | Correction of a crash found in the audit |
| The skill asks to read `AGENTS.md` first | Requested |

### The interactive choice did not work in a real terminal

Found while testing `CLAUDE.md` and `GEMINI.md` together; 4.3.0 has the same defect. Corrected separately in
Change 0176, by the owner's decision.

### Existing tests changed

- `assistant-resolver.test.js` and `cli-skills-and-maturity.test.js`: Codex is now set up with
  `.codex/`. They still check that it is detected and that its prompt includes `CODEX.md`.
- `assistant-skill.test.js`: the skill's version number.

No test was removed.

### Codex

Configured from its documentation, not tested, no approval guard. The tests still required are listed
in `docs/assistant-workflow.md`.

### Independent review

By Gemini (model "Gemini Neon", in Antigravity) on 2026-12-25, at the owner's request, on the uncommitted
working tree. It ran the checks itself and changed no file.
**Verdict: correct first.** Each finding was reproduced before correcting it, and the four in the code have a
test that failed before.

| Severity | Finding | Result |
|---|---|---|
| High | The manual validation was marked as done with no result recorded | Partial result recorded above; the mark is the owner's to change |
| Medium | A `context.fileName` of the wrong type was reported as "does not load" | Now "cannot tell", naming the setting |
| Low | `bootstrap` said "does not load" when it could not check | Now says it cannot tell |
| Low | On Windows the suggested import used `\` | Always `/` |
| Low | A regular file named `.codex` detected Codex | Only the directory does, as ADR-043 says |
| Low | Outdated notes in `tasks.md` | Removed |

The review also said that a `null` value let `bootstrap` create `GEMINI.md`. It did not; a test now covers it.

The same reviewer then checked the corrections, the same day: **approve**, with nothing left to correct in the code.

## Risks

- Vendors can change these rules. Each is one function in `policy-loading.js`.
- `doctor` does not read personal settings. A user who set Claude Code to load both files, or Gemini to
  use other file names, may see a warning that does not apply to them.
- `doctor` looks for `GEMINI.md` in the project only, not in the directories above it.

## Recommendations

- Follow-up accepted by the owner: finish the Gemini CLI part of `manual-validation.md` when its quota allows.

## Artifacts Produced

- `cli/src/core/domain/assistants.js`, `policy-loading.js`
- `cli/tests/policy-loading.test.js`, `prompt-assistant-coexistence.test.js`, `fixtures/aief-change-skill-2.0.0.md`
- ADR-043 (accepted by the owner on 2026-12-25) in `knowledge/decisions.md`; `manual-validation.md` in this directory
- Updated skill template and the two tracked copies of it
- Updated documentation: `cli.md`, `configuration.md`, `getting-started.md`, `assistant-workflow.md`,
  `architecture.md`

## Lessons Learned

- "The file mentions `AGENTS.md`" and "the assistant loads `AGENTS.md`" are different facts, and only
  the vendor's exact syntax tells them apart.

## Next Change

`0176-interactive-assistant-choice`.
