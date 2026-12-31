// The skills AIEF ships to assistants that support them: `aief-change`, the
// procedure (ADR-039, Change 0159), and `aief-review`, the independent review
// (ADR-047, Change 0186). Read-only: where each assistant expects it, what
// the current template says, and whether an installed copy is current, an
// unmodified older AIEF version, or edited by someone. Writing lives in
// core/services/skill-installer.js.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ASSISTANTS, SKILL_ORDER } from "./assistants.js";
import { sha256, readPreviousHashes, classifyShipped } from "./shipped-file.js";

const TEMPLATE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "templates", "skills");

export const CHANGE_SKILL = "aief-change";
export const REVIEW_SKILL = "aief-review";
export const SKILL_NAMES = Object.freeze([CHANGE_SKILL, REVIEW_SKILL]);

// Where each assistant looks for aief-change; aief-review is next to it. Two
// assistants may share one path on disk (Codex and Gemini do).
export const SKILL_TARGETS = Object.freeze(Object.fromEntries(SKILL_ORDER.map((id) => [id, ASSISTANTS[id].skill])));

export const skillPath = (assistant, name) => SKILL_TARGETS[assistant].replace(CHANGE_SKILL, name);

export function skillAssistantIds() {
  return Object.keys(SKILL_TARGETS);
}

// One assistant per distinct path (the first that names it): what to install,
// refresh or report when every path is meant, so a shared file is handled once.
export function distinctSkillAssistantIds() {
  const seen = new Set();
  return skillAssistantIds().filter((id) => !seen.has(SKILL_TARGETS[id]) && seen.add(SKILL_TARGETS[id]));
}

export function skillTemplate(name = CHANGE_SKILL) {
  return fs.readFileSync(path.join(TEMPLATE_DIR, name, "SKILL.md"), "utf8");
}

function previousHashes(name = CHANGE_SKILL) {
  return readPreviousHashes(path.join(TEMPLATE_DIR, name, "previous-versions.json"));
}

// `metadata.version` from a SKILL.md frontmatter, or null.
export function skillVersion(content) {
  const frontmatter = String(content || "").match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatter) return null;
  const version = frontmatter[1].match(/^\s+version:\s*["']?([0-9][^\s"']*)/m);
  return version ? version[1] : null;
}

// The procedure without frontmatter — what `aief prompt` sends to an
// assistant that has no installed skill (ADR-039 D5).
export function skillProcedure(name = CHANGE_SKILL) {
  return skillTemplate(name).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, "");
}

// True when content is byte-identical to the current template or to any
// version AIEF shipped before: AIEF's own artifact, not a user's file.
export function isShippedSkill(content) {
  const hash = sha256(content);
  return hash === sha256(skillTemplate()) || previousHashes().has(hash);
}

// inspectSkill(projectDir, assistant, name) -> { path, state, installedVersion, currentVersion }
// state: "missing" | "current" | "shipped-older" | "modified"
export function inspectSkill(projectDir, assistant, name = CHANGE_SKILL) {
  const relative = skillPath(assistant, name);
  const file = path.join(projectDir, relative);
  const currentVersion = skillVersion(skillTemplate(name));
  const content = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  const state = classifyShipped(content, skillTemplate(name), previousHashes(name));
  return { path: relative, state, installedVersion: content === null ? null : skillVersion(content), currentVersion };
}

// Compares dotted numeric versions; a missing version counts as older.
export function isOlderVersion(installed, current) {
  if (!installed) return true;
  const a = installed.split(".").map(Number);
  const b = current.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0);
  }
  return false;
}
