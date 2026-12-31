# Verdict: REMOVE WITH CONDITIONS

Under **ADR-014** (`knowledge/decisions.md:1781-1802`), deletion requires positive evidence — not mere absence of use — including zero live references, zero tests, zero contracts, zero ADR dependency, zero dependent workflows, and a **complete replacement**, with doubt favoring `KEEP` and any prior accepted ADR prevailing until explicitly superseded (`knowledge/decisions.md:1794-1798`).

The Skills Runtime (1,011 lines of source across 8 files, plus 1,185 lines of dedicated unit tests) has only **one** external code caller (`cli/src/commands/prompt.js`), ships zero executable (`deterministicExecution`) Skills, and already has verified replacements for three of its four Skills (`change-context`, `architecture-definition`, `data-definition`). It does **not** need to be kept permanently.

However, it **cannot be removed unconditionally today** because:

1. **Replacement for `adversarial-review` is incomplete for assistants without native skills** — Cursor (an official Native target) and OpenCode / generic prompt-compatible assistants (an official compatibility category under ADR-030) have no installed `aief-review` skill and no `aief prompt` fallback for review.
2. **ADR-019 is still `Accepted`** and has not been superseded (`knowledge/decisions.md:1527-1529`).
3. **The CLI contract promises retirement in AIEF 5.0**, while the CLI is still at `4.4.0` (`cli/package.json:3`, `releases/v4.4.0.md:21`, `cli/src/commands/shared.js:386-399`).
4. **Live references, tests, documentation, and generated diagrams** still depend on it and must be updated together in the removal Change.

---

## 1. Scope of the Skills Runtime

**In scope (8 source files, 1,011 lines):**
- `cli/src/core/domain/skill.js` (101 lines) — descriptor validation, `KNOWN_CAPABILITIES`, `FORBIDDEN_CAPABILITIES`, `STATUS_VALUES`, `ID_PATTERN`, `VERSION_PATTERN`.
- `cli/src/core/services/skill-service.js` (202 lines) — `listSkillDescriptors`, `listSkills`, `runSkill`, `runSkillModule`, `unknownSkillError`, `isUnknownSkillError`.
- `cli/src/core/services/skill-context.js` (54 lines) — `buildSkillContext`.
- `cli/src/skills/index.js` (71 lines) — static registry of 4 Skills.
- `cli/src/skills/change-context.js` (49 lines).
- `cli/src/skills/adversarial-review.js` (78 lines).
- `cli/src/skills/architecture-definition.js` (208 lines).
- `cli/src/skills/data-definition.js` (248 lines).
- CLI integration in `cli/src/commands/prompt.js` (`--skill`, `--list-skills`, `renderSkillSection`) and `cli/src/commands/shared.js` (`KNOWN_FLAGS.prompt`, `RETIRED`).

**Confirmed independent (unaffected by removal):**
- **Skill Catalog** (`cli/src/skills-catalog.json`, `cli/src/detect.js:5,152-172`, `cli/src/commands/prompt.js:14,199,221-223`, `cli/src/commands/doctor.js:6,21-27`, `knowledge/skills.md`): zero imports from the Skills Runtime.
- **Native assistant skills `aief-change` and `aief-review`** (`cli/templates/skills/{aief-change,aief-review}/SKILL.md`, `cli/src/core/domain/assistant-skill.js`, `cli/src/core/services/skill-installer.js`, `cli/src/core/services/project-updater.js`, `cli/src/commands/skill.js`, `cli/src/commands/update.js`, `cli/src/commands/doctor.js`, `cli/src/commands/bootstrap.js`, `cli/src/commands/prompt.js:17,215-218`): zero imports from the Skills Runtime.
- **Shared modules read by `skill-context.js`**: `explain()` (`cli/src/core/services/next-action.js:25`), `detectProject()` (`cli/src/detect.js`), and `analyzeDefinitionSections()` (`cli/src/core/domain/definition-enrichment.js:69`) all have active non-Skill callers (`cli/src/commands/status.js:12,146,175`, `cli/src/commands/prompt.js:14-16,196,201`, `cli/src/core/services/change-verifier.js:8,147`).

---

## 2. Everything That Depends on It

### Production code (`cli/src/`)
- **`cli/src/commands/prompt.js`**:
  - Imports `buildSkillContext` (`prompt.js:18`) and `listSkillDescriptors`, `runSkill`, `isUnknownSkillError` (`prompt.js:19`).
  - Emits retirement notice for `--list-skills` (`prompt.js:77`) and lists descriptors (`prompt.js:148-153`).
  - Builds context, executes `runSkill`, handles unknown/invalid/failed errors, emits retirement notice, and renders section for `--skill <id>` (`prompt.js:169-189`).
  - `renderSkillSection(result)` (`prompt.js:235-241`).
- **`cli/src/commands/shared.js`**:
  - `KNOWN_FLAGS.prompt.skill` and `KNOWN_FLAGS.prompt["list-skills"]` (`shared.js:173-174`).
  - `RETIRED` entries for `--list-skills` and the four `--skill <id>` values (`shared.js:391-395`).
- **`cli/src/core/services/next-action.js`**:
  - Comment only (`next-action.js:22-24` mentions "the Skill context").
- **No other command, service, domain module, or lint rule depends on it.** (`cli/eslint.config.js` has no `skills/`-specific rule; `listSkills()`, `hasSkill()`, and `listDescriptors()` have zero callers outside tests.)

### Tests (`cli/tests/`)
- **7 dedicated unit test files (1,185 lines):**
  - `cli/tests/skill-model.test.js` (153 lines)
  - `cli/tests/skill-registry.test.js` (92 lines)
  - `cli/tests/skill-service.test.js` (198 lines)
  - `cli/tests/skill-context.test.js` (124 lines)
  - `cli/tests/skill-adversarial-review.test.js` (65 lines)
  - `cli/tests/skill-architecture-definition.test.js` (287 lines)
  - `cli/tests/skill-data-definition.test.js` (266 lines)
- **2 cross-cutting CLI test files:**
  - `cli/tests/cli-next-change-and-runtime.test.js:114-196` (7 tests for `prompt --list-skills` and `prompt --skill`) and `:236-249` (parity test comparing `prompt --skill change-context` against `status --change`).
  - `cli/tests/retired-options.test.js:6,27-48` (imports `listSkillDescriptors` and tests stderr retirement notices for `--skill <id>` and `--list-skills`).
- *(Note: `cli/tests/assistant-skill.test.js:30-41` tests `aief-change/SKILL.md` directly and does not import the Skills Runtime.)*

### ADRs and versioned CLI contracts
- **ADR-019** (`knowledge/decisions.md:1527-1567`): `Status: Accepted (2026-07-26)` — defines the Skills Runtime contract, capability lock, and `prompt --list-skills` / `--skill <id>`. Still active and unsuperseded.
- **ADR-046** (`knowledge/decisions.md:76`): cites *"5.0 retires `use-profile`, `--profile` and `--skill`"* as part of its ADR-013 accounting for adding `aief grow`.
- **ADR-030** (`knowledge/decisions.md:595-614`) and `docs/cli.md:198-206`: commits to **Native target** (including Cursor) and **Generic prompt compatible** (OpenCode, etc.) assistants working via `aief prompt`.
- **4.4.0 retirement promise**: `cli/package.json:3` (`"version": "4.4.0"`), `releases/v4.4.0.md:21-22`, `cli/src/commands/shared.js:386-399`, `docs/cli.md:55-56`, `docs/workflow.md:63`, `docs/concepts.md:139` all state that `--skill` and `--list-skills` remain working in 4.4 and are retired in **AIEF 5.0**.

### Documentation and generated diagrams
- `docs/workflow.md:61-101, 199` (`## Skills Runtime` section and bullet in "What AIEF does not do").
- `docs/concepts.md:137-164` (`## Skill` mixes Skills Runtime with Skill Catalog; Skill Catalog docs at `:148-156` must be preserved).
- `docs/cli.md:10, 55-56` (`prompt --skill`/`--list-skills` flag descriptions).
- `docs/architecture.md:47, 49, 58-59, 69, 99, 148-155, 178` (Skill domain model, `skills/` registry, `Skills Runtime` in Implementation Map).
- `docs/security-model.md:31, 33, 63-67, 108` (trust boundary rows for Skills Runtime and `FORBIDDEN_CAPABILITIES`, Known Gap on untrusted-data labeling, ADR-019 reference).
- `docs/maintainer.md:3, 16, 22, 25-27` (extending the Skill registry; `KNOWN_CAPABILITIES`/`FORBIDDEN_CAPABILITIES` paragraph applies only to Skills, not Requirement providers).
- `docs/cheat-sheet.md:16` (`Skill` glossary entry defines the Skills Runtime).
- `docs/configuration.md:42-44` (contrast between Skill Catalog and Skills Runtime).
- `README.md:187` ("how to add a Skill or Requirement provider").
- **Diagrams** (verified deterministic by `cli/tests/diagrams.test.js:126-151`):
  - `scripts/diagrams/generate_core_runtime.py:30, 34, 113` ("Skill" in Domain Models, "skills" in Registries and Providers) → `docs/images/core-runtime.{svg,png}`.
  - `scripts/diagrams/generate_prompt_composition.py:30, 108, 127` ("Requested Skill" in Change execution context) → `docs/images/prompt-composition.{svg,png}`.

---

## 3. What a User Would Lose

### Blocking loss (incomplete replacement)

1. **CLI-generated review instructions for assistants without native skills (`adversarial-review`):**
   - **Cursor** is an official Native target (`docs/cli.md:201`, `README.md:160`), yet `cli/src/core/domain/assistants.js:43-49` sets `skill: null`. Running `aief skill install cursor` or `aief bootstrap --assistant cursor` installs **neither** `aief-change` nor `aief-review`, printing `cursor has no skill mechanism — aief prompt carries the Change procedure instead` (`cli/src/commands/skill.js:23-28`).
   - **OpenCode, Continue, GitHub Copilot Chat, and other generic prompt-compatible assistants** (ADR-030, `docs/cli.md:203-204`) also have no installed skills and rely solely on `aief prompt`.
   - For **`aief-change`** (which now carries the Definition guidance), `aief prompt` embeds the full skill body via `skillProcedure()` whenever no native skill is installed (`cli/src/commands/prompt.js:215-218`, `cli/src/core/domain/assistant-skill.js:54-56`).
   - For **`aief-review`**, **`aief prompt` has no equivalent mechanism**: `skillProcedure()` hardcodes `CHANGE_SKILL` (`cli/src/core/domain/assistant-skill.js:15,36,54-56`), and `prompt --review` was explicitly left out of scope in Change 0186 (`changes/0186-handoff-and-independent-review/change.md:28`: `prompt --review and the context selector (W6)`).
   - The current workarounds do not close this gap:
     - `cli/src/commands/shared.js:392` tells `--skill adversarial-review` users to use `"the aief-review skill (aief skill install adds it)"`, which does not work for Cursor or generic assistants (`cli/src/commands/skill.js:24-27`).
     - `docs/assistant-workflow.md:54-55` tells skill-less users to paste `cli/templates/skills/aief-review/SKILL.md`, a path that **does not exist inside an adopted project** (only inside the `aief-next` repository itself).
     - For existing projects upgrading from 4.3/4.4 on Claude/Kiro/Codex/Gemini, `aief update` also skips missing skills (`cli/src/core/services/project-updater.js:24-26`, `cli/tests/collaboration.test.js:161-164`), though `aief doctor` and `aief update` do direct those users to `aief skill install`.
   - **Result:** Until `aief prompt` can emit `aief-review` (e.g., `aief prompt --review`), `aief prompt --skill adversarial-review` is the **only** CLI command that generates review instructions for Cursor and generic prompt-compatible assistants. Removing it now creates a real regression for those users.

### Non-blocking / already-replaced items (verified acceptable losses)

2. **`change-context` (`cli/src/skills/change-context.js:35-45`):**
   - Replaced by `aief status --change <id>` (`cli/src/commands/status.js:116-155`), which prints all five facts (`Change`, `Status`, `Next`, `Blockers`, `Depends on`) plus light-depth, Definition readiness, handoff, and review findings. Parity is verified by `cli/tests/cli-next-change-and-runtime.test.js:237-249`.
   - Minor difference: `--skill change-context` embedded those 5 lines inside `aief prompt`'s output for copy-paste, whereas `status --change` prints them on demand (and `aief-change/SKILL.md:40` tells the assistant to run `aief status --change <id>`).

3. **`architecture-definition` and `data-definition` (`cli/src/skills/architecture-definition.js`, `cli/src/skills/data-definition.js`):**
   - Replaced by `aief-change` 2.5.0's `### Definition Changes` section (`cli/templates/skills/aief-change/SKILL.md:77-97`, verified by `cli/tests/assistant-skill.test.js:30-41`), plus `aief status --change <id>` (`cli/src/commands/status.js:172-182` calling `analyzeDefinitionSections()`) and `aief prompt`'s built-in Definition block (`cli/src/commands/prompt.js:225`). Because `aief prompt` embeds `aief-change` inline via `skillProcedure()` (`prompt.js:215-218`), Cursor and generic assistants receive this guidance too.
   - Accepted trade-offs already recorded in `changes/0188-definition-guidance-in-skill/evidence.md:33-42`: shorter guidance (~20 lines vs ~170 lines, no worked `Recommendation`/`Decision (human)` fenced example, no inline copy of `change.md`), and no keyword applicability gate (which had caused false negatives in Change 0092 and boilerplate false positives in Change 0094, `architecture-definition.js:39-44`, `data-definition.js:58-68`).

4. **Minor phrasing details in `adversarial-review.js` vs `aief-review/SKILL.md`:**
   - `cli/templates/skills/aief-review/SKILL.md` is strictly stronger on independence checks, diff-before-evidence ordering, and the enforced `## Review` table (ADR-047). Two small prompts from `cli/src/skills/adversarial-review.js` are not stated explicitly in `aief-review/SKILL.md`: checking cross-boundary interactions (`adversarial-review.js:42`) and naming whether each fix belongs in code, tests, spec/tasks, or evidence (`adversarial-review.js:68`). Neither is a blocker.

5. **Unused runtime machinery (`skill.js`, `skill-service.js`, `skill-context.js`, `prompt --list-skills`):**
   - None of the 4 shipped Skills enables `capabilities.deterministicExecution` (`change-context.js:18`, `adversarial-review.js:21`, `architecture-definition.js:26`, `data-definition.js:28`). `runExecution()` (`skill-service.js:162-193`) is exercised only by a synthetic test fixture (`cli/tests/skill-service.test.js:73-126`).
   - `FORBIDDEN_CAPABILITIES` (`skill.js:33`) only guards entries in `cli/src/skills/index.js`; removing the registry removes the surface it guards, while AIEF's core execution boundary remains governed by ADR-021 / ADR-038 (`docs/security-model.md:32`).
   - `prompt --list-skills` only enumerates the 4 Runtime Skills; native skills and Skill Catalog entries are already reported by `aief doctor` (`cli/src/commands/doctor.js:21-48`).
   - Scripts passing `--skill` or `--list-skills` will fail with exit 1 under `parseCommandArgs(..., { strict: true })` (`cli/src/commands/shared.js:142`) once the flags are removed — an expected 5.0 breaking change already announced in 4.4.0 (`releases/v4.4.0.md:21-22`).

---

## 4. What Must Exist Before Removal (Conditions)

All of the following conditions must be met before deleting `cli/src/skills/`, `skill.js`, `skill-service.js`, `skill-context.js`, and `prompt`'s `--skill`/`--list-skills` options:

1. **Complete the replacement for `adversarial-review` on assistants without native skills.**
   - Deliver a CLI path that produces `aief-review` instructions for Cursor and generic prompt-compatible assistants — specifically `aief prompt --review` (already identified as W6 in `changes/0186-handoff-and-independent-review/change.md:28`), pointing to the installed `aief-review/SKILL.md` when present and embedding `skillTemplate(REVIEW_SKILL)` without frontmatter when absent (mirroring `aief-change` in `cli/src/commands/prompt.js:215-218`), **or** obtain an explicit human ADR decision accepting that Cursor and generic prompt-compatible assistants have no CLI review prompt and updating `docs/assistant-workflow.md:54-55` and `docs/cli.md:198-206` accordingly.
   - *(Optional but easy while touching `aief-review/SKILL.md`: consider keeping the "cross-boundary risks" check from `adversarial-review.js:42` and an untrusted-data reminder parallel to `aief-change/SKILL.md:97`.)*

2. **Supersede ADR-019 explicitly (ADR-014 requirement).**
   - Add a new accepted ADR in `knowledge/decisions.md` that explicitly supersedes **ADR-019** (`knowledge/decisions.md:1527`), following the precedent of **ADR-048** superseding ADR-020 (`knowledge/decisions.md:7-28`), recording what replaces each of the four Skills and that the Skill Catalog (ADR-010) and native skills (ADR-039, ADR-047) remain untouched.

3. **Target AIEF 5.0 (honor the 4.4.0 deprecation window) and define removed-flag behavior.**
   - Do not ship the removal in a `4.4.x` release, since `releases/v4.4.0.md:21-22`, `cli/src/commands/shared.js:386-399`, and `docs/cli.md:55-56` promise removal in **AIEF 5.0**.
   - Decide explicitly in the removal Change whether `aief prompt --skill` / `--list-skills` in 5.0 should fail with `node:util`'s strict `Unknown option` error (`shared.js:142`) or print a targeted migration message naming the replacements (like `commandRemoved()` in `cli/src/commands/misc.js:182-185`).

4. **Remove or update all live references, tests, docs, and diagrams in the same Change.**
   - Remove the 8 Skills Runtime files (`cli/src/core/domain/skill.js`, `cli/src/core/services/skill-service.js`, `cli/src/core/services/skill-context.js`, `cli/src/skills/*.js`) and their wiring in `cli/src/commands/prompt.js` and `cli/src/commands/shared.js`, plus the stale comment in `cli/src/core/services/next-action.js:22-24`.
   - Remove the 7 unit test files (`cli/tests/skill-*.test.js`) and update `cli/tests/cli-next-change-and-runtime.test.js:114-196,236-249` (keeping a standalone `status --change` test for the 5 Change facts) and `cli/tests/retired-options.test.js:6,27-48`.
   - Update all documentation listed in §2 (`docs/workflow.md`, `docs/concepts.md` while keeping Skill Catalog docs intact, `docs/cli.md`, `docs/architecture.md`, `docs/security-model.md`, `docs/maintainer.md`, `docs/cheat-sheet.md`, `docs/configuration.md`, `README.md`).
   - Update `scripts/diagrams/generate_core_runtime.py` and `scripts/diagrams/generate_prompt_composition.py` and run `python3 scripts/diagrams/generate_all.py` so tracked SVGs/PNGs stay deterministic and `cli/tests/diagrams.test.js` passes.

5. **Obtain human approval under ADR-014.**
   - Record consensus and explicit human approval on the removal Change (with `npm test`, `npm run lint`, and `aief verify` green), keeping the Skill Catalog and `aief-change`/`aief-review` untouched.
