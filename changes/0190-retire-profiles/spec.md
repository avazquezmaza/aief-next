# Specification

## Requirements

- A script that uses `--profile` keeps working during 5.x.
- `use-profile` never fails as an unknown command.
- Nothing else changes in the output of `prompt`, `status` and `verify`.
- AIEF never changes or deletes a `profiles/` folder of a project.

## Acceptance Criteria

- [x] `prompt --profile <role>` gives the same prompt as without it, exits 0 and prints one notice on stderr.
- [x] `use-profile` and `help use-profile` say what to do instead and exit 1.
- [x] In known projects, `prompt` only loses the role line and `status` only loses the "Profiles" line.
- [x] `bootstrap` creates no `profiles/` and leaves an existing one as it was.
- [x] No code, test or current document refers to Profiles, except ADRs, the messages about the removal and the SpecBoot templates.
