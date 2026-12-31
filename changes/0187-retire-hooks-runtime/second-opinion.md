# Opinion: Removal of the Internal Hooks Runtime

## Verdict

**REMOVE WITH CONDITIONS**

---

## 1. Scope and Disambiguation

This opinion covers **only** the internal **Hooks Runtime** introduced in Change 0048 (ADR-020):

- `cli/src/core/domain/hook.js` (133 lines)
- `cli/src/hooks/index.js` (74 lines)
- `cli/src/hooks/post-verify-next-action.js` (40 lines)
- `cli/src/core/services/hook-context.js` (44 lines)
- `cli/src/core/services/hook-service.js` (211 lines)

Total: **502 lines of source** and **604 lines of dedicated unit tests** across four test files.

It does **not** cover the **assistant-side approval-guard hook** (`aief guardrails install --approval-hook` / `--assistant gemini`, ADR-041/ADR-042): `cli/templates/guardrails/aief-approval-guard.mjs`, `cli/src/core/domain/guardrails.js`, `cli/src/core/services/guardrails-installer.js`, `cli/src/commands/guardrails.js`, `cli/src/core/domain/assistants.js:23,31`, `cli/src/commands/doctor.js:84-116`, and `cli/tests/guardrails.test.js`. That subsystem has zero dependency on `cli/src/hooks` and stays untouched.

---

## 2. Application of ADR-014

ADR-014 (`knowledge/decisions.md:1754-1777`) establishes six rules:

1. **Consensus lifecycle:** `Candidate DELETE → second independent review → consensus → Approved DELETE → execution` (`knowledge/decisions.md:1760`). No artifact is removed on a single reviewer's verdict (`knowledge/decisions.md:1758`).
2. **Doubt favors KEEP** (`knowledge/decisions.md:1764-1765`).
3. **Independent second review:** built from the repository without the first reviewer's package (`knowledge/decisions.md:1766`).
4. **Positive evidence required:** zero live references, zero tests, zero contracts, zero ADR dependency, zero dependent workflows, and a complete replacement (`knowledge/decisions.md:1767`).
5. **Lack of use is never sufficient** (`knowledge/decisions.md:1768`).
6. **Prior ADR prevails until explicitly superseded** (`knowledge/decisions.md:1769`).

### Why not unconditional `REMOVE`

Unconditional `REMOVE` fails ADR-014 right now on four concrete points:

- **Active ADR dependency:** ADR-020 (`knowledge/decisions.md:1448-1498`) is `Accepted` and was **not** superseded by ADR-038 (`knowledge/decisions.md:254-257`; Change 0156 `changes/0156-define-4-0-simplification/change.md:30` explicitly kept informational Hooks).
- **No two-reviewer consensus or owner approval yet:** this document is at most one review input toward `Candidate DELETE`, not an authorized `Approved DELETE`.
- **Incomplete replacement in `verify --change`:** removing `post-verify-next-action.js` as-is drops one real readiness-aware cue from `aief verify --change <id>` (see Section 4).
- **Unresolved public CLI flag (`aief doctor --verbose`):** `printHookRegistry()` is the sole remaining behavior of `--verbose` (`cli/src/commands/doctor.js:177`), and `--verbose` has no 4.4 retirement notice (`changes/0181-notices-for-retired-options/change.md:27`).

### Why `REMOVE WITH CONDITIONS` rather than `KEEP`

There is strong **positive architectural evidence** (not merely lack of use) that the internal Hooks Runtime is structurally obsolete once the conditions below are met:

1. **Zero user-authored Hooks exist or can exist:** the registry is closed and statically imported (`cli/src/hooks/index.js:1-17`); there is no plugin loader and no `aief hooks` command (`cli/tests/cli-next-change-and-runtime.test.js:242-247`; `docs/workflow.md:108-109`).
2. **Half of the event catalog has zero subscribers:** `prompt.prepared` has had 0 registered Hooks since `prompt-skill-suggestion.js` was removed in Change 0157 (`cli/src/hooks/index.js:17,64-66`; `cli/tests/hook-registry.test.js:36-39`; `changes/0157-implement-4-0-simplification/evidence.md:20,58`). `cli/src/commands/prompt.js:226-234` runs `buildEvent` → `buildHookContext` → `evaluateEvent` → `formatHookResultsBlock` on every invocation solely to produce `""`.
3. **The sole remaining Hook is a 1-line wrapper around a service callers already use directly:** `cli/src/hooks/post-verify-next-action.js:6,34-39` delegates to `deriveNextAction({ change: context.change })` (`cli/src/core/services/next-action.js:12-20`), which `status.js` and `prompt.js` already call directly without Hook indirection (`cli/src/commands/status.js:10,129,146`; `cli/src/commands/prompt.js:16,203`). Meanwhile, `cli/src/commands/verify.js:11,37` runs a full `detectProject()` filesystem scan on every non-JSON `verify` invocation purely to populate `context.project`, which `post-verify-next-action.js` never reads.
4. **All advanced contract machinery in ADR-020 is structurally inert:**
   - `capabilities.block` / `phase: "pre"` has 0 catalog events (`cli/src/core/domain/hook.js:24-27`, `cli/src/core/services/hook-service.js:134-139`).
   - `FORBIDDEN_CAPABILITIES` (`writeFiles`, `executeCommands`, `network`) are prohibited at load time (`cli/src/core/domain/hook.js:52-55,103-107`).
   - `capabilities.invokeSkill` / `allowedSkills` has 0 registered users (`cli/src/hooks/post-verify-next-action.js:12-21`).
5. **Hard coupling to the Skills Runtime slated for 5.0 retirement:** the Hooks Runtime directly imports three Skills Runtime modules:
   - `cli/src/core/domain/hook.js:13` → `import { ID_PATTERN, VERSION_PATTERN } from "./skill.js"`
   - `cli/src/hooks/index.js:14` → `import { hasSkill } from "../skills/index.js"`
   - `cli/src/core/services/hook-service.js:19` → `import { runSkill } from "./skill-service.js"`
   - `cli/tests/hook-service.test.js:9,191-239,280-284` and `cli/tests/hook-registry.test.js:78-81` also depend on `skill-context.js`, `skill-service.js`, and `"change-context"`.
   Because the owner already accepted retiring the Skills Runtime in AIEF 5.0 (`changes/0181-notices-for-retired-options/change.md:11-12`; `cli/src/commands/shared.js:387-397`), **keeping** the Hooks Runtime into 5.0 would force refactoring it just to survive the Skills Runtime's deletion.
6. **Strategic fit:** ADR-038 (`knowledge/decisions.md:230-262`) established that AIEF is the Change contract rather than a workflow engine, and real lifecycle hooks moved to the assistant side (ADR-041/ADR-042, `knowledge/decisions.md:141-182`).

---

## 3. Complete Dependency Inventory

### A. Core Hooks Runtime files (to remove)
- `cli/src/core/domain/hook.js:1-133` — closed event catalog, capability/status vocabularies, `validateDescriptor()`.
- `cli/src/hooks/index.js:1-74` — static registry (`MODULES = [postVerifyNextAction]`), `createRegistry()`, `hasHook()`, `getHook()`, `hookIds()`, `hooksForEvent()`, `describeHook()`, `listDescriptors()`.
- `cli/src/hooks/post-verify-next-action.js:1-40` — only registered Hook (`verify.completed`).
- `cli/src/core/services/hook-context.js:1-44` — `buildEvent()`, `buildHookContext()`.
- `cli/src/core/services/hook-service.js:1-211` — `evaluateHook()`, `evaluateEvent()`, `formatHookResultsBlock()`, `describeFailingHooks()`.

### B. Live CLI callers and config
- `cli/src/commands/prompt.js:20-21,226-236` — imports Hook context/service, fires `prompt.prepared`, interpolates `${hookBlock}` (always `""`).
- `cli/src/commands/verify.js:11-13,29-50,113,153` — imports Hook context/service (and `detectProject` at line 11, used **only** at line 37 for Hook context), defines `runVerifyCompletedHooks()`, invokes it on non-JSON `verify --change` (line 113) and whole-project `verify` (line 153).
- `cli/src/commands/doctor.js:7,29-39,177` — imports `listDescriptors` from `../hooks/index.js`, defines `printHookRegistry()`, calls `if (verbose) printHookRegistry()` (line 177 — the sole effect of `--verbose`).
- `cli/src/commands/shared.js:7,185` — stale header comment mentioning "hook logging" (line 7) and flag definition `doctor: { verbose: { type: "boolean" } }` (line 185).
- `cli/src/commands/misc.js:21,25,173` — help text and usage string documenting `aief doctor [--verbose]` and that `--verbose` lists registered Hooks.
- `cli/src/core/services/next-action.js:23` — comment mentioning `verify's Hook` (no code dependency).
- `cli/eslint.config.js:16-19,73-88` — ESLint rule block targeting `files: ["src/hooks/**/*.js"]` forbidding `fs.*Sync` mutations (`no-restricted-properties`).

### C. Tests
- **4 dedicated unit test files (604 lines):**
  - `cli/tests/hook-model.test.js:1-134`
  - `cli/tests/hook-registry.test.js:1-98`
  - `cli/tests/hook-context.test.js:1-81`
  - `cli/tests/hook-service.test.js:1-291`
- **5 mixed test files with live assertions:**
  - `cli/tests/cli-next-change-and-runtime.test.js:194-247` — 6 integration tests for Hooks in `prompt`, `verify --change`, `verify`, and `aief hooks`.
  - `cli/tests/cli-skills-and-maturity.test.js:68-75` — `doctor --verbose` asserting `/Hooks:\n1 Hook\(s\) registered/`.
  - `cli/tests/architecture-fitness.test.js:84-99` — 2 ESLint fitness probes targeting `src/hooks/__probe.js`.
  - `cli/tests/cli-bootstrap-and-standards.test.js:335-337` — runs `doctor --verbose` (affected if `--verbose` is removed).
  - `cli/tests/cli-graph-and-verification.test.js:21-29,112-117` — runs `doctor --verbose` and typo check `doctor --verbos` (affected if `--verbose` is removed).

### D. Architectural decisions
- `knowledge/decisions.md:1448-1498` — **ADR-020** (Accepted, unsuperseded).
- `knowledge/decisions.md:1754-1777` — **ADR-014** (governs deletion lifecycle and conditions).

### E. Live documentation and generated diagrams
- `README.md:33,171,189`
- `docs/architecture.md:16,44,47,49,57-59,69,149,156-157,169,171,183`
- `docs/workflow.md:4,9,103-112,210`
- `docs/concepts.md:166-171`
- `docs/cheat-sheet.md:17`
- `docs/cli.md:11,20,54,68`
- `docs/getting-started.md:331`
- `docs/maintainer.md:3,16,23`
- `docs/security-model.md:33,109-110`
- Diagram generators (verified deterministically by `cli/tests/diagrams.test.js:118-151`):
  - `scripts/diagrams/generate_core_runtime.py:30,34,113` → `docs/images/core-runtime.{svg,png}`
  - `scripts/diagrams/generate_workflow_lifecycle.py:162,164,198` → `docs/images/workflow-lifecycle.{svg,png}` and `docs/images/workflow.{svg,png}`
  - `scripts/diagrams/generate_product_workflow.py:76,106` → `docs/images/product-workflow.{svg,png}`
  - `scripts/diagrams/generate_prompt_composition.py:30,127` → `docs/images/prompt-composition.{svg,png}`

*(Historical records in `docs/history/`, closed `changes/`, and past `releases/` are intentionally left untouched per `docs/maintainer.md:54-64`.)*

---

## 4. What a User Would Lose

| Surface | User-visible effect of removal |
|---|---|
| `aief prompt` | **Nothing.** `hooksForEvent("prompt.prepared")` is always `[]` (`cli/src/hooks/index.js:17,64-66`); output is byte-identical. |
| `aief verify` (whole project) | **Nothing.** `post-verify-next-action` is `not_applicable` without `changeId` (`cli/src/hooks/post-verify-next-action.js:27-28`); output is byte-identical. |
| `aief verify --json` | **Nothing.** JSON mode exits before calling `runVerifyCompletedHooks` (`cli/src/commands/verify.js:96-110,129-141`). |
| `aief verify --change <id>` | **Loses the `Hook recommendation:` block** (`cli/src/commands/verify.js:41-45`). See subtle gap below. |
| `aief doctor --verbose` | **Loses its only remaining extra section** (`Hooks: 1 Hook(s) registered...`, `cli/src/commands/doctor.js:32-39,177`). If `--verbose` is also dropped without a deprecation window, callers invoking `aief doctor --verbose` will suddenly fail with exit code 1 (`unknown option`). |
| Custom / external Hooks | **Nothing.** Users could never author or register Hooks (`cli/src/hooks/index.js:3-5`, `docs/workflow.md:108-109`). |

### The subtle replacement gap in `aief verify --change <id>`

`verifyChange()` (`cli/src/core/services/change-verifier.js:447-461`) already prints a `Next:` line via `renderReport()` (`cli/src/commands/verify.js:26`), while `post-verify-next-action` (`cli/src/hooks/post-verify-next-action.js:34-39`) prints `Hook recommendation:` via `deriveNextAction()` (`cli/src/core/services/next-action.js:12-20`). They do **not** compute the same thing:

- `verifyChange()` (`cli/src/core/services/change-verifier.js:455-458`) checks only `!report.passed`, `change.closed`, and `change.evidenceState !== "complete"`, otherwise printing `Next: aief close --yes --change <id>`.
- `deriveNextAction()` (`cli/src/core/services/next-action.js:12-20`) runs `checkChangeReadiness(change)` (`cli/src/core/services/change-verifier.js:244-273`), which additionally checks unchecked tasks in `tasks.md`, unchecked/abandoned `(human)`/`(review)` approvals in `tasks.md` and `spec.md`, Definition `Decision (human)` outcomes, unmoved Light sections, and unresolved `Blocker`/`Major` review findings.

Consequently:
- For a **closed**, **in-progress**, or **fully ready** Change, the Hook is silent or duplicates `Next:`.
- For an **open Change with complete evidence that still fails `checkChangeReadiness()`** (e.g., an unchecked task, unchecked `(human)`/`(review)` approval, or open `Blocker`/`Major` review finding), `verifyChange()` currently prints `Next: aief close --yes --change <id>` (which `close --yes` will refuse), and `post-verify-next-action` is the **only** line in `verify --change` output that points back to `aief prompt --change <id>`.
- Conversely, when `verify --change --strict` fails on a Change whose `checkChangeReadiness()` passes, `post-verify-next-action` contradicts `Result: FAIL` by recommending `aief close --yes --change <id>`.

Plainly deleting the Hook without reconciling `verifyChange()`'s `Next:` logic would silently lose that readiness-aware recommendation inside `verify --change` (even though `aief status --change <id> --next` and `aief close` still expose it elsewhere).

---

## 5. Conditions Required Before Removal

All five conditions must be satisfied before executing deletion:

1. **Complete ADR-014 consensus and owner approval:**
   - Obtain a second independent review conducted from the repository without this opinion (`knowledge/decisions.md:1760,1766`).
   - Record consensus and explicit project-owner approval (`Approved DELETE`) before deleting any file (`knowledge/decisions.md:1758,1764`).

2. **Explicitly supersede ADR-020:**
   - Record an accepted ADR in `knowledge/decisions.md` that explicitly supersedes ADR-020 (`knowledge/decisions.md:1448-1498`), satisfying ADR-014's rule that a prior architectural decision prevails until superseded (`knowledge/decisions.md:1769`).

3. **Provide a complete replacement in `verifyChange()`:**
   - Update `verifyChange()`'s `Next:` computation (`cli/src/core/services/change-verifier.js:455-458`) so that when `report.passed` and `!change.closed`, it uses `checkChangeReadiness(change)` (or `deriveNextAction({ change })`) instead of checking only `change.evidenceState !== "complete"`.
   - This eliminates both the duplicate/contradictory output and the readiness gap, leaving zero lost user capability on `aief verify --change <id>`.

4. **Decide and handle `aief doctor --verbose` explicitly:**
   - Choose and document one path for `doctor --verbose` (`cli/src/commands/doctor.js:177`, `cli/src/commands/shared.js:185`, `cli/src/commands/misc.js:21,25,173`):
     - Either **retire it in 5.0** with a prior `warnRetired` notice in 4.x (matching Change 0181's deprecation discipline for `--profile`, `--skill`, `--list-skills`, and `use-profile`, `cli/src/commands/shared.js:385-399`), or
     - **Retain `--verbose`** as a documented flag (repurposed or accepted no-op) so existing scripts/invocations do not suddenly fail with exit code 1.

5. **Execute a clean, synchronized removal (sequenced with or before 5.0 Skills Runtime removal):**
   - Delete the 5 Hooks Runtime source files (`cli/src/hooks/*`, `cli/src/core/domain/hook.js`, `cli/src/core/services/hook-context.js`, `cli/src/core/services/hook-service.js`) and 4 dedicated test files (`cli/tests/hook-{model,registry,context,service}.test.js`).
   - Remove Hook wiring from `cli/src/commands/prompt.js`, `cli/src/commands/verify.js` (including the unused `detectProject` import at line 11), and `cli/src/commands/doctor.js`, and remove the stale comments in `cli/src/commands/shared.js:7` and `cli/src/core/services/next-action.js:23`.
   - Remove the `src/hooks/**/*.js` rule block from `cli/eslint.config.js:16-19,73-88` and its two probe tests from `cli/tests/architecture-fitness.test.js:84-99`, and update the remaining mixed test files (`cli-next-change-and-runtime.test.js`, `cli-skills-and-maturity.test.js`, and—depending on Condition 4—`cli-bootstrap-and-standards.test.js` and `cli-graph-and-verification.test.js`).
   - Update all 9 live docs and 4 diagram generators listed in Section 3E, regenerate diagrams via `python3 scripts/diagrams/generate_all.py`, and verify green runs of `npm test`, `npm run lint`, `node --test cli/tests/diagrams.test.js`, and `node cli/bin/aief.js verify`.
   - Sequence this removal **with or before** the 5.0 Skills Runtime removal (`cli/src/skills/`, `skill.js`, `skill-service.js`) so the Hooks Runtime's imports from Skills (`hook.js:13`, `hooks/index.js:14`, `hook-service.js:19`) do not require throwaway interim refactoring.
