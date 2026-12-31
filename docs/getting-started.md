# Getting Started

A ~15-minute path from zero to your first verified Change.

## Install

Requires Node.js >= 22. No runtime dependencies.

```bash
git clone https://github.com/avazquezmaza/aief-next.git
cd aief-next
npm install     # nothing to download; validates the package
npm link        # installs a global `aief` command
aief --help
```

Prefer not to link a global command? Run it directly: `node cli/bin/aief.js <command>`.

### Platform support

- **Linux, macOS** — fully supported, no caveats. The CLI is POSIX-generic (`path.join`
  throughout, no OS-specific branching needed) and every external tool `aief doctor` checks for
  (git, npm, build tools, assistant CLIs) is detected the same way on both.
- **Windows** — the code has `win32`-specific branches (`cli/src/process-utils.js`: `where`
  instead of `which`, `shell: true` for spawned processes), but native Windows is not verified end-to-end (no CI runner, no dogfooding evidence).
  **WSL2** is the recommended path today — inside it, `aief` runs exactly as it does on Linux.

## Check your environment

```bash
aief doctor
```

Reports required tools (Node, npm, git), optional tools, and your current project's AIEF
readiness. Writes nothing.

## Bootstrap a project

**Existing project (the primary use case)** — run from your project's root:

```bash
aief bootstrap   # visible AIEF structure only — never touches application code
aief verify      # confirm the structure
aief analyze     # create an Analysis Change, seeded with everything doctor detected
```

`aief bootstrap` creates `AGENTS.md` if missing, `changes/`, `knowledge/` with starter standards
matched to your stack, and an adoption Change. It is idempotent and never overwrites an existing
file.

After adoption you'll typically have two open Changes (`adopt-aief` and the Analysis) — that's
expected. With more than one Change open, commands that act on one require an explicit
`--change <id>` instead of guessing.

### Starting a new project

`aief bootstrap <name>` is a different command from plain `aief bootstrap` — it never touches the
current directory. It creates `<name>/` from scratch with only engineering governance structure:
`README.md`, `AGENTS.md`, the AIEF skills, and empty `changes/`, `knowledge/`, `src/`, `tests/`
directories. **AIEF is not an application framework** — no `package.json`, no dependencies, no
starter code. Fails with an error if `<name>/` already exists, so you only run it once per project.

```bash
aief bootstrap sample-app          # 1. create the skeleton — run from the parent directory
cd sample-app                      # 2. enter the new project
ls -la                             # 3. inspect what was generated: README.md, AGENTS.md,
                                    #    the skills, and empty changes/, knowledge/, src/, tests/
aief doctor                        # 4. confirm the local toolchain is ready
aief verify                        # 5. confirm the skeleton is structurally valid
```

There's no existing architecture to capture here, so `analyze` adds little value in a fresh
skeleton — it's optional, not part of this path. Once the skeleton is in place:

```bash
# 6. add or initialize your chosen application stack yourself (npm init, a framework
#    CLI, etc.) — this step is entirely yours; AIEF has no opinion on which stack you use

aief new-change initial-setup            # 7. create the first Delivery Change
# edit change.md and spec.md             #    define what "initial setup" means for your stack
aief prompt claude   # 8. generate a context-complete prompt
# paste into your assistant              #    the assistant implements inside the Change
# complete evidence.md                   #    record what actually happened
aief verify                              # 9. check structure and evidence
aief close --yes                         # 10. readiness checks pass -> Change marked Closed
```

The same six-step "first Change" loop (`new-change` -> `prompt` -> implement -> evidence -> `verify`
-> `close`) applies to every Change after this one, in both the new-project and existing-project
paths — see [Your first Change](#your-first-change) below.

### Adopting an existing project

![AIEF adoption workflow: an existing repository flows through doctor (inspect only), bootstrap (adds visible governance structure), verify (validates the structure), and analyze (records an Analysis Change), before the first delivery Change begins; application code, tests, CI, Git history and existing tools are preserved throughout](images/adoption-workflow.svg)

**Where do I run the commands?** From the root of the existing project's own repository — the same
directory as its `package.json`/`README.md`. `aief bootstrap` (no argument) always targets the
current directory; only `aief bootstrap <name>` creates a new project elsewhere. Every AIEF command
resolves paths relative to the directory you run it from, not the project root — running a
read-only command from a subdirectory doesn't fail loudly, it treats that subdirectory as its own,
separate (unbootstrapped) project. `aief bootstrap` specifically guards against the one dangerous
consequence of that: if it detects an already-bootstrapped ancestor project above the current
directory, it refuses (rather than silently creating a second, nested governance structure) and
names the ancestor's path — pass `--force` if a nested structure is genuinely what you want. If a
command reports "no AIEF project detected" somewhere you expected one, check you're at the actual
root before assuming something else is wrong.

**What does `doctor` inspect?** Your local toolchain (Node, npm, git, and optional build and
assistant tools) plus the current project's files — `package.json`, `README.md`, `AGENTS.md`,
`changes/`, `knowledge/`. It never writes anything, in this
project or any other.

**What does `bootstrap` create?** `AGENTS.md` (only if missing), `changes/`, `knowledge/`,
`knowledge/standards/` starter standards matched to your detected stack,
`knowledge/skills.md`, one Adoption Change (`changes/<id>-adopt-aief/`), and the `aief-change`
and `aief-review` skills for your assistant (`--assistant <id>`), or for Claude Code, Kiro and Codex when none is
configured. It generates no CI configuration — to run `aief verify` in
your CI, see [Configuration — CI gate](configuration.md#ci-gate).

**What is the approval guard that `bootstrap` offers?** An optional hook for Claude Code and Gemini CLI. It refuses an
edit that checks a `(human)` or `(review)` box, so that only you do it. `bootstrap` asks last, only in a terminal, and Enter means no
([details](configuration.md#claude-code-guardrails--aief-guardrails-install)).

**What does `bootstrap` preserve?** Everything else — application source, tests, package files, CI
configuration, Git history, and any file that already exists at a path `bootstrap` would otherwise
create. It never overwrites; a pre-existing `AGENTS.md` or `knowledge/standards/base-standards.md`
is left byte-for-byte untouched, reported as already present instead.

**What does `analyze` create?** Exactly one Change — `changes/<next-id>-analyze-current-architecture/`
(or the name you pass) — seeded with the same signals, Skills, and Standards `doctor` already
detects, under a "Detected Context" section marked as inference to confirm or discard.

**Why are there normally two open Changes?** `bootstrap` creates the Adoption Change (evidence that
AIEF was added, with no functional code changed); `analyze` creates a separate Analysis Change
(architecture, stack, standards gaps, and risks of the existing repository). They record different
things, so they stay separate Changes rather than merging into one. Full definitions, plus the
Delivery Change that follows them: [Concepts — Change](concepts.md#change).

**Which Change should I work on first?** Either order works — closing the Adoption Change only
requires its own checklist done, which includes `aief verify`; the Analysis Change is typically worked
on afterward, since it produces the roadmap for what to build next. With both open, name the target
explicitly: `aief close --yes --change adopt-aief` or `aief prompt --change <analysis-id>`.

**What happens if `AGENTS.md` already exists?** `bootstrap` detects it, prints "AGENTS.md already
exists," and does not touch it. This is the most common case for a project that already uses AIEF
or a similar assistant-instruction convention.

**What happens if `changes/` or `knowledge/` already exists?** The directories are reused
as-is (created only if missing); files inside them are individually checked — an existing
`knowledge/standards/*.md` is reused untouched, a missing one is created from the matching
template, and an existing `changes/*-adopt-aief/` means bootstrap is idempotent and reports nothing
new to create.

**Does AIEF modify application code?** No. No command under `bootstrap`, `analyze`, `doctor`, or
`verify` writes to source, test, or build files — read only there, in every case.

**Does AIEF create assistant-specific files?** One, in one case: if you choose Gemini CLI and the
project has no `GEMINI.md`, `bootstrap` creates it with the single line Gemini needs to load
`AGENTS.md`. It never creates `CLAUDE.md`, `CODEX.md` or `CURSOR.md`, and never changes an existing
instruction file — those are optional, hand-authored adaptations you add yourself. `AGENTS.md` is the one universal instruction file AIEF creates and every `aief prompt`
output points an assistant to first.

**How do I inspect the resulting diff?** `git status` and `git diff --stat` after `bootstrap` show
exactly the new, visible files listed above — nothing under a hidden directory, nothing outside the
project root.

**How do I stop before proceeding further?** `doctor` alone is fully safe to run and re-run — it
never writes. After `bootstrap`, if you decide not to continue, the new files are ordinary tracked
files: `git restore --staged` and remove them, or simply don't commit, exactly like undoing any
other local change.

| Existing project asset | AIEF behavior |
|---|---|
| Application source | read only |
| Tests | read only |
| Package files (`package.json`, lockfiles) | read only |
| CI configuration | detected but not modified |
| Git history | not touched |
| `AGENTS.md` | created only when missing |
| `changes/` | created only when missing; reused |
| `knowledge/` | created only when missing; reused |
| `ai-specs/` | not read |
| `CLAUDE.md` / `CODEX.md` / `CURSOR.md` | not created by bootstrap |
| `GEMINI.md` | created only when missing and Gemini CLI is the chosen assistant; never changed |
| Other tools (OpenSpec, SpecBoot, ...) | not read, not changed |

## Your first Change

Start with something small, such as a typo. It needs one file:

```bash
aief new-change fix-readme-typo --depth light
```

Open the `change.md` that it creates and fill it in. Do the work yourself, or run
`aief prompt claude --change fix-readme-typo` and paste the result into your assistant. When it is done, the file looks like this:

```markdown
# Change

## ID

`0001-fix-readme-typo`

## Type

Documentation

## Objective

Correct a typo in the README.

## Scope

- The word "instal" in the README.

## Why light

One word, no behavior change, easy to undo.

## Acceptance Criteria

- [x] The README says "install".

## Verification

- Manual: read the README again, and the word is correct.
```

Then close it:

```bash
aief close --change fix-readme-typo          # says what is missing, and writes nothing
aief close --yes --change fix-readme-typo    # closes it
```

`--change` is needed only while more than one Change is open. After `bootstrap` there is at least one more, the Adoption Change.

**For a usual feature,** leave out `--depth light`. You get four files:

| File | You write |
|---|---|
| `change.md` | Objective, and what is in and out of scope |
| `spec.md` | Requirements and acceptance criteria. Check each criterion when it is met |
| `tasks.md` | The steps. `(human)` marks what only a person may check |
| `evidence.md` | What was done, and under `Verification` how it was checked |

```bash
aief new-change add-login       # 1. create the Change
#                               # 2. write change.md and spec.md
aief prompt claude              # 3. print a prompt (or gemini, codex, cursor, kiro) and paste it
#                               # 4. the assistant implements, and completes tasks.md and evidence.md
aief verify                     # 5. check the structure
aief close --yes                # 6. close it, when you agree with the result
```

The prompt says which files to read and why, so the assistant starts with the rules, the Change and nothing else. If
`aief close` refuses, it names each thing that is missing: see [Closing rules](cli.md#closing-rules). If the work does not fit one file, see
[How much to document](concepts.md#change).

Not sure what to do next for a given Change? Ask AIEF:

```bash
aief status --next
```

## Starting from a ticket instead of an idea

```bash
aief enrich manual TEST-001
```

Creates a Change requiring human review before implementation — see
[Workflow — Starting from a Requirement Source](workflow.md#starting-from-a-requirement-source).

## Starting from a PRD (no code yet)

A repository can legitimately have real requirements — a README, a PRD, business/stakeholder
constraints — before any application code exists. `aief analyze` recognizes this and
creates a **Definition Change** instead of an Analysis Change, so you get "resolve these open
questions and decisions" instead of "review package configuration" for code that doesn't exist yet.

```bash
aief bootstrap                            # 1. adopt AIEF (works the same either way)
aief analyze                              # 2. detects no application source + real PRD content
                                           #    -> creates a Definition Change, not an Analysis one
```

`aief analyze` classifies the repository from file evidence alone — see
[Concepts — Project Maturity](concepts.md#project-maturity) — and tells you which way it went:

```text
Detected maturity: Definition.
- no application source found under src/lib/app/cli/server/api/pkg/cmd/internal
- 1 definition document(s) found (README.md, ~354 words)
```

The Definition Change's `change.md` has sections for Context, Known Requirements, Open Questions,
Decisions Required, Options Considered, and a `Decision (human)` — filled in by you or your
assistant (`aief prompt` explains exactly what not to do: never implement application code, never
fill in `Decision (human)` yourself). Mark items explicitly as you go, instead of leaving ambiguity
implicit:

```text
- Multi-tenancy isolation model: shared schema vs. schema-per-tenant. (decision required)
- Expected concurrent users? (ambiguous)
- Fleet-telematics integration? (deferred)
- Shared schema with row-level security. (human)
```

Check progress any time — this reads only the markers you wrote, never guesses from prose:

```bash
aief status --change <id>
```

```text
Definition readiness: 8/18 sections filled in
  Decision required: 1 item(s) — Multi-tenancy isolation model...
  Human approval required: 1 item(s) — Shared schema with row-level security...
```

A `(decision required)`/`(human)` item stays open until an actual human approves it — an assistant
working the Change is explicitly told never to write into `Decision (human)` or check off a
`Human Approval` task itself. Once approved, record the decision durably (`knowledge/decisions.md`,
the same ledger every other architectural decision in this project lives in), fill in
`Implementation Prerequisites`/`Follow-up Changes`, and verify:

```bash
aief verify --strict --change <id>   # objective completeness: every Decisions Required item has
                                      # a recorded Decision (human), no unresolved (human) task
aief close --yes --change <id>
```

`aief verify` (no `--strict`) stays purely structural throughout — a Definition Change mid-flight
correctly shows `PASS`, because "not finished yet" isn't a structural problem. `--strict` is what
tells you whether the content itself is objectively complete, and it will not pass while a
`Decisions Required` entry has no recorded `Decision (human)`, or a `(human)` task is still
unchecked.

Nothing in this flow generates application code. What you get at the end is a closed Definition
Change with durable, human-approved decisions and a `Follow-up Changes` list — the handoff point
for the first real `aief new-change`/`aief enrich` work.

## Multiple open Changes

It's normal to have several open Changes at once — most commonly the Adoption Change and the
Analysis Change right after adopting an existing project, or several Delivery Changes in flight on
a larger project. List them with:

```bash
aief status
```

Each row shows the Change's id and slug, e.g. `0001-adopt-aief`, `0002-analyze-current-architecture`.
`prompt`, `close`, and `status --change` all act on **exactly one** Change: with zero open Changes
they error; with exactly one open Change they select it automatically; with two or more, they
require an explicit `--change <id>` and otherwise fail with an error listing every open Change
instead of guessing.

```bash
aief status --change 0001-adopt-aief
aief prompt claude --change 0002-analyze-current-architecture
aief close --yes --change 0001-adopt-aief
```

`--change` accepts the full slug, just the numeric id, or any unambiguous substring of the
basename. `aief status --next` is the exception — with several open Changes it recommends one
eligible Change instead of erroring, but it only ever recommends; it never acts on your behalf.

## Safe stopping points

You can pause at any of these points without losing anything or leaving the project in a bad
state:

- **After `doctor`** — it never writes, so stopping here leaves the project untouched.
- **After `bootstrap` and reviewing the diff** — `git status`/`git diff --stat` show exactly the
  new files; if you don't like them, `git restore --staged` and delete them, or simply don't
  commit.
- **After `verify`** — a read-only structural check; passing or failing, nothing changes.
- **Before `analyze`** — it's optional; skip it and come back later, or never run it at all.
- **Before generating a prompt** — `new-change`/`enrich` only create Markdown files; there's no
  commitment to implement until you actually paste a prompt into an assistant.

## Next

- [Concepts](concepts.md) — the vocabulary (Change, approvals, Skill, Graph).
- [Workflow](workflow.md) — the full lifecycle, dependencies, and verification model.
- [CLI Reference](cli.md) — every command and flag.
- [Examples](examples.md) — a worked example project.
