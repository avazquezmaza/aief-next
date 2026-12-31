// Command handler: new-change (modularization, third slice). Zero
// dependency on any other command handler — only the shared kernel.
import path from "node:path";
import { CHANGE_TYPES, normalizeChangeType } from "../core/domain/change.js";
import { parseArgs, createChange, printNext, CHANGE_DEPTHS } from "./shared.js";

// Change 0164: `--type` goes through the same closed list `## Type` uses
// (case, accents and aliases ignored), and is refused before any branch or
// file exists when it is unknown. Enrichment has its own command, since its
// Change needs a Requirement Source this scaffold does not have.
function resolveType(raw) {
  if (raw === undefined) return { type: "general" };
  const { type, recognized } = normalizeChangeType(raw);
  if (type === "enrichment") return { error: "--type enrichment: create an Enrichment Change with aief enrich --file <source> instead." };
  if (!type || !recognized) return { error: `--type: unknown type "${raw}". Valid types: ${CHANGE_TYPES.filter((t) => t !== "enrichment").join(", ")}.` };
  return { type };
}

// `--depth` (ADR-046): how much a Change documents. Analysis and Definition
// Changes have their own files and approvals, so only normal applies to them.
function resolveDepth(raw = "normal", type) {
  const depth = raw.toLowerCase();
  if (!Object.hasOwn(CHANGE_DEPTHS, depth)) return { error: `--depth: unknown depth "${raw}". Valid depths: ${Object.keys(CHANGE_DEPTHS).join(", ")}.` };
  if (depth !== "normal" && (type === "analysis" || type === "definition")) return { error: `--depth ${depth} does not apply to --type ${type}: it has its own files.` };
  return { depth };
}

const FILES_TO_EDIT = { light: "change.md", normal: "change.md and spec.md", full: "change.md, spec.md and design.md" };

export function newChange(args) {
  const parsed = parseArgs("new-change", args); if (!parsed) return;
  const resolved = resolveType(parsed.type);
  if (resolved.error) { console.error(resolved.error); process.exitCode = 1; return; }
  const { depth, error } = resolveDepth(parsed.depth, resolved.type);
  if (error) { console.error(error); process.exitCode = 1; return; }
  const dir = createChange(parsed._.join(" "), { type: resolved.type, depth, noBranch: parsed["no-branch"], dependsOn: parsed["depends-on"] });
  if (dir) printNext(`edit ${FILES_TO_EDIT[depth]}`, `aief prompt --change ${path.basename(dir)}`);
}
