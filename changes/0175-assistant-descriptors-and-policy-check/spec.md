# Specification

## Goal

A user knows, before starting work, whether their assistant is configured to receive the project policy.

## Requirements

- R1: One registry lists the assistants. Values and order of the constants used today do not change.
- R2: `CODEX.md` no longer selects Codex; `.codex/` does. `aief prompt codex` still includes
  `CODEX.md` when it exists.
- R3: `doctor` follows each vendor's documented loading rules, says what is missing and gives the line
  to add. Unknown stays unknown.
- R4: `doctor` states that it cannot prove an assistant read or followed the policy. It writes nothing,
  and its exit code does not depend on this report.
- R5: `bootstrap` creates `GEMINI.md` only when Gemini CLI is chosen, the file is missing and no
  setting already decides which files load. It never changes an existing file.
- R6: The skill's previous version is recognized, so unedited copies are refreshed and edited ones kept.
- R7: Codex is described as configured from documentation and not tested.

## Acceptance Criteria

- [x] R1: parity tests cover every descriptor field and the previous values.
- [x] R2: detection tests, including `CODEX.md` alone.
- [x] R3, R4: one test per loading case, plus the output and exit code of `doctor`.
- [x] R5: creation tests, and tests that existing files stay byte-identical.
- [x] R6: refresh test with a 2.0.0 copy.
- [x] R7: stated in `doctor` and in the documentation, with the tests still required.
