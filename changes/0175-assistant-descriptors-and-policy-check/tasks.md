# Tasks

## Implementation

- [x] List every place that repeats assistant information.
- [x] Add the registry and derive the existing constants.
- [x] Change Codex detection.
- [x] Add the policy-loading check and the `doctor` report.
- [x] Create `GEMINI.md` in `bootstrap` when it applies.
- [x] Update the `aief-change` skill (2.1.0) and record the previous version.
- [x] Correct the problems found by the independent review.

## Documentation

- [x] Update `docs/cli.md`, `configuration.md`, `getting-started.md`, `assistant-workflow.md` and `architecture.md`.

- [x] Record ADR-043 for Codex detection.
- [x] Test and document `aief prompt` with both `CLAUDE.md` and `GEMINI.md`.
- [x] Write the manual validation procedure.

## Verification

- [x] Suite, lint, `aief verify`, `git diff --check`.

## Evidence

- [x] Update evidence.md

## Approvals

- [x] (human) Accept the behavior changes listed in evidence.md, including the exception to ADR-031's detection rule for Codex.
      Owner's choice (2026-12-25, in chat): ADR-043 accepted.
- [x] (human) Run `manual-validation.md` with real Claude Code and Gemini CLI sessions and record the result.
      Owner's choice (2026-12-25, in chat): accepted with Gemini CLI partly checked. Its answer to `ping`, and the
      `control` directory, are a follow-up.
- [x] (review) Independent review by someone other than the implementer.
