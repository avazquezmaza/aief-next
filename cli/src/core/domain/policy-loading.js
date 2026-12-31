// Would an assistant load AGENTS.md when it starts in this project (Change
// 0175)? Answered from files and project configuration, by the rules each
// vendor documents. It never runs an assistant, so it cannot prove that one
// read the policy or followed it. Read-only.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { ASSISTANTS } from "./assistants.js";
import { readSettings } from "./guardrails.js";

const POLICY = "AGENTS.md";
const CLAUDE_FILES = ["CLAUDE.md", ".claude/CLAUDE.md", "CLAUDE.local.md"];
const CLAUDE_VERSION = "2.1.277";
const CODEX_LIMIT = 32 * 1024;
// How many files deep an import may be and still load.
const IMPORT_DEPTH = { claude: 4, gemini: 5 };

function readText(file) {
  try { return fs.readFileSync(file, "utf8"); } catch { return null; }
}

function realPath(file) {
  try { return fs.realpathSync(file); } catch { return path.resolve(file); }
}

// Paths imported with `@path`. Fenced code, code spans and HTML comments do not
// count: neither Claude Code nor Gemini CLI expands an import written there.
export function importedPaths(markdown) {
  const text = String(markdown || "")
    .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n(?:[\s\S]*?^ {0,3}\1[`~]*[ \t]*\r?$|[\s\S]*)/gm, "")
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/(`+)(?!`)(?:(?!\n\s*\n)[\s\S])*?[^`]\1(?!`)/g, "");
  return [...text.matchAll(/(?:^|\s)@([^\s`]+)/g)].map((match) => match[1]);
}

// True when `file` is AGENTS.md itself (a symlink) or imports it, directly or
// through other imported files.
function reaches(file, target, depth) {
  if (realPath(file) === target) return true;
  if (depth === 0) return false;
  return importedPaths(readText(file)).some((imported) => {
    const next = path.resolve(path.dirname(file), imported.replace(/^~(?=\/)/, os.homedir()));
    return fs.existsSync(next) && reaches(next, target, depth - 1);
  });
}

// The line that imports `target` from `file`. Always with "/", also on Windows.
export function importLine(file, target, paths = path) {
  return `@${paths.relative(paths.dirname(file), target).replaceAll(paths.sep, "/")}`;
}

function mentionNote(file, label) {
  return new RegExp(POLICY.replace(".", "\\.")).test(readText(file) || "")
    ? `${label} mentions ${POLICY} but does not import it`
    : `${label} does not import ${POLICY}`;
}

const loads = (detail, notes = []) => ({ state: "loads", detail, fix: null, notes });
const loadsThrough = (file, notes) => ({ ...loads(`through ${file}`, notes), via: file });
const blocked = (detail, fix, notes = []) => ({ state: "does-not-load", detail, fix, notes });
const unknown = (detail, fix, notes = []) => ({ state: "unknown", detail, fix, notes });

// CLAUDE.md files that apply to a session started here: this directory and
// every one above it. The user's own ~/.claude/CLAUDE.md does not count.
function claudeFiles(projectDir) {
  const personal = path.join(os.homedir(), ".claude", "CLAUDE.md");
  const found = [];
  for (let dir = path.resolve(projectDir); ; dir = path.dirname(dir)) {
    for (const name of CLAUDE_FILES) {
      const file = path.join(dir, name);
      if (file !== personal && fs.existsSync(file)) found.push(file);
    }
    if (dir === path.dirname(dir)) return found;
  }
}

function claude(projectDir) {
  const files = claudeFiles(projectDir);
  if (!files.length) return loads(`read directly, because no CLAUDE.md applies here (needs Claude Code ${CLAUDE_VERSION} or later)`);
  const target = realPath(path.join(projectDir, POLICY));
  const label = (file) => path.relative(projectDir, file);
  const via = files.find((file) => reaches(file, target, IMPORT_DEPTH.claude));
  if (via) return loadsThrough(label(via));
  const own = CLAUDE_FILES.slice(0, 2).map((name) => path.join(projectDir, name)).find((file) => files.includes(file));
  const detail = `${mentionNote(own || files[0], label(own || files[0]))}, and a CLAUDE.md stops Claude Code from reading ${POLICY} directly`;
  if (!own) return blocked(detail, `create CLAUDE.md here with this line: @${POLICY}`);
  return blocked(detail, `add this line to ${label(own)}, outside any code block: ${importLine(own, path.join(projectDir, POLICY))}`);
}

function gemini(projectDir) {
  const { settings } = ASSISTANTS.gemini.guardrail;
  const notes = ["Gemini CLI uses project settings, hooks and skills only in a trusted folder; AIEF cannot confirm that this one is trusted"];
  const read = readSettings(path.join(projectDir, settings));
  const configured = read.value?.context?.fileName;
  const isName = (value) => typeof value === "string";
  const readable = configured === undefined || isName(configured) || (Array.isArray(configured) && configured.every(isName));
  const problem = read.error || (readable ? null : 'has an unexpected "context.fileName" (it must be a file name or a list of them)');
  if (problem) return unknown(`${settings} ${problem}, so its context.fileName could not be checked`, `correct ${settings}, then run aief doctor again`, notes);
  const names = [configured ?? "GEMINI.md"].flat().filter(Boolean);
  if (names.includes(POLICY)) return loads(`listed in context.fileName of ${settings}`, notes);
  const target = realPath(path.join(projectDir, POLICY));
  const present = names.filter((name) => fs.existsSync(path.join(projectDir, name)));
  const via = present.find((name) => reaches(path.join(projectDir, name), target, IMPORT_DEPTH.gemini));
  if (via) return loadsThrough(via, notes);
  if (present.length) return blocked(mentionNote(path.join(projectDir, present[0]), present[0]), `add this line to ${present[0]}, outside any code block: @${POLICY}`, notes);
  if (configured !== undefined) return blocked(`context.fileName in ${settings} does not include ${POLICY}`, `add "${POLICY}" to context.fileName in ${settings}`, notes);
  return { ...blocked("there is no GEMINI.md", `create GEMINI.md with this line: @${POLICY}`, notes), missingFile: "GEMINI.md" };
}

function codex(projectDir) {
  const notes = ["based on Codex's documentation; AIEF has not tested it with a real installation"];
  if (fs.existsSync(path.join(projectDir, ASSISTANTS.codex.instructionFile))) notes.push("Codex does not read CODEX.md; only `aief prompt codex` uses it");
  if ((readText(path.join(projectDir, "AGENTS.override.md")) || "").trim()) {
    return blocked(`AGENTS.override.md replaces ${POLICY} in this directory`, `move what you need into ${POLICY} and remove AGENTS.override.md, or repeat the policy in it`, notes);
  }
  if (Buffer.byteLength(readText(path.join(projectDir, POLICY)) || "") > CODEX_LIMIT) notes.push(`${POLICY} is over 32 KiB, Codex's default limit for project instructions; the rest may be left out`);
  return loads("read directly", notes);
}

const RULES = {
  claude,
  gemini,
  codex,
  cursor: () => loads("read directly", ["based on Cursor's documentation; AIEF has not tested it"]),
  kiro: () => loads("read directly")
};

// inspectPolicyLoading(projectDir, id) ->
//   { id, name, state: "loads" | "does-not-load" | "unknown", detail, fix, notes, via?, missingFile? }
// `via` is the file that brings AGENTS.md in, when it is not read directly.
// `missingFile` is set when creating that file is all it takes.
// Assumes AGENTS.md exists; hasPolicy() says whether it does.
export function inspectPolicyLoading(projectDir, id) {
  return { id, name: ASSISTANTS[id].name, ...RULES[id](projectDir) };
}

export function hasPolicy(projectDir) {
  return Boolean((readText(path.join(projectDir, POLICY)) || "").trim());
}
