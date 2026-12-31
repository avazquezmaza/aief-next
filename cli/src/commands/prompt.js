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
import { ASSISTANT_FILES, hasAssistant, assistantIds, assistantConfigPath, resolveAssistant, readProjectAssistantConfig } from "../core/domain/assistant-resolver.js";
import { explain } from "../core/services/next-action.js";
import { contextText, continueText } from "../core/services/context-selector.js";
import { SKILL_TARGETS, REVIEW_SKILL, skillPath, skillProcedure } from "../core/domain/assistant-skill.js";
import {
  exists, read, section, parseArgs, printNext, resolveExplicitChange, resolveImplicitChange,
  changeType, evidenceIsPlaceholder, promptSync, warnIgnored, failRetired, changeContext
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
  if (parsed.profile !== undefined) warnIgnored("--profile");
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
  const feedbackNote = `\nWhere results belong:\n\n- Project evidence belongs in ${changeName}/${evidenceFile}${light ? ", under Verification" : ""}.\n- Feedback about AIEF or the tooling goes in your response to the user, not in the project evidence.\n`;
  // Only what must not be missed for each type; the aief-change skill has the rest.
  const task = isEnrichment ? "This is an Enrichment Change.\n\nDo not implement application code.\nDo not modify the external requirement source: it is read-only.\nHelp the human to review spec.md and to answer its open questions, never marking Human Review tasks done yourself."
    : isAnalysis ? `This is an Analysis Change.\n\nDo not modify application source code.\nAnalyze the project and complete or amend ${changeName}/${evidenceFile}.\nDo not mark ${light ? "" : "tasks.md "}items yourself unless the Change or the user explicitly asks: tell the user which tasks appear complete.`
    : isDefinition ? "This is a Definition Change (pre-implementation).\n\nDo not implement application code.\nEvery architecture or product Decision requires explicit human approval: never fill in the Decision (human) section yourself."
    : `Implement only the requested scope.\nAfter implementation, verify acceptance criteria and update ${changeName}/${evidenceFile}.`;
  const context = changeContext(changeDir, assistant);
  const continueFrom = continueText(context);
  console.log("Copy this prompt into your AI assistant:"); console.log("─".repeat(60));
  console.log(`Use AGENTS.md.${context.readPolicy ? " If it is not already in your context, read it first." : ""}\n\nWork only on:\n\n${changeName}\n\n${task}\n\n${contextText(context)}${continueFrom ? `\n${continueFrom}` : ""}${procedureBlock}${evidenceGuard}${feedbackNote}\nRespect the scope in change.md and the acceptance criteria in ${criteriaFile}.\nOnce those acceptance criteria are satisfied, stop — do not opportunistically extend scope into adjacent code or additional artifacts, even when the extra work seems clearly beneficial. Propose it as a follow-up Change instead.`); console.log("─".repeat(60));
}
// aief prompt --review (Change 0189, ADR-049): the independent review for any
// assistant. One with aief-review installed is pointed at it; the others get its text.
function reviewPrompt(changeName, assistant) {
  const installed = SKILL_TARGETS[assistant] && exists(skillPath(assistant, REVIEW_SKILL)) ? skillPath(assistant, REVIEW_SKILL) : "";
  const procedure = installed ? `Follow the aief-review skill (${installed}).` : `Review procedure (aief-review):\n\n${skillProcedure(REVIEW_SKILL).trim()}`;
  console.log("Copy this prompt into another assistant, or into a new session:"); console.log("─".repeat(60));
  console.log(`Use AGENTS.md.\n\nReview this Change independently. Do not modify its code, tests or specification:\n\n${changeName}\n\n${procedure}`); console.log("─".repeat(60));
}
