# Working a Change with an assistant

The procedure for working a Change — select, read, plan, build, verify, document, close — is the
`aief-change` skill. Its single source is
[`cli/templates/skills/aief-change/SKILL.md`](../cli/templates/skills/aief-change/SKILL.md)
(ADR-039). `AGENTS.md` is the policy; the skill is the procedure.

## How each assistant gets it

| Assistant | Policy | Procedure |
| --- | --- | --- |
| Claude Code | `AGENTS.md` | `.claude/skills/aief-change/SKILL.md` |
| Kiro | `AGENTS.md` | `.kiro/skills/aief-change/SKILL.md` |
| Codex | `AGENTS.md` | `.agents/skills/aief-change/SKILL.md` |
| Gemini CLI | `AGENTS.md` | `.agents/skills/aief-change/SKILL.md` (same file as Codex; discovered only in a trusted folder) |
| Cursor, others | `AGENTS.md` | Included in `aief prompt`'s output |

Not every assistant loads `AGENTS.md` by itself, so the skill starts by asking for it to be read when it
is not already in context. `aief doctor` reports which assistants are configured to load it
([rules](cli.md#does-the-assistant-load-agentsmd)).

`aief bootstrap` installs the skill for the configured assistant (`--assistant <id>` or
`knowledge/assistant.json`), or for all of them when none is configured. `aief skill install
[assistant]` installs or refreshes it later. An installed copy someone edited is never overwritten;
`aief doctor` reports it when it falls behind AIEF's version. After upgrading AIEF, `aief update`
refreshes `AGENTS.md`, installed skills and the approval guard when nobody edited them.

## Passing work to another assistant

The Change is the only channel between assistants. One that stops before finishing leaves a note under
`## Handoff` in `evidence.md` (`change.md` in a Light Change): state, decisions, what failed, and the next
step. The next one starts from the Change id and runs `aief status --change <id>`, which shows the latest
note. The note can be out of date, so it checks it against git. Work done in one session needs no note.

## Independent review

`aief-review` is a second skill, installed in the same folders. Open another assistant, or a new session, and
ask it to review the Change by its id. The session that wrote the code is not independent.

The reviewer changes no code. It writes findings under `## Review`:

| ID | Severity | Finding | Status | Checked by |
|---|---|---|---|---|
| R1 | Major | Empty input is accepted (`parser.js:40`) | Fixed: check and test added | Gemini CLI, 2026-01-15 |

- `Severity` is Blocker, Major, Minor or Question. `Status` is Open, Fixed, `Rejected: <reason>` or `Deferred: <Change>`.
- The author sets the status. Someone else fills in `Checked by`.
- An open or unconfirmed Blocker or Major blocks `aief close`. The others do not.
- If they do not agree, you decide.

Only this table is read, so findings written as a list do not block. AIEF cannot know who really wrote
a name: a review does not replace yours, nor the tests.

For an assistant without skills, `aief prompt --review --change <id>` gives the same text, ready to paste.

## Validating an assistant

Discovery varies between tools; a successful prompt-generation test does not prove an assistant
loaded native context or obeyed it. For behavioral validation, use the same synthetic scenario for
each tool, record versions and observable decisions, and inspect the fixture for unintended writes.
Keep model defaults and report service/authentication failures separately from behavioral failures.

`doctor` reports configuration only. Whether an assistant read the policy, and whether it followed it,
are two further questions that need a real session: the
[manual procedure](../changes/0175-assistant-descriptors-and-policy-check/manual-validation.md) checks
both for Claude Code and Gemini CLI.

**Codex is not validated yet.** AIEF configures it from its documentation only. Before calling it
supported, in a disposable project, Codex must: state a rule found only in `AGENTS.md`; find and
follow `aief-change` for a Change given by id; continue work another assistant left; review without
changing code; and work in a Git worktree on the right branch and Change. Building an approval guard
also needs its real hook event for a file edit, and what it does when asked to check a `(human)` item.

Official references: [Claude Code skills](https://code.claude.com/docs/en/skills),
[Codex skills](https://developers.openai.com/codex/skills),
[Claude imports](https://code.claude.com/docs/en/memory#agentsmd),
[Gemini imports](https://geminicli.com/docs/cli/gemini-md/#modularize-context-with-imports).
