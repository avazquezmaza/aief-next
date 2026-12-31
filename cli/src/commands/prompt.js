// Command handler: prompt (modularization, ninth and final slice). The
// largest handler; self-contained relative to every other command group —
// confirmed by grep. Fixes a real latent bug this modularization effort
// introduced in its fourth slice: prompt() calls promptSync() for its own
// ambiguous-assistant TTY choice, but promptSync() had been moved to
// bootstrap.js (unexported) without anything importing it here — a
// ReferenceError no test exercised (it requires a TTY and 2+ ambiguous
// assistant files). Fixed by promoting promptSync() to commands/shared.js
// (it already had two real consumers: bootstrap's SDD-provider choice, and
// this file's own assistant choice) rather than duplicating it.
import fs from "node:fs";
import path from "node:path";
import tty from "node:tty";
import { detectProject, recommendSkills } from "../detect.js";
import { ASSISTANT_FILES, hasAssistant, assistantIds, assistantConfigPath, resolveAssistant, readProjectAssistantConfig } from "../core/domain/assistant-resolver.js";
import { explain } from "../core/services/next-action.js";
import { SKILL_TARGETS, REVIEW_SKILL, skillPath, skillProcedure } from "../core/domain/assistant-skill.js";
import {
  exists, read, section, parseArgs, printNext, resolveExplicitChange, resolveImplicitChange,
  changeType, evidenceIsPlaceholder, listStandards, promptSync, warnRetired, failRetired
} from "./shared.js";

// `aief prompt --set-assistant/--show-assistant/--clear-assistant` (Change
// 0061) manage knowledge/assistant.json — the only writes this file
// performs, and each is an explicit, separately-named flag (never implied
// by plain `aief prompt`). Kept next to prompt() rather than as a new
// command verb: ADR-013 requires every AIEF 3.1 Change to name what it
// removes/merges, and this Change removes nothing — it only fixes an
// existing asymmetry in prompt()'s own resolution — so it extends the
// existing surface instead of adding one (see ADR-031).
function setAssistantPreference(requested) {
  section("AIEF Assistant"); console.log("Purpose: persist the project's default assistant to knowledge/assistant.json. This writes a file.\n");
  if (requested === true || !String(requested || "").trim()) {
    console.error(`--set-assistant requires a value.\n\nKnown assistants:\n\n${assistantIds().map((a) => `- ${a}`).join("\n")}\n\nExample: aief prompt --set-assistant claude`);
    process.exitCode = 1;
    return;
  }
  const id = String(requested).toLowerCase();
  if (!hasAssistant(id)) {
    console.error(`Unknown assistant "${requested}".\n\nKnown assistants:\n\n${assistantIds().map((a) => `- ${a}`).join("\n")}`);
    process.exitCode = 1;
    return;
  }
  const configPath = assistantConfigPath(process.cwd());
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, `${JSON.stringify({ defaultAssistant: id, updatedAt: new Date().toISOString(), configuredBy: "aief prompt --set-assistant" }, null, 2)}\n`, "utf8");
  console.log(`Saved: knowledge/assistant.json now sets the default assistant to "${id}".`);
  printNext("aief prompt (uses the saved preference automatically)");
}
function clearAssistantPreference() {
  section("AIEF Assistant"); console.log("Purpose: remove the project's saved default assistant from knowledge/assistant.json. This writes (deletes) a file.\n");
  const configPath = assistantConfigPath(process.cwd());
  if (!fs.existsSync(configPath)) { console.log("knowledge/assistant.json does not exist — nothing to clear."); return; }
  fs.rmSync(configPath);
  console.log("Removed: knowledge/assistant.json. Future runs fall back to AIEF_ASSISTANT, passive detection, or an interactive prompt.");
}
function showAssistantPreference() {
  section("AIEF Assistant"); console.log("Purpose: show the configured preference, the resolved assistant, and where it came from. Writes nothing.\n");
  const projectCwd = process.cwd();
  const projectConfig = readProjectAssistantConfig(projectCwd);
  console.log(`Configured preference (knowledge/assistant.json): ${projectConfig ? (projectConfig.error ? `invalid — ${projectConfig.error}` : projectConfig.assistantId) : "not set"}`);
  const envRaw = typeof process.env.AIEF_ASSISTANT === "string" ? process.env.AIEF_ASSISTANT.trim().toLowerCase() : "";
  const resolution = resolveAssistant({ env: envRaw || undefined, cwd: projectCwd });
  if (resolution.error) { console.log(`Resolved assistant: none — ${resolution.error}`); process.exitCode = 1; return; }
  if (resolution.source === "ambiguous") { console.log(`Resolved assistant: ambiguous — multiple native files detected (${resolution.ambiguous.join(", ")}); aief prompt will ask interactively or fail in non-interactive shells.`); return; }
  if (resolution.source === "none") { console.log("Resolved assistant: none — no override, AIEF_ASSISTANT, saved preference, or native assistant file found; aief prompt uses a generic, AGENTS.md-only prompt."); return; }
  const sourceLabel = { env: "AIEF_ASSISTANT (local, not versioned)", "project-config": "knowledge/assistant.json (project preference)", detected: "passive detection (native file present)" }[resolution.source] || resolution.source;
  console.log(`Resolved assistant: ${resolution.assistantId} (source: ${sourceLabel})`);
}
export function prompt(args) {
  // Before parsing, so that `--skill` without an id also gets the removal message.
  const skillAt = args.findIndex((arg) => arg === "--skill" || arg.startsWith("--skill="));
  if (skillAt !== -1) {
    const id = args[skillAt] === "--skill" ? args[skillAt + 1] || "" : args[skillAt].slice("--skill=".length);
    return failRetired(`--skill ${id.startsWith("-") ? "" : id}`.trim());
  }
  const parsed = parseArgs("prompt", args);
  if (!parsed) return;
  const profile = typeof parsed.profile === "string" ? parsed.profile : "developer";
  if (parsed.profile !== undefined) warnRetired("--profile");
  if (parsed["list-skills"] === true) return failRetired("--list-skills");
  if (parsed["set-assistant"] !== undefined) return setAssistantPreference(typeof parsed["set-assistant"] === "string" ? parsed["set-assistant"] : "");
  if (parsed["clear-assistant"] === true) return clearAssistantPreference();
  if (parsed["show-assistant"] === true) return showAssistantPreference();
  // Assistant selection: positional (aief prompt gemini) or --assistant; the
  // explicit flag wins when both are given. Unknown values are a hard error —
  // never a silent fallback. This branch is unchanged from before Change
  // 0061 — an explicit override always wins, full stop.
  const requested = typeof parsed.assistant === "string" ? parsed.assistant : (parsed._[0] || "");
  let assistant = requested.toLowerCase();
  if (requested && !hasAssistant(assistant)) {
    console.error(`Unknown assistant "${requested}".\n\nKnown assistants:\n\n${assistantIds().map((a) => `- ${a}`).join("\n")}\n\nIf you meant a role, say it in your request to the assistant.`);
    process.exitCode = 1;
    return;
  }
  // Change 0112: an assistant with no native file present gets the generic,
  // AGENTS.md-only prompt — never another assistant's file (previously this
  // silently substituted CLAUDE.md when it existed, which docs/cli.md never
  // actually documented and which would have been flatly wrong for Kiro).
  if (assistant && parsed.review !== true && !exists(ASSISTANT_FILES[assistant])) console.warn(`Note: ${ASSISTANT_FILES[assistant]} not found in this project; using the generic, AGENTS.md-only prompt instead.`);
  // Change 0061: with no explicit override, resolve symmetrically through
  // AIEF_ASSISTANT -> knowledge/assistant.json -> passive detection (every
  // registered assistant's native file checked the same way — no assistant
  // gets a structural advantage). Only when 2+ native files are found and
  // neither an env var nor a saved preference disambiguates them does this
  // reach the TTY/non-interactive branch below (AR-R5/AR-R6). Zero files
  // found is not an error — it is the existing, valid generic-prompt case.
  let resolutionNote = "";
  if (!requested) {
    const envRaw = typeof process.env.AIEF_ASSISTANT === "string" ? process.env.AIEF_ASSISTANT.trim().toLowerCase() : "";
    const resolution = resolveAssistant({ env: envRaw || undefined, cwd: process.cwd() });
    if (resolution.error) {
      console.error(`Could not resolve an assistant: ${resolution.error}\n\nFix this with:\n\n- AIEF_ASSISTANT=<name> aief prompt\n- aief prompt --set-assistant <name>\n- aief prompt <name>`);
      process.exitCode = 1;
      return;
    }
    if (resolution.source === "ambiguous") {
      // Not process.stdin.isTTY: touching process.stdin makes Node switch the
      // terminal to non-blocking mode, and promptSync() then fails with EAGAIN
      // before the user can type (Change 0176).
      if (tty.isatty(0)) {
        const choices = resolution.ambiguous;
        console.log(`Multiple assistant files detected: ${choices.join(", ")}.`);
        const answer = promptSync(`Which one should this prompt target — ${choices.join("/")}? `).toLowerCase();
        if (!choices.includes(answer)) {
          console.error(`No valid selection made among: ${choices.join(", ")}.`);
          process.exitCode = 1;
          return;
        }
        assistant = answer;
        resolutionNote = `\nNote: "${assistant}" was chosen interactively for this run only — nothing was saved. Run "aief prompt --set-assistant ${assistant}" to persist it.\n`;
      } else {
        console.error(`Multiple assistant files detected (${resolution.ambiguous.join(", ")}) and no interactive terminal to choose.\n\nResolve this by:\n\n- aief prompt <name>\n- AIEF_ASSISTANT=<name> aief prompt\n- aief prompt --set-assistant <name>`);
        process.exitCode = 1;
        return;
      }
    } else {
      assistant = resolution.assistantId || "";
    }
  }
  // Change 0112: no cross-assistant fallback — an assistant with no native
  // file present gets no assistant-file line at all (generic, AGENTS.md-only
  // prompt), matching the warning above and docs/cli.md's documented
  // behavior for every registered assistant, not just the ones that predate
  // this fix.
  const assistantFile = ASSISTANT_FILES[assistant] && exists(ASSISTANT_FILES[assistant]) ? ASSISTANT_FILES[assistant] : "";
  section("AIEF Prompt"); console.log(`Purpose: generate a ready-to-paste prompt for your AI assistant. Writes nothing.\n${resolutionNote}`);
  // Shared selection: composing a prompt for the wrong Change is a mutation of
  // the workflow in practice, so with multiple open Changes the selection must
  // be explicit — never the chronologically latest one by accident.
  const changeDir = typeof parsed.change === "string"
    ? resolveExplicitChange(parsed.change)
    : resolveImplicitChange(`aief prompt${assistant ? ` ${assistant}` : ""}${parsed.review === true ? " --review" : ""}`);
  if (!changeDir) { printNext("aief status (list open Changes)", "aief new-change <name>", "aief analyze"); return; }
  const changeName = path.relative(process.cwd(), changeDir);
  if (parsed.review === true) return reviewPrompt(changeName, assistant);
  // CRLF/LF tolerant, via the shared changeType() helper — a Change written on
  // Windows must still be recognized as Analysis/Enrichment.
  const type = changeType(changeDir);
  const isAnalysis = type === "analysis";
  const isEnrichment = type === "enrichment";
  const isDefinition = type === "definition";
  const standards = listStandards();
  const project = detectProject();
  // Change 0072: a builtin recommended only from a "weak" (keyword-in-doc)
  // signal is tagged — the one place this reasoning reaches an assistant.
  const skills = recommendSkills(project).map((s) => ({ ...s, tag: s.confidence === "weak" ? " (weak signal — confirm before relying on this)" : "" }));
  const { change: promptChange } = explain(changeDir);
  // A Light Change (ADR-045) holds its criteria and verification in change.md.
  const light = promptChange.light;
  const criteriaFile = light ? "change.md" : "spec.md";
  const evidenceFile = light ? "change.md" : "evidence.md";
  // Re-run guardrail: derived from files, no hidden state. Empty or template
  // ("Pending.") evidence is the normal fresh case and gets no warning.
  const evidenceContent = read(path.join(changeDir, evidenceFile));
  const hasRealEvidence = light ? promptChange.evidenceState === "complete" : evidenceContent.trim().length > 0 && !evidenceIsPlaceholder(changeDir);
  const evidenceGuard = hasRealEvidence ? `\n${light ? "Verification in change.md" : "evidence.md"} already exists and has real content:\n\n- Do not overwrite it blindly.\n- Review and amend only if needed; preserve existing validated evidence.\n- If no changes are needed, report that the evidence was re-verified.\n` : "";
  // ADR-039 D5: an assistant with an installed aief-change skill is pointed
  // at it (Gemini too since Change 0163); any other assistant (Cursor,
  // generic, or a skill-capable one without the file) gets the procedure in
  // the prompt itself, since AGENTS.md no longer carries it.
  const installedSkill = SKILL_TARGETS[assistant] && exists(SKILL_TARGETS[assistant]) ? SKILL_TARGETS[assistant] : "";
  const procedureBlock = installedSkill
    ? `\nFollow the aief-change skill (${installedSkill}) for the Change procedure.\n`
    : `\nChange procedure (aief-change):\n\n${skillProcedure().trim()}\n`;
  const feedbackNote = `\nWhere results belong:\n\n- Project evidence belongs in ${changeName}/${evidenceFile}${light ? ", under Verification" : ""}.\n- Feedback about AIEF or the tooling goes in your response to the user, not in the project evidence, unless the Change explicitly asks for a separate feedback file.\n`;
  const standardsBlock = standards.length ? `\nProject standards to follow:\n\n${standards.map((file) => `- knowledge/standards/${file}`).join("\n")}\n` : "";
  const skillsBlock = skills.length ? `\nRecommended Skills — contextual knowledge for this project (included as context, not executed):\n\n${skills.map((s) => s.promptContext
    ? `- ${s.name || s.id}${s.tag || ""}: ${s.promptContext}${(s.commonRisks || []).length ? `\n  Watch out for: ${s.commonRisks.join("; ")}.` : ""}`
    : `- ${s.name || s.id}${s.tag || ""}: recommended for this project, but it has no operational content yet — treat it as a topic to keep in mind.`).join("\n")}\n` : "";
  console.log("Copy this prompt into your AI assistant:"); console.log("─".repeat(60));
  console.log(`Use AGENTS.md.\n\nAct as the ${profile} profile.\n\nWork only on:\n\n${changeName}\n\nRead these files first:\n\n- ${changeName}/change.md\n${light ? "" : `- ${changeName}/spec.md\n- ${changeName}/tasks.md\n`}${assistantFile ? `- ${assistantFile}` : ""}\n${exists("README.md") ? "- README.md" : ""}\n${exists("knowledge/skills.md") ? "- knowledge/skills.md" : ""}\n${standardsBlock}${skillsBlock}${procedureBlock}${evidenceGuard}${feedbackNote}\nRespect the scope in change.md and the acceptance criteria in ${criteriaFile}.\nOnce those acceptance criteria are satisfied, stop — do not opportunistically extend scope into adjacent code or additional artifacts, even when the extra work seems clearly beneficial. Propose it as a follow-up Change instead.\n\n${isEnrichment ? `This is an Enrichment Change (Requirement Source: see change.md).\n\nDo not implement application code.\nDo not modify the external requirement source — it is read-only.\nThis Change Requires Human Review before implementation. Help the human by:\n\n- reviewing the Normalized Requirement and [H]/[I]/[S] classification in spec.md;\n- answering or refining Open Questions;\n- never marking Human Review tasks done yourself — only a human clears them.\n` : isAnalysis ? `This is an Analysis Change.\n\nDo not modify application source code.\nAnalyze the project and complete or amend:\n\n- ${changeName}/evidence.md\n\nDo not mark tasks.md items yourself unless the Change or the user explicitly asks — instead, tell the user which tasks appear complete.\n` : isDefinition ? `This is a Definition Change (pre-implementation).\n\nDo not implement application code.\nResolve project-definition questions in change.md: Context, Business/Product Constraints, Known Requirements, Assumptions, Open Questions, Decisions Required.\nExplain options and trade-offs in Options Considered; write a Recommendation only when evidence supports one.\nEvery architecture or product Decision requires explicit human approval — never fill in the Decision (human) section yourself, and never mark a task under "Human Approval" done yourself.\nOnce a decision is approved, record it in knowledge/decisions.md and update Implementation Prerequisites / Follow-up Changes.\n\nWhen an item in a bullet list is not simply known or missing, mark it explicitly at the end of the line — never leave the reader to infer this from prose:\n\n- "(decision required)" — a real choice exists and needs a Recommendation.\n- "(ambiguous)" — the requirement/answer is genuinely unclear, not just undecided.\n- "(deferred)" — intentionally left for the implementation Change, not for this one.\n- "(human)" — needs explicit human approval before it counts as decided (same convention as tasks.md).\n\n\`aief status --change ${changeName}\` reports Definition readiness (known/missing sections, and every marked item) derived only from these markers — it never invents a category from prose.\n` : `Implement only the requested scope.\nAfter implementation, verify acceptance criteria and update ${changeName}/${evidenceFile}.\n`}`); console.log("─".repeat(60));
}
// aief prompt --review (Change 0189, ADR-049): the independent review for any
// assistant. One with aief-review installed is pointed at it; the others get its text.
function reviewPrompt(changeName, assistant) {
  const installed = SKILL_TARGETS[assistant] && exists(skillPath(assistant, REVIEW_SKILL)) ? skillPath(assistant, REVIEW_SKILL) : "";
  const procedure = installed ? `Follow the aief-review skill (${installed}).` : `Review procedure (aief-review):\n\n${skillProcedure(REVIEW_SKILL).trim()}`;
  console.log("Copy this prompt into another assistant, or into a new session:"); console.log("─".repeat(60));
  console.log(`Use AGENTS.md.\n\nReview this Change independently. Do not modify its code, tests or specification:\n\n${changeName}\n\n${procedure}`); console.log("─".repeat(60));
}
