// The Change domain model. A Change is fully derived from its files —
// change.md, spec.md, tasks.md and evidence.md, or change.md alone when it is
// Light (ADR-045) — with no hidden state, matching ADR-009. loadChange() is a minimal loader, not a repository: it reads one
// Change directory and returns a plain object with its raw file contents plus
// the small set of derived flags every verification rule actually needs
// (missing/empty files, closed, type, evidence-placeholder, open task count).
// It does not abstract the filesystem in general — cli.js still owns
// cwd()/exists()/getChangeDirs()/nextChangeId() for everything else.
import fs from "node:fs";
import path from "node:path";
import { findSection } from "./markdown-sections.js";

export const CHANGE_FILES = ["change.md", "spec.md", "tasks.md", "evidence.md"];

// ---------------------------------------------------------------------------
// Status parsing (Flux Portal dogfooding finding F1).
//
// The previous rule (`/^##\s*status\s*\n+\s*closed/im`) recognised only the
// exact string `aief close` itself writes, so it was a round-trip check on our
// own output rather than a reader of Markdown. Against a real repository whose
// 13 Changes were all explicitly closed, it returned false for 13 of 13 — and
// said nothing. A wrong answer given confidently is worse than no answer.
//
// The model is therefore: find a *declaration* (a label that means "here is the
// status"), read its value tolerantly, and — when a status is declared but not
// interpretable — return "unknown" so the caller can fail loudly. `unknown` is
// a parse outcome, never a Change state: it never appears in a change.md.
// ---------------------------------------------------------------------------

// Tokens whose meaning we are willing to assert. Deliberately small.
// "COMPLETE" and "PASS" are absent on purpose: Flux Portal wrote both meaning
// "done", and guessing that intent is how a parser starts lying. They land in
// `unknown`, which asks the author to say CLOSED in change.md by hand —
// `aief close` rejects an unreadable status too (Change 0171, R5).
const CLOSED_TOKENS = new Set(["CLOSED"]);
const OPEN_TOKENS = new Set([
  "OPEN", "PROPOSED", "DRAFT", "IN PROGRESS", "IN-PROGRESS", "WIP", "PENDING", "ACTIVE", "TODO"
]);

// A declaration is `## Status` (value = next non-empty line) or an *unqualified*
// `Status:` label, optionally wrapped in emphasis/blockquote. The colon must
// follow `Status` immediately: that single rule rejects every real decoy Flux
// contained — `Status (orig): PASS` (a preserved historical status),
// `Status confirmed by ...`, `*Status field added ...* ` — without a denylist.
const STATUS_HEADING = /^[ \t]*#{2,3}[ \t]*status[ \t]*$/i;
const STATUS_INLINE = /^[ \t]*>?[ \t]*(?:\*\*|__|\*|_)?status(?:\*\*|__|\*|_)?[ \t]*:[ \t]*(.+)$/i;

// Keep only the leading token: "CLOSED (2026-07-11; note)" -> "CLOSED",
// "CLOSED · ARCHIVED (...)" -> "CLOSED", "IN PROGRESS (2026-07-16)." ->
// "IN PROGRESS". Emphasis is stripped first so `**CLOSED**` reads as CLOSED.
function normalizeStatusValue(raw) {
  let value = String(raw || "").trim();
  value = value.replace(/^>+[ \t]*/, "");
  value = value.replace(/[*_`]+/g, " ");
  const cut = value.split(/[(·•—–;,.:]|\s-\s/)[0];
  return cut.replace(/\s+/g, " ").trim().toUpperCase();
}

function classifyStatusToken(token) {
  if (!token) return "unknown";
  if (CLOSED_TOKENS.has(token)) return "closed";
  if (OPEN_TOKENS.has(token)) return "open";
  return "unknown";
}

// Every status declaration in the file, in document order.
function statusDeclarations(changeMd) {
  const lines = String(changeMd || "").split(/\r?\n/);
  const found = [];
  for (let i = 0; i < lines.length; i++) {
    const inline = lines[i].match(STATUS_INLINE);
    if (inline) { found.push({ raw: inline[1].trim(), source: "inline" }); continue; }
    if (STATUS_HEADING.test(lines[i])) {
      const next = lines.slice(i + 1).find((l) => l.trim());
      if (next) found.push({ raw: next.trim(), source: "heading" });
    }
  }
  return found;
}

// parseChangeStatus -> { state: "closed" | "open" | "unknown", token, raw, declarations }
//   - no declaration        -> "open" (NOT an error: AIEF's own 0001-0012 have none)
//   - declared, understood  -> "closed" / "open"
//   - declared, not understood, or two declarations that disagree -> "unknown"
//     ("first wins" is exactly the confident guess this finding is about)
export function parseChangeStatus(changeMd) {
  const declarations = statusDeclarations(changeMd).map((d) => {
    const token = normalizeStatusValue(d.raw);
    return { ...d, token, state: classifyStatusToken(token) };
  });
  if (!declarations.length) return { state: "open", token: "", raw: "", declarations };
  const states = new Set(declarations.map((d) => d.state));
  const first = declarations[0];
  if (states.size > 1 || states.has("unknown")) {
    return { state: "unknown", token: first.token, raw: first.raw, declarations };
  }
  return { state: first.state, token: first.token, raw: first.raw, declarations };
}

// A Change is closed when its change.md declares a status that reads as CLOSED.
// Kept as the name every existing caller already imports; the rule now lives in
// parseChangeStatus. An `unknown` status is deliberately NOT closed — and the
// verifier reports it as an error rather than letting it pass as "open".
export function isClosedContent(changeMd) {
  return parseChangeStatus(changeMd).state === "closed";
}

// Marking a Change Closed (Change 0171).
//
// `close` used to patch change.md with a regex of its own, unrelated to the
// parser above: beside an inline or H3 declaration it appended a second one
// (two disagreeing declarations read as unknown), and after a valueless
// `## Status` it overwrote the next line, deleting the heading that followed.
// The writer is now the inverse of the reader: every declaration the parser
// recognises is rewritten in place, so the result reads `closed` and no other
// line changes. Pure — no I/O, no clock: the caller passes the date.

// Any Markdown heading, at any level: used to tell a valueless `## Status`
// apart from one followed by real content.
const ANY_HEADING = /^[ \t]*#{1,6}[ \t]/;

// markClosedContent(changeMd, "2026-07-11") -> the same document, closed.
export function markClosedContent(changeMd, date) {
  const stamp = `Closed (${date})`;
  const text = String(changeMd || "");
  // Rewriting one value must not silently convert every line ending in the
  // file: rejoin with whatever the document already used.
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/);
  const out = [];
  let rewrote = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const inline = line.match(STATUS_INLINE);
    if (inline) {
      // Replace only the value, keeping the prefix (`>`, opening emphasis).
      // A marker that CLOSED the value (`> **Status: OPEN**`) is kept too:
      // dropping it would leave the prefix's `**` unbalanced, which is a
      // shape change R2 does not allow.
      const value = inline[1];
      const closer = (value.match(/(\*\*|__|\*|_)\s*$/) || [])[1] || "";
      out.push(line.slice(0, line.length - value.length) + stamp + closer);
      rewrote = true;
      continue;
    }
    if (STATUS_HEADING.test(line)) {
      // The value the parser reads is the next non-empty line — unless that is
      // itself a heading, in which case there is nothing to replace and it
      // must survive (R4).
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const hasValue = j < lines.length && !ANY_HEADING.test(lines[j]);
      out.push(line, "", stamp);
      if (hasValue) j++; // the old value line is replaced, not preserved
      else out.push(""); // valueless: keep a blank line before what follows
      i = j - 1;
      rewrote = true;
      continue;
    }
    out.push(line);
  }
  if (rewrote) return out.join(eol);
  // No declaration anywhere (AIEF's own 0001-0012 have none): append one.
  const base = text.replace(/\s*$/, "");
  return `${base ? `${base}${eol}${eol}` : ""}## Status${eol}${eol}${stamp}${eol}`;
}

// Single source of truth for a Change's declared `## Type` (Analysis,
// Enrichment, General, ...) — CRLF-tolerant.
// `## Type` is a closed list (Change 0161). The first word decides, case
// and accents ignored, so "General (consolidation)" is general and
// "Definición" is definition. Only analysis, definition and enrichment
// change what AIEF does; the others are labels. An unknown value behaves as
// general and `verify --strict` names it.
export const CHANGE_TYPES = ["general", "analysis", "definition", "enrichment", "fix", "feature", "documentation"];
const TYPE_ALIASES = {
  definicion: "definition",
  analisis: "analysis",
  enriquecimiento: "enrichment",
  correccion: "fix", arreglo: "fix", bugfix: "fix",
  funcionalidad: "feature",
  documentacion: "documentation", docs: "documentation",
  implementation: "general", implementacion: "general"
};

function rawTypeFromContent(changeMd) {
  const match = String(changeMd || "").match(/^##\s*type\s*(?:\r?\n)+\s*([^\r\n]+)/im);
  return match ? match[1].trim() : "";
}

// normalizeChangeType("Definición") -> { type: "definition", recognized: true }
export function normalizeChangeType(raw) {
  const first = String(raw || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/^[a-z]+/);
  if (!first) return { type: "", recognized: !raw };
  const word = first[0];
  if (CHANGE_TYPES.includes(word)) return { type: word, recognized: true };
  if (TYPE_ALIASES[word]) return { type: TYPE_ALIASES[word], recognized: true };
  return { type: word, recognized: false };
}

export function changeTypeFromContent(changeMd) {
  return normalizeChangeType(rawTypeFromContent(changeMd)).type;
}

// The `## Type` text as written, and whether it is in the closed list.
export function changeTypeInfo(changeMd) {
  const raw = rawTypeFromContent(changeMd);
  return { raw, ...normalizeChangeType(raw) };
}

// ---------------------------------------------------------------------------
// Evidence classification (Flux Portal dogfooding finding F3).
//
// The previous rule fired at ">= 3 Pending. lines" regardless of surrounding
// content, so a 688-line evidence.md carrying three residual "Pending." markers
// was reported as an untouched template — and `close` was blocked on evidence
// that was demonstrably complete. It asked "are there placeholders?" when the
// real question is "do placeholders DOMINATE?". Any absolute count is wrong at
// some document size; a ratio scales.
// ---------------------------------------------------------------------------

// Lines that carry real evidence: not blank, not a heading, not a blockquote
// (templates and banners use those), and not the literal placeholder.
function evidenceLineCounts(evidenceMd) {
  let pending = 0;
  let substantive = 0;
  for (const line of String(evidenceMd || "").split(/\r?\n/)) {
    const text = line.trim();
    if (!text) continue;
    if (/^Pending\.$/.test(text)) { pending++; continue; }
    if (/^#{1,6}\s/.test(text)) continue;
    if (/^>/.test(text)) continue;
    substantive++;
  }
  return { pending, substantive };
}

// classifyEvidence -> "placeholder" | "partial" | "complete"
//   placeholder : the untouched template — placeholders, no real content.
//   partial     : real content exists but placeholders still dominate.
//   complete    : real evidence; residual "Pending." markers are normal and
//                 honest in a finished document (Flux 0003: 3 in 688 lines).
// The 2x margin leans toward "not done yet" on purpose: the safety property we
// must not lose is that nobody closes on an empty template.
export function classifyEvidence(evidenceMd) {
  const { pending, substantive } = evidenceLineCounts(evidenceMd);
  // No template markers left => nothing suggests an unfinished template.
  // (An absent or empty evidence.md lands here too, and that is deliberate: it
  // is reported once, as missing/empty, not a second time as a "placeholder".)
  if (pending === 0) return "complete";
  if (substantive === 0) return "placeholder";
  if (substantive < pending * 2) return "partial";
  // Change 0172 (F3, decision D2): the ratio alone let generic prose in one
  // section outweigh eight untouched ones. What was done and how it was
  // verified are the two sections no finished Change can leave as template —
  // a residual "Pending." elsewhere still counts as complete.
  return REQUIRED_EVIDENCE_SECTIONS.some((name) => evidenceSectionIsPlaceholder(evidenceMd, name)) ? "partial" : "complete";
}

const REQUIRED_EVIDENCE_SECTIONS = ["Summary", "Verification"];

// True only when the section exists and holds no substantive line. A
// document without the heading is not judged by it: free-form evidence keeps
// the ratio rule above.
export function evidenceSectionIsPlaceholder(evidenceMd, name) {
  const section = findSection(evidenceMd, name, { indented: true, untitled: false });
  return section !== null && evidenceLineCounts(section.body).substantive === 0;
}

// Kept for existing callers: only an untouched template is a "placeholder".
export function isEvidencePlaceholderContent(evidenceMd) {
  return classifyEvidence(evidenceMd) === "placeholder";
}

// Recognizes all three standard CommonMark unordered-list bullets (-, *, +),
// not just "-" (Change 0075, finding F1): an unchecked task written with a
// standard, equally-valid Markdown bullet was previously invisible here,
// letting a genuinely incomplete Change pass readiness. Fenced-code-block
// content is deliberately still matched textually (unchanged, out of scope
// for this fix) — see change 0075's evidence.md.
export function countOpenTasks(tasksMd) {
  return (tasksMd.match(/^\s*[-*+] \[ \]/gm) || []).length;
}

// Every approval line in tasks.md — `(human)`, `(review)`, `(gate:<id>)` —
// with its state (Change 0150, from Analysis 0149). `[-]` is "abandoned":
// countOpenTasks() treats it as resolved, which is right for ordinary tasks
// (governance conventions §2) but let an approval be skipped silently.
// Same bullet/checkbox tolerance as countOpenTasks() and taskLabelGate().
const APPROVAL_LINE = /^\s*[-*+]\s*\[([ xX-])\]\s*\((human|review|gate:[a-z_]+)\)\s*(.+)$/i;
export function parseApprovalLines(tasksMd) {
  const lines = [];
  for (const line of String(tasksMd || "").split(/\r?\n/)) {
    const match = line.match(APPROVAL_LINE);
    if (!match) continue;
    const mark = match[1].toLowerCase();
    lines.push({
      label: match[2].toLowerCase(),
      state: mark === "x" ? "checked" : mark === "-" ? "abandoned" : "unchecked",
      text: match[3].trim()
    });
  }
  return lines;
}

// `(human)` and `(review)` lines under spec.md's `## Acceptance Criteria`
// (Change 0155, B4 from Analysis 0154). Before this, only tasks.md approval
// lines were read, so an unchecked approval criterion in spec.md did not
// stop a close. Unlabeled criteria are not returned: they stay informational.
// `anyLineBreak` is this section's own exception (Change 0174, owner decision):
// an unusual line break next to the heading must not hide an approval.
export function parseSpecApprovalLines(specMd) {
  return parseApprovalLines(findSection(specMd, "Acceptance Criteria", { splitTitle: true, anyLineBreak: true })?.body).filter((line) => line.label === "human" || line.label === "review");
}

// The single shared implementation of Change selection (Flux Portal dogfooding
// finding: per-command substring matching silently picked the wrong Change).
// Deterministic tiers — first tier with matches wins:
//   1. exact basename ("0002-add-login")
//   2. exact numeric ID ("0002" or "2")
//   3. substring of the basename ("add-login")
// Returns every match in the winning tier; the caller decides how to treat
// zero (not found) or many (ambiguous — never "last one wins").
export function matchChanges(selector, dirs) {
  const value = String(selector || "").trim();
  if (!value) return [];
  const pairs = dirs.map((dir) => [dir, path.basename(dir)]);
  const exact = pairs.filter(([, base]) => base === value);
  if (exact.length) return exact.map(([dir]) => dir);
  if (/^\d+$/.test(value)) {
    const byId = pairs.filter(([, base]) => {
      const m = base.match(/^(\d+)-/);
      return m && Number(m[1]) === Number(value);
    });
    if (byId.length) return byId.map(([dir]) => dir);
  }
  return pairs.filter(([, base]) => base.includes(value)).map(([dir]) => dir);
}

// `## Depends on` in change.md (ADR-038, Change 0157): one Change id per
// bullet, e.g. "- 0002-base-api" or "- 0002". Text after the id (a dash, a
// note) is ignored. Replaces the manifest's `dependsOn` field.
export function parseDependsOn(changeMd) {
  const section = findSection(changeMd, "Depends on", { splitTitle: true });
  if (!section) return [];
  const ids = [];
  for (const line of section.body.split(/\r?\n/)) {
    const item = line.match(/^\s*[-*+]\s+`?(\d+(?:-[a-z0-9][a-z0-9-]*)?)`?/i);
    if (item) ids.push(item[1]);
  }
  return ids;
}

// Reads the Change files and reports which are missing or empty. A Change whose
// only file is change.md is Light: nothing is missing, and change-verifier.js
// asks change.md for what the other files would hold (ADR-045). A design.md
// belongs to a larger Change, so then the other files are missing.
export function readChangeFiles(changeDir) {
  const files = {};
  const missing = [];
  const empty = [];
  for (const file of CHANGE_FILES) {
    const full = path.join(changeDir, file);
    const fileExists = fs.existsSync(full);
    const content = fileExists ? fs.readFileSync(full, "utf8") : "";
    files[file] = content;
    if (!fileExists) missing.push(file);
    else if (!content.trim()) empty.push(file);
  }
  const light = missing.length === CHANGE_FILES.length - 1 && !missing.includes("change.md") && !fs.existsSync(path.join(changeDir, "design.md"));
  return { files, missing: light ? [] : missing, empty, light };
}

// Loads a Change from its directory: raw file contents plus every flag
// verification needs, computed once so verifyProject() and
// checkChangeReadiness() (used by `verify` and `close` respectively) read
// the same derived values instead of recomputing them differently.
export function loadChange(changeDir) {
  const { files, missing, empty, light } = readChangeFiles(changeDir);
  const status = parseChangeStatus(files["change.md"]);
  // In a Light Change, `## Verification` in change.md is the evidence.
  const evidenceState = !light ? classifyEvidence(files["evidence.md"])
    : evidenceSectionIsPlaceholder(files["change.md"], "Verification") ? "placeholder" : "complete";
  return {
    dir: changeDir,
    basename: path.basename(changeDir),
    files,
    missing,
    empty,
    light,
    closed: status.state === "closed",
    // "closed" | "open" | "unknown" — `unknown` means a status was declared and
    // could not be interpreted; the verifier turns it into an explicit error
    // instead of silently treating the Change as open (finding F1).
    statusState: status.state,
    statusRaw: status.raw,
    type: changeTypeFromContent(files["change.md"]),
    typeInfo: changeTypeInfo(files["change.md"]),
    // "placeholder" | "partial" | "complete" (finding F3).
    evidenceState,
    evidencePlaceholder: evidenceState === "placeholder",
    openTasksCount: countOpenTasks(files[light ? "change.md" : "tasks.md"]),
    dependsOn: parseDependsOn(files["change.md"]),
    // AIEF 4.0 no longer reads manifest.json (ADR-038); verify names a
    // leftover one so its author knows it has no effect.
    hasLegacyManifest: fs.existsSync(path.join(changeDir, "manifest.json"))
  };
}
