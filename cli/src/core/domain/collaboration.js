// What one agent leaves for the next in a Change (Change 0186, ADR-047): the
// `## Handoff` note and the `## Review` findings. Both are optional sections of
// evidence.md, or of change.md in a Light Change. Pure: no I/O. AIEF reads who
// says what; it cannot know who really wrote it.
import { readHeadings, readSections } from "./markdown-sections.js";

const ANY_LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/;
const SEVERITIES = ["blocker", "major", "minor", "question"];
const STATUSES = ["open", "fixed", "rejected", "deferred"];
const COLUMNS = ["severity", "status", "finding"];
const NOBODY = /^(?:[-–—\s]*|pending|tbd|n\/a|none|nobody)\.?$/i;

export const collaborationText = (change) => change.files?.[change.light ? "change.md" : "evidence.md"] || "";
// Every section with this title: a second one must not hide a finding.
const bodies = (md, title) => readSections(md, { indented: true, splitTitle: true, anyLineBreak: true })
  .filter((section) => section.title.toLowerCase() === title).map((section) => section.body);

// latestHandoff(md) -> { title, body } or null. Notes are `###` entries, newest first.
export function latestHandoff(md) {
  const body = bodies(md, "handoff")[0] || "";
  const notes = readHeadings(body).filter((h) => h.level === 3);
  const text = (notes.length ? body.slice(notes[0].end, notes[1]?.start) : body).trim();
  return text && text !== "Pending." ? { title: notes[0]?.title || "", body: text } : null;
}

const cells = (line) => line.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).map((cell) => cell.trim());
const word = (text) => (String(text || "").match(/[a-z]+/i)?.[0] || "").toLowerCase();

// reviewFindings(md) -> { findings: [{ id, severity, finding, status, checkedBy }], unreadable }
// `unreadable` holds the header of each table under Review that is not a table of findings.
export function reviewFindings(md) {
  const findings = [];
  const unreadable = [];
  for (const body of bodies(md, "review")) {
    let columns = null;
    for (const line of body.split(ANY_LINE_BREAK)) {
      const isRow = line.trim().startsWith("|") || (line.includes("|") && (columns || (/severity/i.test(line) && /status/i.test(line))));
      if (!isRow) { columns = null; continue; }
      const row = cells(line);
      if (row.every((cell) => /^:?-*:?$/.test(cell))) continue; // separator, or an empty row
      if (!columns) {
        columns = row.map((cell) => cell.replace(/[*_`]/g, "").trim().toLowerCase());
        if (!COLUMNS.every((name) => columns.includes(name))) unreadable.push(line.trim());
        continue;
      }
      const value = (name) => row[columns.indexOf(name)] || "";
      if (COLUMNS.every((name) => columns.includes(name))) {
        findings.push({ id: value("id") || `#${findings.length + 1}`, severity: value("severity"), finding: value("finding"), status: value("status"), checkedBy: value("checked by") });
      }
    }
  }
  return { findings, unreadable };
}

// Why a finding stops the close, or null. Only Blocker and Major do, until they
// are resolved and someone else confirms it. What cannot be read stops it too.
export function findingProblem({ id, severity, finding, status, checkedBy }) {
  const name = `review finding ${id}`;
  if (!SEVERITIES.includes(word(severity))) return `${name}: severity "${severity}" is not understood — use Blocker, Major, Minor or Question`;
  if (!["blocker", "major"].includes(word(severity))) return null;
  const state = word(status);
  if (!STATUSES.includes(state)) return `${name}: status "${status}" is not understood — use Open, Fixed, Rejected or Deferred`;
  if (state === "open") return `${name} (${severity}) is open: ${finding}`;
  if (state !== "fixed" && !/[a-z]+[^\p{L}\p{N}]+[\p{L}\p{N}]/iu.test(status)) return `${name} (${severity}) is ${status} without saying ${state === "rejected" ? "why" : "to which Change"}`;
  if (NOBODY.test(checkedBy)) return `${name} (${severity}) is marked "${status}", but nobody confirmed it: someone other than its author fills in "Checked by"`;
  return null;
}

export const isUnresolved = (finding) => findingProblem(finding) !== null || !["fixed", "rejected", "deferred"].includes(word(finding.status));

// reviewProblems(change) -> string[], empty for a closed Change.
export function reviewProblems(change) {
  if (change.closed) return [];
  const { findings, unreadable } = reviewFindings(collaborationText(change));
  return [
    ...unreadable.map((header) => `a table under Review is not a table of findings: "${header}" — it needs the columns ID, Severity, Finding, Status and Checked by`),
    ...findings.map(findingProblem).filter(Boolean)
  ];
}
