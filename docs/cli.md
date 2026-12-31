# CLI Reference

`aief --help` shows usage; `aief --version` prints the version. Every command also answers, via
`aief help <command>` (alias: `aief explain <command>`): purpose, when to use it, what it reads,
what it writes, an example, and the recommended next step — this reference does not repeat that,
it adds the flag-level detail the built-in help keeps compact.

Except `aief grow` (5.0), no command below is a new top-level command — every Core 3.0, AIEF 3.1 and pre-implementation
Definition addition landed as additive, opt-in flags/values on an existing command
(`status --change`/`--next`/`--graph`, `prompt --review`,
`doctor --verbose`, `new-change --depends-on`, `new-change --type definition`, `analyze --maturity`, `verify --strict`). Every command's
default (no-flag) output and exit code are unchanged; each row below cites the Change/ADR that
introduced its flag.

## Discovery

| Command | Reads | Writes | Purpose |
|---|---|---|---|
| `aief doctor` | PATH tools, project files, whether `GEMINI_API_KEY` is set in the environment | Nothing | Environment (required/optional tools) + project readiness, recommended Skills, `AGENTS.md` and each installed AIEF skill — flagging an unmodified older AIEF version (`aief update` refreshes it) — and, when `.claude/` exists, the guardrail deny rules and approval hook (Change 0162) or an edited one older than AIEF's (ADR-039). Doctor reports only whether `GEMINI_API_KEY` is present; it does not verify Graphify installation, authorize external processing or execute an analysis engine. Local static analysis remains available. It never displays the credential value or calls Gemini. Exits 1 only when a required tool (Node, npm, git) is missing; exits 0 otherwise. |
| `aief doctor --verbose` | Same | Nothing | Same. The option is still accepted, and adds nothing since 5.0 (ADR-048). |
| `aief status` | `changes/`, project files, every Change's `## Depends on` | Nothing | Adoption overview, recent Changes, all open Changes, and — only when at least one Change declares a dependency — a "Dependency Graph:" section (Change 0058; ADR-038 moved the source to `change.md`). |
| `aief status --graph` | Every Change's `## Depends on` | Nothing | The full Change dependency graph: every Change as a node, all edges, topological order (or an explicit cycle statement), all issues (Change 0058). |
| `aief status --change <id>` | The selected Change | Nothing | Deep inspection: status, declared dependencies, readiness blockers and the next command. Shows the latest `## Handoff` note and the open `## Review` findings, when there are any; those that block are under Blockers (Change 0186). For an open Change, also [what to read](#what-the-assistant-is-asked-to-read) (Change 0191). For a Definition Change (`## Type: Definition`), also a "Definition readiness:" block — a literal known/total section count plus every explicitly `(deferred)`/`(ambiguous)`/`(decision required)`/`(human)`-marked item, never inferred from prose and never a fabricated completeness score (Change 0081). Absent for every other Change type. |
| `aief status --change <id> --next` | The selected Change | Nothing | Compact Normalized Action: the one next command to run. |
| `aief status --next` | Every open Change, their `## Depends on`, the Graph | Nothing | Zero open Changes: error. Exactly one: same compact Normalized Action as `--change <id> --next`. **2+ open Changes** (Change 0059/ADR-029): deterministically recommends the next eligible Change (open, dependencies closed, no Graph issue or cycle), tie-broken by lowest id — or explains why none is eligible. |

## Bootstrap and adoption

`aief bootstrap` (AIEF 3.1, Change 0052) replaces the former `aief init`/`aief adopt` commands —
both now print a one-line redirect and exit 1.

| Command | Reads | Writes | Purpose |
|---|---|---|---|
| `aief bootstrap [--assistant id]` | `AGENTS.md`, `changes/`, project files | `AGENTS.md` if missing, `changes/`, `knowledge/`, starter standards, `knowledge/skills.md`, an `adopt-aief` Change, and the `aief-change` and `aief-review` skills for the configured assistant — or for Claude Code, Kiro and Codex when none is configured (ADR-039) | Bootstrap the current directory (the primary use case: an existing project). In a terminal, it ends by offering the approval guard, and installs it only after `y` (ADR-052). Never touches application code, never overwrites existing files. Idempotent — a second run creates nothing new and reports "already exists" for each artifact. Exits 0 regardless of whether anything new was created. |
| `aief skill install [claude\|kiro\|codex\|gemini]` | `knowledge/assistant.json`, the installed skill files | `aief-change/SKILL.md` and `aief-review/SKILL.md` in `.claude/`, `.kiro/` or `.agents/skills/` (Codex and Gemini share `.agents/`) | Install or refresh the `aief-change` and `aief-review` skills: the named assistant, else the configured one, else all three paths. Rewrites only a missing file or an unmodified older AIEF version; an edited copy is left as is (ADR-039, Change 0159). |
| `aief update` | `AGENTS.md`, installed AIEF skills, the approval guard | Those files, only when each is an unmodified older AIEF version | Refresh what AIEF shipped into the project after an upgrade. An edited file is left as is; a missing one is not created (`bootstrap` / `skill install` do that). Lists skill-capable assistants that have no skill yet (Change 0160), or that lack `aief-review` (Change 0186). |
| `aief guardrails install [--local] [--approval-hook] [--assistant claude\|gemini]` | `.claude/settings.json` (or `settings.local.json` with `--local`); `.gemini/settings.json` with `--assistant gemini` | That settings file; with `--approval-hook`, also `.claude/hooks/aief-approval-guard.mjs`; with `--assistant gemini`, `.gemini/hooks/aief-approval-guard.mjs` | Add Claude Code `permissions.deny` rules that stop its file tools reading the listed credential paths (`.env`, `~/.aws`, `~/.ssh`, `*.pem`, `*.tfstate`, …) — not other credential files, and not shell commands such as `cat .env` (Change 0173). Only adds missing rules; never removes or changes yours; an invalid settings file stops it before writing. `--approval-hook` installs and registers a PreToolUse hook that refuses an edit checking, abandoning or deleting a `(human)`/`(review)` item, or adding one already resolved (ADR-041, Changes 0162, 0172). `--assistant gemini` installs the same hook for Gemini CLI as a `BeforeTool` hook on `write_file`/`replace` — Gemini has no deny-rule equivalent, and runs project hooks only in a trusted folder; `codex`, `cursor` and `kiro` are refused until their hook format is verified (ADR-042, Change 0166). |
| `aief bootstrap <name>` | Only checks whether `<name>/` already exists | `<name>/README.md`, a minimal `<name>/AGENTS.md`, and empty `changes/`, `knowledge/`, `src/`, `tests/` directories | Create a brand-new project skeleton at `<name>/` — engineering governance structure only, no application code, no framework, no `package.json`. Fails (exit 1) if `<name>/` already exists; run it once per new project, then `cd <name>` and add your chosen stack yourself. `--interactive` has no effect here (see below). |
| `aief bootstrap --interactive` | Everything plain `aief bootstrap` reads, plus stdin (one guided question) | Everything plain `aief bootstrap` writes, plus whatever `aief analyze`/`aief new-change` writes if you choose one | AIEF 3.1, Change 0068. Current-directory bootstrap only. After the same detection/adoption steps as plain `bootstrap`, asks once — analyze this project, start a new Change, or skip — and runs the chosen command directly instead of printing the static "Next steps" list. Skipping (or giving no usable answer) falls back to that same static list. Without `--interactive`, `aief bootstrap`'s output is unchanged. |
| `aief analyze [name]` | Detected project signals, project-maturity classification (`classifyMaturity()`: real source under `src`/`lib`/`app`/... vs. README/PRD-style content at the root) | `changes/<id>-<name>/` — an Analysis Change (seeded with signals/Skills/standards) or a Definition Change, depending on detected maturity | Routes by project maturity (Change 0080): a repository with real application source gets the existing Analysis Change, unchanged; a repository with requirements/context but no source (e.g. a PRD-only repo) gets a Definition Change instead; an ambiguous/near-empty repository keeps today's Analysis Change default, with an explicit note (never a silent guess). See [Concepts — Change](concepts.md#change) and [Getting Started — Starting from a PRD](getting-started.md#starting-from-a-prd-no-code-yet). Exits 0; writes exactly one new Change directory. |
| `aief analyze --maturity <definition\|implemented\|ambiguous>` | Same as above; detection is skipped | Same as above, per the forced value | Explicit human override of maturity routing (Change 0080). An unrecognized value exits 1 and creates no Change. |

## Work

| Command | Reads | Writes | Purpose |
|---|---|---|---|
| `aief new-change <name> [--type type] [--no-branch] [--depends-on id[,id...]]` | `changes/` (for the next ID), the current git branch | `changes/<id>-<name>/`; on `main`/`dev`, a new branch `<type>/<id>-<slug>` first | Create a plain Change skeleton. On `main`/`dev` it switches to a dedicated branch before writing any file (Changes 0114/0117); on any other branch, including a worktree, it stays put. `analyze`, `propose` and `enrich` behave the same. `--no-branch` skips the switch. It never commits, pushes or deletes a branch. The next ID skips numbers already used in another worktree's `changes/` or by an AIEF branch (`<type>/<NNNN>-<slug>`, local or already fetched), read-only, without fetching (Change 0169). `--depends-on` writes a `## Depends on` section with the full basename of each named Change, and fails before writing anything if one does not exist (ADR-038). `--type` (`general` by default, or `fix`, `feature`, `documentation`, `analysis`, `definition`; case, accents and aliases such as `bugfix` ignored) sets `## Type` and the branch prefix; an unknown type, or `enrichment` (use `aief enrich`), fails before any branch or file is created (Change 0164). |
| `aief new-change <name> --type definition` | `changes/` (for the next ID) | `changes/<id>-<name>/` — a Definition Change scaffold | Create a pre-implementation Definition Change instead: Context, Business/Product Constraints, Known Requirements, Assumptions, Open Questions, Decisions Required, Options Considered, Recommendation, `Decision (human)`, Rationale, Consequences, NFRs, Security & Compliance, Data & Domain, Integrations, Deployment & Operations, Implementation Prerequisites, Follow-up Changes (Change 0079). `aief prompt` on it forbids implementing application code and self-approving `(human)` decisions, and explains the `(deferred)`/`(ambiguous)`/`(decision required)`/`(human)` line-marker convention (Change 0081) — see [Concepts — Change](concepts.md#change). |
| `aief new-change <name> --depth <light\|normal\|full>` | Same as above | `light`: only `change.md`. `normal`, the default: the four files. `full`: also `design.md`, with a `(human)` approval of the design and a `(review)` in `tasks.md` | Choose how much to document (ADR-046, see [Concepts — Change](concepts.md#change)). `light` and `full` do not apply to Analysis or Definition Changes. An unknown value exits 1 and creates nothing. |
| `aief grow [--change id]` | The selected Change | Only the missing files among `spec.md`, `tasks.md` and `evidence.md` | Turn a Light Change into one with four files, keeping its id, branch and history. Never changes an existing file, and can be repeated after an interruption. Names the sections to move; `aief close` blocks until the criteria are out of `change.md` and `## Why light` is removed. |
| `aief enrich <provider> <source-id> [--file path]` | The Requirement Source, read-only | A new Change (`Requires Human Review`) | Seed a Change from Jira/manual instead of an idea. See [Workflow — Requirement Sources](workflow.md#starting-from-a-requirement-source). |
| `aief propose "<idea>"` | `changes/` | A local Change + `proposal.md` | Turn an idea into a proposal. Never runs an external tool (ADR-038 removed OpenSpec delegation). |
| `aief propose --change <id>` | The existing Change | Only `proposal.md` inside it | Continue an existing Change (e.g. after `enrich` + Human Review) without forking a new one. |
| `aief prompt [assistant] [--change id]` | `AGENTS.md`, assistant file, `AIEF_ASSISTANT`, `knowledge/assistant.json`, `knowledge/`, the selected Change and its dependencies | Nothing | Generate a ready-to-paste prompt that names [only what to read](#what-the-assistant-is-asked-to-read), and why. `--profile <role>` has **no effect since 5.0** (ADR-050) and prints a notice on stderr: say the role in your request, or use `--review` for a review. With no explicit assistant argument, resolves one automatically — see [Assistants](#assistants) below (Change 0061/ADR-031). Points to the installed `aief-change` skill, or includes the Change procedure when the assistant has none (Gemini, Cursor, generic — ADR-039). |
| `aief prompt [assistant] --review [--change id]` | The selected Change's name, the installed `aief-review` skill | Nothing | The prompt for an independent review (Change 0189). Paste it into another assistant or a new session. Points to the installed `aief-review` skill, or includes its text for an assistant without it. |
| `aief prompt --skill <id>`, `--list-skills` | Nothing | Nothing | **Removed in 5.0** (ADR-049): names the replacement and exits 1. |
| `aief prompt --set-assistant <name>` | The assistant registry | `knowledge/assistant.json` (creates or overwrites) | Persist the project's default assistant. Unknown `<name>` exits 1 and writes nothing (Change 0061/ADR-031). |
| `aief prompt --show-assistant` | `AIEF_ASSISTANT`, `knowledge/assistant.json`, assistant files | Nothing | Report the configured preference, the resolved assistant, and its source. |
| `aief prompt --clear-assistant` | `knowledge/assistant.json` | Deletes `knowledge/assistant.json` if present | Remove the saved preference. Exit 0, no error, if nothing was saved. |

## Governance

| Command | Reads | Writes | Purpose |
|---|---|---|---|
| `aief verify` | `README.md`, `AGENTS.md`, `changes/`, `knowledge/` | Nothing | Structural Verification for the whole project. Lists open Changes and every problem; closed Changes without problems are counted in one line (Change 0183). |
| `aief verify --change <id>` | The selected Change and the Changes it depends on | Nothing | Structural Verification for one Change; says exactly which one. If the Change has a Dependency Graph issue, prints one non-blocking note (Change 0058). Names a leftover `manifest.json` as no longer read (ADR-038). For an open Change, prints `! this Change cannot close yet: …` for each closing rule it does not meet (ADR-044, see [Closing rules](#closing-rules)). None of these ever affect PASS/FAIL or the exit code. |
| `aief verify --strict [--change id]` | Same as plain `verify`/`verify --change` | Nothing | AIEF 3.1, Change 0083. Adds opt-in, deterministic objective-completeness checks on top of the same Structural Verification — an unresolved TODO/TBD, a Scope, Success Criteria, Requirements or Acceptance Criteria section with nothing in it but blank lines, bare bullets or empty checkboxes without text (the whole section is read, Change 0177), a Definition Change's `Decisions Required` with no `Decision (human)` outcome, an unresolved required `(human)` task, a `(human)`/`(review)` approval marked `[-]` (Change 0150), an unchecked or `[-]` `(human)`/`(review)` Acceptance Criterion in `spec.md` (Change 0155). A non-blocking `!` notice flags an Analysis/Definition Change with no `(human)` line, a closed Change that has such a `spec.md` approval still unchecked, and a `## Type` outside the closed list (Change 0161, see [Concepts — Change](concepts.md#change)). On an open Change, a `!` notice also names every `(human)`/`(review)` item that is resolved but was never committed unchecked, read from `git log` (Change 0172) — the check for assistants that run no approval-guard hook. Every check is a literal file condition, never a quality score. Without `--strict`, none of this runs — default `verify`'s output and exit code are unchanged. |
| `aief verify --json [--change id]` | Same as plain `verify`/`verify --change` | Nothing | Change 0138. Replaces every other line of output with exactly one JSON object on stdout — a versioned envelope (`schema: "aief.result/v1"`), for a script/CI consumer rather than a human. Whole-project: `{ schema, operation: "verify", change: null, result: "PASS"\|"FAIL", errors, warnings, duplicateChangeIds }`. `--change <id>`: `{ ..., change: "<id>", errors, warnings, graphIssues }`. AIEF 4.0 dropped the `manifestStatusDrift` field (ADR-038). A `--change` selector matching no Change returns `{ ..., result: "ERROR", errors: [...] }` on stdout with exit code 1 — the human-readable diagnostic still goes to stderr, never mixed into the JSON on stdout. `--strict` narration is not part of the envelope yet — no observed consumer need for it (ADR-008/013). |
| `aief close [--yes] [--change id]` | The selected Change | Every existing `Status` declaration in `change.md` rewritten to `Closed (<date>)` — an inline `Status: …` line, an `##`/`### Status` heading with a value, or one without (a value line is inserted after it); an appended `## Status` section only when the file declares none. Change 0171: the rewrite is `markClosedContent()`, verified with `isClosedContent()` before it is written, so a close never leaves the file unreadable — and it only happens with `--yes`, only when all readiness checks pass | Check (or, with `--yes`, mark) a Change Closed. An open or unconfirmed Blocker or Major under `## Review` blocks (Change 0186). A `(human)` or `(review)` line marked `[-]` blocks (Change 0150). A `(human)` or `(review)` Acceptance Criterion in `spec.md` blocks while unchecked or `[-]` (Change 0155); any other criterion blocks while unchecked (Change 0194). See [Closing rules](#closing-rules). When readiness passes, prints "Approvals relied on:" with every checked `(human)`/`(review)` line, or `none`; `spec.md` ones are marked `[spec.md]`. Prints `! depends on <id>, which is still open` for each open `## Depends on` Change, and closes anyway (ADR-038). |
| `aief close --evidence-from <path> [--yes] [--change id]` | A JUnit XML test report at `<path>` (already produced by your own test runner/CI — AIEF never executes anything) | The Change's `evidence.md` `## Verification` section, filled in with the report's counts under a `### Captured Test Report` sub-block; existing content in that section is never overwritten, only appended to (or, on a repeat capture, the earlier report is replaced in place). The file's line endings, LF or CRLF, are kept (Change 0177) | AIEF 3.1, Change 0071. Turns "manually copy test numbers into evidence.md" into one flag. A missing/unreadable path or a file with no `<testsuite>` element is a clear, exit-1 error — no write. A suite inside another one is counted once (Change 0180). Every other `evidence.md` section (Summary, Findings, Risks, ...) is left for a human/assistant to write. |

### Closing rules

`aief close` refuses a Change that does not meet these rules (ADR-044). `aief verify --change <id>` shows the same list and does not
fail, because work in progress is not finished yet. AIEF 4.4 only gave notices. A closed Change is never judged.

| Problem | How to resolve it |
|---|---|
| A section is empty or still the template | Write it |
| Unchecked Acceptance Criteria | Check each one that is met, or mark it `[-]` and say why |
| No verification | Show the command and its result, write `Manual: <what you saw>`, or import a report |
| `Failed: …`, or an imported report with failures | Fix it, or a person checks `- [x] (human) Accepted: <what>` |
| `Not run: …` | Run it, or a person accepts it in the same way |

A Light Change (only `change.md`, see [Concepts — Change](concepts.md#change)) has the
same rules (ADR-045). Its result is read from `## Verification` in
`change.md`, and `--evidence-from` writes there. It cannot accept a failure: fix it, or run `aief grow`.

For an open Light Change in a git repository, `! Light may not fit: …` says that the branch changes
dependencies, database migrations, CI configuration or more than ten files. It never blocks: one branch can
hold several Changes.

AIEF reads what `evidence.md` declares. It runs nothing and cannot confirm that a result is true.

`--evidence-from <path>` is deliberately not required to be project-local: CI systems commonly
write test reports outside the checked-out project (a runner's own temp directory, an artifact
mount), so `<path>` may point anywhere the invoking user or CI job can already read — you are
supplying a path you trust, the same way you would to any other CLI flag that takes one. Only the
report's numeric JUnit counts are ever extracted into `evidence.md`; no other file content crosses
that boundary.

`aief verify` and `aief close` can disagree on the same Change because they answer different
questions: `verify` is **Structural Verification** — do the required files exist and are they
non-empty, is the declared status interpretable — and can PASS on a Change that is still very much
in progress. `aief close`'s readiness check adds the close-specific questions (are all tasks
checked, and does the Change meet the [closing rules](#closing-rules)). A Change can legitimately show `verify: PASS` and
`close: blocked` at the same time — that is not a contradiction, it is `verify` confirming the
Change is structurally sound to keep working on, while `close` confirms it isn't finished yet.

## Other

| Command | Reads | Writes | Purpose |
|---|---|---|---|
| `aief use-profile` | Nothing | Nothing | **Removed in 5.0** (ADR-050): names the replacement and exits 1. |
| `aief release <version>` | `releases/` | `releases/v<version>.md` if it doesn't already exist | Scaffold release notes. |
| `aief help [command]` / `aief explain <command>` | Nothing | Nothing | Self-documenting help. |

## Change selection

Every command that acts on one Change follows the same rule: with **exactly one open Change**,
`--change` is optional and that Change is selected implicitly. With **more than one open Change**,
selection must be explicit — `prompt`/`verify`/`close`/`status --next` all list the open candidates
and refuse to guess. `--change <selector>` accepts a full ID, a full name, or a unique fragment;
an unknown or ambiguous selector is a loud, actionable error, never "last match wins."

## Assistants

`aief prompt [claude|gemini|codex|cursor|kiro]` (positional) or `aief prompt --assistant gemini`
select which native file is included — `CLAUDE.md`/`GEMINI.md`/`CODEX.md`/`CURSOR.md` for the
first four, `.kiro/skills/aief-change/SKILL.md` for Kiro (a workspace Skill, not a root
instructions file — Kiro has no equivalent of `CLAUDE.md`; it discovers `AGENTS.md` on its own).
The explicit flag wins if both are given. An unknown assistant name (e.g. `opencode`, `chatgpt`)
fails with the list of known ones — never a silent fallback. No assistant is required and none is
treated specially by the engine: `AGENTS.md` is the one instruction file every prompt tells the
assistant to read first, generated identically no matter which (if any) assistant name is passed.

### Resolving the assistant automatically (Change 0061/ADR-031)

With no explicit argument, `aief prompt` resolves an assistant deterministically, in this order —
stopping at the first layer that produces a signal:

1. **Explicit override** — `aief prompt <name>` / `--assistant <name>`, as above.
2. **`AIEF_ASSISTANT` environment variable** — developer-local configuration, not committed to the
   repository (`AIEF_ASSISTANT=gemini aief prompt`). Use this for a personal default that differs
   from the team's, or in a shell profile.
3. **`knowledge/assistant.json`** — the project's own, versioned preference, the repository's
   source of truth for this setting. Set it with `aief prompt --set-assistant <name>`, inspect it
   with `--show-assistant`, remove it with `--clear-assistant`.
4. **Passive detection** — every registered assistant's own file is checked the same way (for Codex,
   the `.codex/` directory: Codex does not read `CODEX.md`, so that file alone does not select it);
   if exactly one is present, it is used. No assistant is checked before another and none is a
   fallback for another (Claude included).
5. **Interactive choice** — only reached when 2+ native files are found and nothing above
   disambiguates them, and only on a TTY. The choice applies to that run only and is never saved;
   the output suggests `--set-assistant` to persist it. An answer that is not one of the names
   shown, or none, stops the command with exit code 1; it never picks one for you.
6. **Non-interactive ambiguity error** — the same 2+-candidates case off a TTY (CI, a script, a
   piped shell) exits non-zero with the candidates and the three ways to resolve it, instead of
   guessing.

Zero native files and no other signal is not an error — `aief prompt` produces the same generic,
`AGENTS.md`-only prompt it always has. An invalid `AIEF_ASSISTANT` value or an invalid
`knowledge/assistant.json` (malformed JSON, unknown assistant) is always a loud error — never
silently skipped in favor of the next layer.

**A project with both `CLAUDE.md` and `GEMINI.md`** is the common case of layers 5 and 6: with no name,
no `AIEF_ASSISTANT` and no saved default, `aief prompt` does not choose for you and changes no file.
`aief prompt --set-assistant claude` (or `gemini`) settles it for the project.

`aief bootstrap` creates one of these files in a single case: when Gemini CLI is the chosen assistant
(`--assistant gemini` or `knowledge/assistant.json`) and nothing loads `AGENTS.md` for it, it writes
a one-line `GEMINI.md` containing `@AGENTS.md`. It never changes an existing instruction file or any
Gemini setting. `CLAUDE.md`, `CODEX.md` and `CURSOR.md` are never created — they are
optional, hand-authored, per-assistant adaptations of format only (this repository's own four are
an example: each says "follow `AGENTS.md`," "do not duplicate it," and adds only tone/emphasis
guidance, never a contradictory engineering rule).

### Does the assistant load `AGENTS.md`?

`aief doctor` answers this for each assistant from the project's files, and gives the exact line to
add when one is missing. `!` marks an assistant the project shows signs of using; `○` one it does not.

| Assistant | `AGENTS.md` is loaded when |
|---|---|
| Claude Code | No `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` applies here or above (2.1.277 or later), or one of them imports it with `@AGENTS.md` |
| Gemini CLI | `GEMINI.md` imports it, or `context.fileName` in `.gemini/settings.json` includes it |
| Codex | The file exists and no `AGENTS.override.md` replaces it. According to its documentation; not tested by AIEF |
| Cursor | The file exists. According to its documentation; not tested by AIEF |
| Kiro | The file exists |

Mentioning `AGENTS.md` in a sentence, or writing the import inside code, does not load it. `doctor`
does not read your personal settings, and cannot tell whether Gemini CLI trusts the folder. **It
inspects files and configuration; it cannot prove that an assistant read or followed the policy.** To
check that, add a harmless, unique rule to `AGENTS.md` and ask for it in a new session.

Compatibility levels below describe the AIEF CLI prompt contract. Native context discovery and
behavioral validation are separate; see [Working a Change with an assistant](assistant-workflow.md).

| Assistant | Level | Mechanism | Instruction file | Limitations |
|---|---|---|---|---|
| Claude Code | Native target | `aief prompt claude` includes the assistant file when present | `CLAUDE.md` | Falls back to AGENTS.md-only if `CLAUDE.md` is absent |
| Gemini CLI | Native target | `aief prompt gemini` includes the assistant file when present | `GEMINI.md` | Same fallback |
| Codex CLI | Native target (prompt only) | `aief prompt codex` includes the assistant file when present | `CODEX.md` | Same fallback. Codex itself reads `AGENTS.md`, never `CODEX.md`. Configured according to vendor documentation; not tested with a real installation. No approval guard (ADR-042) |
| Cursor | Native target | `aief prompt cursor` includes the assistant file when present | `CURSOR.md` | Same fallback |
| Kiro | Native target | `aief prompt kiro` includes the Skill file when present (Change 0112) | `.kiro/skills/aief-change/SKILL.md` | Same fallback — never `CLAUDE.md` or another assistant's file; the Skill must be added to the project first, `aief bootstrap` does not create it |
| OpenCode | Generic prompt compatible | `opencode` is not a recognized positional value; use `aief prompt` (no assistant name) | `AGENTS.md` only | No dedicated `OPENCODE.md` adapter yet |
| Continue, GitHub Copilot Chat, other prompt-driven assistants | Generic prompt compatible, not validated natively | Same generic `aief prompt` output, pasted manually | `AGENTS.md` only | Not exercised against these tools in this repository's evidence |

### What the assistant is asked to read

`aief prompt` and `aief status --change <id>` choose by these rules (Change 0191, ADR-051). They name files, sections or lines; they do
not copy them.

| Item | Rule |
|---|---|
| Files of the Change | Always, with `design.md` if it exists. A Light Change has only `change.md` |
| A Change under `## Depends on` | Only the `Summary` of its evidence (`Verification` if it is Light). Only its objective while it is open |
| `knowledge/decisions.md` | Only the entries whose id is written in the Change, such as `ADR-012` or `DEC-3` |
| `base-standards.md`, and any standard that AIEF did not create | Always |
| `testing-standards.md` | For a Feature, Fix or General Change; in others, if it applies |
| `documentation-standards.md` | For a Documentation Change; in others, if it applies |
| Security, backend and frontend standards | Only if it applies, and the prompt says when |
| `knowledge/skills.md` | Only if it applies, and only for technologies found in a real dependency |
| `CLAUDE.md`, `GEMINI.md`... | Only if the assistant does not load it by itself |
| `README.md` | Only for an Analysis or a Definition Change |
| Latest `## Handoff` note and open `## Review` findings | Always, if there are any |

What is left out is under "Not included", so the assistant can open it. A dependency or a decision that does not exist is under "Check
with the user".

Naming an assistant `aief` doesn't recognize (`aief prompt <unknown>`) is a hard, loud error listing
the known names — never a silent fallback to the generic form. Simplified summary (Assistant / Mode
/ Command only): [README.md — Assistant compatibility](../README.md#assistant-compatibility).

## Guarantees

- `doctor`, `status`, and `verify` never write files. `prompt` never writes files either, with
  three explicitly named exceptions: `--set-assistant` (writes `knowledge/assistant.json`),
  `--clear-assistant` (deletes it), and `--show-assistant` (reads only, still writes nothing). A
  plain `aief prompt` — including its interactive assistant choice — never writes, in every case.
- `close` writes exactly one thing — a `## Status` section in `change.md` — and only with `--yes`
  after every readiness check passes.
- `init`/`adopt`/`analyze` never modify application code and never overwrite an existing file.
- No hidden state: every command re-derives what it needs from the files in `changes/` and
  `knowledge/` on every invocation.
- Every command ends with a `Next:` hint pointing to the recommended next step.

## Testing

```bash
npm test                          # from the repo root — delegates to cli/, node --test, no dependencies
cd examples/todo-app && npm test  # executable example project
node cli/bin/aief.js verify       # validate this repository's own AIEF structure
```
