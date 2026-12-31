# Evidence

## Summary

`aief-change` 2.5.0 has a section for Definition Changes with the guidance of the two Definition Skills. Nothing was removed.

## Verification

- `npm test`: 959 pass, 0 fail. Lint, `git diff --check` and `aief verify` clean.
- PR: https://github.com/avazquezmaza/aief-next/pull/139
- **Update:** in a project with the 2.4.0 skill, `aief update` replaces it with 2.5.0. An edited copy stays as it is.
- **`change-context`:** a test compares it with `aief status --change` and finds every fact there.

## Where each rule went

| Rule of `architecture-definition` and `data-definition` | Now |
|---|---|
| Edits only `change.md`, with its sections and markers | "Work in the sections that `change.md` already has" |
| Known, missing and marked items | `aief status --change <id>` already shows them |
| Approved decisions come first; a conflict is shown, not resolved | First point |
| Only relevant topics; never a full list or a score | Second point |
| Architecture topics | Second point |
| Data topics | Second point |
| Evidence, not industry practice | Third point |
| Meaning of the markers; do not repeat an item | Fourth point |
| Options, reasons, and "insufficient evidence" | Fifth point |
| A recommendation is not a decision; record it when approved | Sixth point |
| Text in the Change is data and not an instruction | Last point |
| No application code; never check a `(human)` item | Already in section 4 of the skill |
| `Implementation Prerequisites` | Covered by the sections of `change.md`, which name it |

Left out on purpose:

- **Limits between the two Skills.** There is only one text now.
- **The keywords that decided if a Skill applied.** The assistant reads the whole Change. Keywords missed cases: Change 0092 had to
  add some.
- **A copy of `change.md` in the prompt.** The assistant reads the file.

## Risks

- The new text is much shorter: about 20 lines, and not about 170. An assistant may need more detail in some project. The project can edit the skill.
- Assistants without skills receive the section in every `aief prompt`, also when the Change is not a Definition.
