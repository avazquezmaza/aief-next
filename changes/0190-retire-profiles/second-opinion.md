# Opinion: Removing Profiles from AIEF

## Verdict

**REMOVE WITH CONDITIONS**

Applying **ADR-014** (`knowledge/decisions.md:1811-1834`), Profiles cannot be deleted unconditionally today because **ADR-012** (`knowledge/decisions.md:1865-1919`) and **ADR-036** (`knowledge/decisions.md:373-429`) remain Accepted and un-superseded, live CLI contracts and tests still depend on `--profile` and `use-profile`, `cli/README.md` still recommends `--profile architect`, and the current retirement message in `cli/src/commands/shared.js:389-390` does not yet point users to `aief prompt --review` / `aief-review`.

At the same time, **doubt does not favor `KEEP` here**: positive architectural evidence—not merely absence of use—shows that the shipped Profiles surface is an unwired, partially self-contradictory stub whose real use cases have been superseded by working mechanisms shipped after ADR-036 (`aief-change`, `aief-review`, `aief prompt --review`, Change types/depths, and editable `knowledge/standards/`). Once the conditions in Section 4 are met, all four parts of Profiles (`prompt --profile` and the prompt role line, `use-profile`, `bootstrap`'s `profiles/` directory, and the 11 files in `profiles/`) can be removed cleanly in AIEF 5.0.

---

## 1. Applying ADR-014 (and Why ADR-012 / ADR-036 No Longer Hold)

ADR-014 (`knowledge/decisions.md:1823-1828`) establishes three binding tests for any deletion:
1. **Doubt favors KEEP.**
2. **Absence of use is never sufficient** — removal requires positive evidence, zero live references/tests/contracts/ADR dependencies/dependent workflows, and a complete replacement.
3. **A prior architectural decision prevails until explicitly superseded.**

### Positive evidence beyond lack of use

1. **The CLI never reads `profiles/*.md` — the prompt line is undefined behavior.**
   - `cli/src/commands/prompt.js:79,192` accepts any arbitrary `--profile <string>` (default `"developer"`) and interpolates it into a single sentence: `Act as the ${profile} profile.` It never reads `profiles/`, never validates `<profile>` against `profiles/*.md`, and never injects any role guidance.
   - `cli/src/commands/misc.js:87` inaccurately tells users in `aief help prompt` that `prompt` reads `profiles`, even though `prompt.js` performs zero reads against `profiles/`.
   - `cli/src/commands/misc.js:187` (`useProfile`) likewise reads nothing and prints only three static lines (`Use AGENTS.md. / Act as the <role> profile. / Work only on the active Change.`).
2. **The default role line actively contradicts non-coding Changes.**
   - In `cli/src/commands/prompt.js:79,192`, running plain `aief prompt` emits `Act as the developer profile.` even when `isAnalysis`, `isDefinition`, or `isEnrichment` is true—inside the very same prompt that later instructs `Do not modify application source code.` / `Do not implement application code.`.
   - `reviewPrompt()` (`cli/src/commands/prompt.js:196-201`) already omitted `Act as the ... profile.`, and `cli/tests/retired-options.test.js:72` explicitly asserts that line is absent from `--review`.
3. **`bootstrap` delivers a broken stub to every adopted project.**
   - `cli/src/commands/bootstrap.js:188,190` creates `profiles/` and writes a 3-line `profiles/README.md` saying *"Use AIEF role profiles from the source AIEF repository or define project-specific role guidance here."* None of the 10 role files in `profiles/*.md` is ever copied to an adopting project (documented as a delivery defect in `knowledge/decisions.md:416-420` and `knowledge/decisions.md:1913`).
   - `initProject()` (`aief bootstrap <name>`, `cli/src/commands/bootstrap.js:217`) does not even create `profiles/`.
4. **The architectural premises of ADR-012 (2026-07-05) and ADR-036 (2026-09-01) have been superseded in practice.**
   - **ADR-038** (`knowledge/decisions.md:283-315`, 2026-10-04) narrowed AIEF from a workflow engine to the Change contract.
   - **ADR-039** (`knowledge/decisions.md:257-280`, 2026-10-04) shipped the self-contained `aief-change` skill (and inline procedure in `prompt.js:179-181`), covering implementation, Analysis, and—since Change 0188 (`cli/templates/skills/aief-change/SKILL.md:66-82`)—Architecture and Data Definition work.
   - **ADR-047** (`knowledge/decisions.md:60-85`, 2026-12-28) and **ADR-049** (`knowledge/decisions.md:7-32`, 2026-12-30) shipped the `aief-review` skill and `aief prompt --review`, giving every assistant (with or without native skills) a concrete, strict independent-review procedure backed by a `close`-blocking `## Review` table.
   - **ADR-036's reason for keeping `use-profile`** (`knowledge/decisions.md:407-414`) was conditional: *"Removing the sole Role-facing command while Role is being kept is incoherent."* Once Profiles/Roles are retired as an AIEF CLI concept, that rationale no longer applies.
   - **ADR-046** (`knowledge/decisions.md:104`) explicitly counts retiring `use-profile` and `--profile` in 5.0 as part of its ADR-013 replacement accounting for adding `aief grow`, and **Change 0181** (`changes/0181-notices-for-retired-options/change.md:13-15`; `releases/v4.4.0.md:21`) already shipped the 4.4.0 deprecation notice on stderr for both options.

---

## 2. Complete Dependency Inventory (File and Line Evidence)

Excluding historical/immutable records (`changes/`, `docs/history/`, past `releases/`), every live reference to Profiles in the repository is listed below.

### A. CLI Runtime Code (`cli/src/`)
- `cli/src/cli.js:1,25` — imports `useProfile` and routes `case "use-profile": useProfile(rest[0]);`.
- `cli/src/commands/prompt.js:79-80,192` — reads `parsed.profile`, calls `warnRetired("--profile")`, and prints `Act as the ${profile} profile.` in stdout.
- `cli/src/commands/shared.js:171` — declares `profile: { type: "string" }` in `KNOWN_FLAGS.prompt`.
- `cli/src/commands/shared.js:389-390` — defines `RETIRED["use-profile"]` and `RETIRED["--profile"]` (both currently say `"say in your request whether the assistant should implement or review"`).
- `cli/src/commands/misc.js:23` — `COMMAND_HELP.doctor.reads` lists `profiles/`.
- `cli/src/commands/misc.js:40` — `COMMAND_HELP.bootstrap.writes` lists `profiles/`.
- `cli/src/commands/misc.js:87` — `COMMAND_HELP.prompt.reads` lists `profiles`.
- `cli/src/commands/misc.js:140-147` — `COMMAND_HELP["use-profile"]` entry.
- `cli/src/commands/misc.js:187` — `useProfile()` handler.
- `cli/src/commands/bootstrap.js:176,188,190,211` — creates `profiles/`, writes `profiles/README.md`, pushes `"profiles/README.md"` to `artifacts` (which feeds `adoptionEvidence`), and writes `- [x] Create changes/, knowledge/ and profiles/.` in `adopt-aief/tasks.md`.
- `cli/src/commands/status.js:22` — checks `["Profiles", exists("profiles")]` in `statusOverview()` (also called by `doctor` at `cli/src/commands/doctor.js:12,165`).

### B. Automated Tests (`cli/tests/`)
- `cli/tests/retired-options.test.js:22-27` — asserts `prompt --profile architect` exits 0, warns on stderr, and replaces `Act as the developer profile` with `Act as the architect profile`.
- `cli/tests/retired-options.test.js:72` — asserts `prompt --review` does not emit `Act as the`.
- `cli/tests/retired-options.test.js:82-87` — asserts `use-profile reviewer` exits 0, warns on stderr, and prints the 3-line header.
- `cli/tests/retired-options.test.js:90-95` — asserts `help prompt`, `help analyze`, and `prompt nobody` do not recommend `--profile`.
- `cli/tests/cli-bootstrap-and-standards.test.js:264,313` — passes `--profile architect` to `aief prompt` while testing standards/skills prompt blocks (**will fail** once `--profile` exits 1 unless updated).
- `cli/tests/cli-bootstrap-and-standards.test.js:291` — asserts `doctor` output does not match `/! Profiles/`.
- `cli/tests/cli-skills-and-maturity.test.js:252` — passes `--profile architect` to `aief prompt` while testing CRLF Analysis Change recognition (**will fail** once `--profile` exits 1 unless updated).
- `cli/tests/cli-skills-and-maturity.test.js:336-337` — asserts unknown positional assistant error advises saying a role in the request and does not mention `--profile`.
- `cli/tests/cli-close-evidence.test.js:240` — iterates `["doctor", ..., "use-profile", "help", "explain"]` and asserts `aief help <command>` exits 0 with all six help sections (**will fail** if `COMMAND_HELP["use-profile"]` is removed without updating this test).

### C. Architecture Decision Records (`knowledge/decisions.md`)
- `knowledge/decisions.md:1865-1919` (**ADR-012**) — Accepted; defines Profiles and the 4-layer orthogonal taxonomy (amended by ADR-036, not superseded).
- `knowledge/decisions.md:373-429` (**ADR-036**) — Accepted; explicitly keeps `profiles/` (11 files) (`:405`), Role/Profile concept (`:406`), and `use-profile` as ARCHIVE (`:407-414`).
- `knowledge/decisions.md:1953-1962` (**ADR-004**) — Consequences (`:1959`) state the instruction hierarchy includes `profile`.
- `knowledge/decisions.md:1943-1951` (**ADR-003**) — mentions SpecBoot's `profiles` concept (`:1945`).
- `knowledge/decisions.md:1836-1863` (**ADR-013**) — cites Role (ADR-012's Profile) vs Track separation (`:1859`; Tracks were already removed by ADR-038).
- `knowledge/decisions.md:104` (**ADR-046**) — explicitly relies on 5.0 retiring `use-profile` and `--profile` alongside `--skill`.

### D. Active Documentation, Diagrams, and Conceptual Adapters
- `cli/README.md:29,54,67` — **still actively recommends** `aief prompt claude --profile architect` (missed in Change 0181) and states `"Profiles define the role."`.
- `docs/cli.md:34,54,114` — documents `profiles/` in `bootstrap`, `[--profile role]` in `prompt`, and `use-profile <role>`.
- `docs/concepts.md:191` — instruction hierarchy diagram (`AGENTS.md -> assistant file (...) -> profile -> standards -> skills -> active Change`).
- `docs/configuration.md:120-126` — `## Profiles — profiles/` section (marked retired in 5.0).
- `docs/examples.md:59-60` — `bootstrap` output tree includes `profiles/ README.md`.
- `docs/getting-started.md:110,114` — `doctor` inspects `profiles/`; `bootstrap` creates `profiles/`.
- `scripts/diagrams/generate_prompt_composition.py:25,125` and generated `docs/images/prompt-composition.svg:3,47` (plus `docs/images/prompt-composition.png`) — lists `Profile` under "Universal instructions".
- `adapters/specboot/mapping.md:10,18,26`, `adapters/specboot/workflow.md:8,20`, `templates/specboot/README.md:8`, `templates/specboot/profile-prompt.md:1-15` — conceptual reference files (already marked "not supported in AIEF 4.0" per ADR-038, but `mapping.md:10` still maps `profiles/` as an AIEF directory).
- `adapters/openspec/workflow.md:27` — incidental mention ("Profiles and assistants may expose additional commands...").
- `profiles/` (11 files: `README.md`, `analyst.md`, `architect.md`, `developer.md`, `devops.md`, `documenter.md`, `product-owner.md`, `release-manager.md`, `reviewer.md`, `security.md`, `tester.md`) — standalone Markdown files with zero code references.

### E. Confirmed Non-Dependencies
- `aief verify` (`cli/src/commands/verify.js:88-95` and `change-verifier.js`), `aief close`, `aief analyze`, `aief new-change`, `aief grow`, `aief enrich`, `aief propose`, `aief skill`, `aief update`, `aief guardrails`, `README.md`, `AGENTS.md`, `docs/workflow.md`, `docs/assistant-workflow.md`, `docs/cheat-sheet.md`, `examples/`, `package.json`, `cli/package.json`, `cli/eslint.config.js`, and `.github/workflows/*` have **zero dependency** on `profiles/` or `--profile`.

---

## 3. What a User Would Lose (and What Replaces It)

### CLI & Workflow Impact
1. **`aief prompt --profile <role>`**: Users or scripts calling `--profile` will get exit code 1 instead of a prompt with `Act as the <role> profile.`. Because `--profile` never loaded any role definition, users lose only a 5-word sentence they can state directly in their request—or, for reviews, replace with the far stronger `aief prompt --review` / `aief-review` skill (`cli/src/commands/prompt.js:196-201`, `cli/templates/skills/aief-review/SKILL.md`).
2. **Default `Act as the developer profile.` line in `aief prompt`**: Plain `aief prompt` stdout will no longer contain that line. Any script grepping for `Act as the developer profile` would change, though `aief prompt` is documented as human-pasted text (not a machine schema like `verify --json`). For Analysis, Definition, and Enrichment Changes, removing that line eliminates an active contradiction.
3. **`aief use-profile <role>`**: Users lose a 3-line boilerplate printer (`cli/src/commands/misc.js:187`) that had no Change awareness and loaded no role file.
4. **`bootstrap`'s `profiles/` directory**: New projects lose only a 3-line stub `profiles/README.md` pointing to another repository (`cli/src/commands/bootstrap.js:190`). Existing projects keep any `profiles/` directory they already created; AIEF never deletes user files.

### Role Files (`profiles/*.md`) — Honest Replacement Mapping

None of the 10 role files (~30–33 lines each) is read by AIEF or copied to adopted projects. A human browsing the AIEF repository itself loses those 10 short reference checklists (still preserved in Git history). Their substance maps to active AIEF artifacts as follows:

| Role file | Current replacement in AIEF | Gap / residual loss |
|---|---|---|
| `profiles/developer.md` | `AGENTS.md` + `aief-change` skill (`cli/templates/skills/aief-change/SKILL.md`) + `aief prompt` | None — strictly superseded. |
| `profiles/reviewer.md` | `aief-review` skill (`cli/templates/skills/aief-review/SKILL.md`) + `aief prompt --review` (ADR-047, ADR-049) | None — strictly superseded with blocking `## Review` findings. |
| `profiles/analyst.md` | `aief analyze`, `aief enrich` (`[H]`/`[I]`/`[S]`), Definition Changes (`aief-change`) | None for AIEF workflows. |
| `profiles/architect.md` | `aief-change` "Definition Changes" (`SKILL.md:66-82`), `--depth full` (`design.md`, ADR-046), `knowledge/decisions.md`, `AGENTS.md` | None for AIEF workflows. |
| `profiles/tester.md` | `cli/templates/standards/testing-standards.md`, `aief-change` (Verify/Document), `aief-review` (negative/edge cases), `evidence.md` | Minor: no standalone 4-item "Tester" checklist outside testing standards. |
| `profiles/security.md` | `cli/templates/standards/security-standards.md`, `AGENTS.md` (no secrets), `aief guardrails`, `aief-review` (strictness on security/data) | Minor: no standalone "Security" persona file. |
| `profiles/documenter.md` | `AGENTS.md` (Documentation Guidance), `cli/templates/standards/documentation-standards.md`, `docs/maintainer.md` | None. |
| `profiles/product-owner.md` | `AGENTS.md` (Prime Directive / Human Responsibilities), `change.md`/`spec.md` | Minor: no standalone 3-item PO checklist (role belongs to humans, not AI). |
| `profiles/release-manager.md` | `aief release`, `aief close`, `aief verify`, `AGENTS.md` (Human Responsibilities) | Minor: rollback reminder (`profiles/release-manager.md:11`) is not repeated in `aief release`'s template (`cli/src/commands/misc.js:188`). |
| `profiles/devops.md` | `aief-change` Definition Changes (`SKILL.md:72`: deployment, monitoring), `docs/configuration.md:136-148` (CI gate) | Small genuine gap: no dedicated DevOps checklist file remains (it was 4 generic bullets never delivered to projects). |

None of these residual gaps justifies keeping a broken CLI surface or an unwired top-level `profiles/` folder, because none of those files was ever delivered to adopted projects or read by any command.

---

## 4. Conditions Required Before / As Part of Removal

Per ADR-014 and the precedent established by Change 0187 (ADR-048) and Change 0189 (ADR-049), removal should proceed **only when all six conditions below are satisfied**:

1. **Supersede prior ADRs explicitly (ADR-014 gate).**
   - Add a new ADR (e.g., **ADR-050**) approved by the project owner that explicitly supersedes **ADR-012** (`knowledge/decisions.md:1865`) and **ADR-036** (`knowledge/decisions.md:373`), and amends **ADR-004**'s instruction hierarchy (`knowledge/decisions.md:1959`) to remove `profile`.
   - Add supersession callouts on ADR-012 and ADR-036 (matching ADR-019 → ADR-049 and ADR-020 → ADR-048).

2. **Preserve loud, actionable removal stubs for `--profile` and `use-profile` with updated replacement guidance.**
   - Intercept `--profile` (including `--profile <role>`, `--profile=<role>`, bare `--profile`, and `--profile --change <id>`) in `cli/src/commands/prompt.js` **before** `parseArgs()` (mirroring `--skill` at `cli/src/commands/prompt.js:70-75`), remove `profile` from `KNOWN_FLAGS.prompt` (`cli/src/commands/shared.js:171`), call `failRetired(...)`, print no prompt to stdout, and exit 1.
   - Replace `useProfile()` (`cli/src/cli.js:25`, `cli/src/commands/misc.js:187`) so `aief use-profile [role]` calls `failRetired("use-profile")` and exits 1 rather than failing as `Unknown command`.
   - Update `RETIRED["--profile"]` and `RETIRED["use-profile"]` (`cli/src/commands/shared.js:389-390`)—which predate Change 0189—so they explicitly name **`aief prompt --review --change <id>` / the `aief-review` skill** for reviews alongside stating other roles in the user's request.
   - Remove `Act as the ${profile} profile.\n\n` from `cli/src/commands/prompt.js:192`.

3. **Stop scaffolding and reporting `profiles/`, without breaking already-adopted projects.**
   - Remove `profiles/` creation, `profiles/README.md` writing, and the `profiles/` task text from `cli/src/commands/bootstrap.js:176,188,190,211`.
   - Remove `["Profiles", exists("profiles")]` from `cli/src/commands/status.js:22`.
   - Keep `aief verify`, `aief doctor`, `aief status`, and `aief bootstrap` non-destructive and passing in existing projects that still have a `profiles/` folder on disk.

4. **Update and expand the test suite.**
   - Remove `--profile architect` from `cli/tests/cli-bootstrap-and-standards.test.js:264,313` and `cli/tests/cli-skills-and-maturity.test.js:252`.
   - Remove `"use-profile"` from `cli/tests/cli-close-evidence.test.js:240` (matching removal of `COMMAND_HELP["use-profile"]` at `cli/src/commands/misc.js:140-147`).
   - Update `cli/tests/retired-options.test.js:22-27,82-87` to verify exit 1, empty stdout, and replacement text on stderr for every form of `prompt --profile` and `use-profile`, and verify plain `aief prompt` no longer outputs `Act as the developer profile.`.
   - Add tests verifying `aief bootstrap` does not create `profiles/` and leaves a pre-existing `profiles/` directory untouched.

5. **Clean up all current documentation, help text, diagrams, and SpecBoot references.**
   - Update `COMMAND_HELP` in `cli/src/commands/misc.js:23,40,87` and remove `COMMAND_HELP["use-profile"]` (`:140-147`).
   - Update `cli/README.md:29,54,67` (remove the still-live `--profile architect` examples and profile description).
   - Update `docs/cli.md:34,54,114`, `docs/concepts.md:191`, `docs/configuration.md:120-126`, `docs/examples.md:59-60`, and `docs/getting-started.md:110,114`.
   - Remove `Profile` from `scripts/diagrams/generate_prompt_composition.py:25,125` and regenerate `docs/images/prompt-composition.svg` and `docs/images/prompt-composition.png` via `python3 scripts/diagrams/generate_all.py` (passing `cli/tests/diagrams.test.js`).
   - Clean up or clearly mark `profiles/` references in `adapters/specboot/mapping.md:10,18,26`, `adapters/specboot/workflow.md:8,20`, `templates/specboot/README.md:8`, `templates/specboot/profile-prompt.md`, and `adapters/openspec/workflow.md:27` so no non-historical file claims `profiles/` is an AIEF directory.

6. **Respect the 5.0 breaking-change boundary and single-commit reversibility.**
   - Delete the 11 files under `profiles/` together with the CLI/doc changes in one atomic 5.0-targeted Change (not a 4.4.x patch, honoring `releases/v4.4.0.md:21`), revertible in a single commit (matching Change 0189's spec).
   - Leave historical records (`changes/0001..0189`, `docs/history/`, past `releases/`) untouched.
