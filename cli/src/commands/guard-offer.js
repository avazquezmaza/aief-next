// `aief bootstrap` offers the approval guard (ADR-052, Change 0193). It asks
// last, when everything else is already written, so an interrupted question
// leaves a complete project. Without a yes, nothing is installed.
import fs from "node:fs";
import path from "node:path";
import tty from "node:tty";
import { ASSISTANTS } from "../core/domain/assistants.js";
import { GUARDRAIL_ASSISTANTS, inspectHook, isHookRegistered, readSettings } from "../core/domain/guardrails.js";
import { installGuardrails } from "../core/services/guardrails-installer.js";
import { printGuardResult } from "./guardrails.js";
import { promptSync } from "./shared.js";

// Both ends must be a terminal: with the output in a file, nobody sees the
// question. A CI job never waits. Never process.stdin.isTTY (Change 0176).
const canAsk = () => tty.isatty(0) && tty.isatty(1) && !process.env.CI;

const installCommand = (id) => `aief guardrails install --approval-hook${id === GUARDRAIL_ASSISTANTS[0] ? "" : ` --assistant ${id}`}`;

// A guard that is half installed is not offered again: `aief doctor` says what is missing.
function isAbsent(projectDir, id) {
  const { hook, settings, localSettings, event } = ASSISTANTS[id].guardrail;
  if (inspectHook(projectDir, hook) !== "missing") return false;
  return ![settings, localSettings].filter(Boolean).some((file) => {
    const read = readSettings(path.join(projectDir, file));
    return read.value && isHookRegistered(read.value, event);
  });
}

// The chosen assistant; without one, each assistant that the project uses. That
// includes Claude Code, because bootstrap has just installed its skills.
function candidates(assistant, projectDir) {
  const uses = ({ instructionFile, guardrail }) => [instructionFile, path.dirname(guardrail.settings)].some((name) => fs.existsSync(path.join(projectDir, name)));
  return GUARDRAIL_ASSISTANTS.filter((id) => (assistant ? id === assistant : uses(ASSISTANTS[id])) && isAbsent(projectDir, id));
}

export function offerApprovalGuard(assistant, projectDir) {
  if (!canAsk()) return;
  const ids = candidates(assistant, projectDir);
  if (!ids.length) return;
  console.log(`\nOptional: the approval guard for ${ids.map((id) => ASSISTANTS[id].name).join(" and ")}.\nIt refuses an assistant's edit that checks a (human) or (review) box, so that only you do it.\nIt writes:`);
  for (const id of ids) console.log(`  ${ASSISTANTS[id].guardrail.hook}\n  ${ASSISTANTS[id].guardrail.settings} (adds one hook, keeps the rest)`);
  const answer = promptSync("Install it? [y/N]: ").toLowerCase();
  if (answer !== "y" && answer !== "yes") {
    console.log(`\n○ Approval guard not installed. To add it later: ${ids.map(installCommand).join("; ")}`);
    return;
  }
  for (const id of ids) {
    console.log("");
    const result = installGuardrails(projectDir, { approvalHook: true, assistant: id, credentials: false });
    if (result.error) console.log(`! Approval guard not installed: ${result.error}. Then run: ${installCommand(id)}`);
    else printGuardResult(result, id);
  }
}
