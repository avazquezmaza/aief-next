// What an assistant should read to work on one Change, and why (Change 0191,
// ADR-051). The one selection that `aief prompt` and `aief status --change`
// show. It points at files and sections, and names what it leaves out, so that
// nothing is hidden. Read-only: it stores nothing and never guesses by keyword.
import fs from "node:fs";
import path from "node:path";
import { readHeadings, findSection } from "../domain/markdown-sections.js";
import { loadChange } from "../domain/change.js";
import { ASSISTANTS } from "../domain/assistants.js";
import { SKILL_TARGETS } from "../domain/assistant-skill.js";
import { inspectPolicyLoading } from "../domain/policy-loading.js";
import { collaborationText, latestHandoff, reviewFindings, isUnresolved } from "../domain/collaboration.js";

const DECISIONS = "knowledge/decisions.md";
const TECHNOLOGY = "knowledge/skills.md";
const CHANGE_READING = {
  "change.md": "objective and scope",
  "spec.md": "requirements and acceptance criteria",
  "tasks.md": "what is done, and which approvals are open",
  "design.md": "the design, and its approval"
};
const CODE_TYPES = ["general", "fix", "feature"];
// The standards AIEF ships: the types that always need each one, and when the
// others do. A standard that is not here belongs to the project: always read.
const STANDARDS = {
  "base-standards.md": { always: () => true },
  "testing-standards.md": { always: (type) => CODE_TYPES.includes(type), when: "you write or change tests" },
  "documentation-standards.md": { always: (type) => type === "documentation", when: "you write or change documentation" },
  "security-standards.md": { when: "you touch input, credentials, permissions, personal data or dependencies" },
  "backend-standards.md": { when: "you change server code" },
  "frontend-standards.md": { when: "you change the user interface" }
};

const readText = (file) => { try { return fs.readFileSync(file, "utf8"); } catch { return ""; } };
const listFiles = (dir) => { try { return fs.readdirSync(dir, { withFileTypes: true }).filter((f) => f.isFile()).map((f) => f.name).sort(); } catch { return []; } };

// "ADR-012", "adr-12" and "ADR-12" are the same decision.
const decisionId = (prefix, number) => `${prefix.toUpperCase()}-${Number(number)}`;

// decisionEntries(md) -> [{ id, label, from, to }], with 1-based line numbers. An
// entry is a heading that starts with an id, up to the next heading of its level or above.
export function decisionEntries(md) {
  const headings = readHeadings(md);
  const lineAt = (offset) => md.slice(0, offset).split("\n").length;
  return headings.flatMap((heading, i) => {
    const match = heading.title.match(/^[[*`]*([A-Za-z]{1,5})-(\d+)\b/);
    if (!match) return [];
    const next = headings.slice(i + 1).find((h) => h.level <= heading.level);
    const end = next ? next.start : md.trimEnd().length + 1;
    return [{ id: decisionId(match[1], match[2]), label: `${match[1]}-${match[2]}`, from: lineAt(heading.start), to: Math.max(lineAt(heading.start), lineAt(end) - (next ? 1 : 0)) }];
  });
}

// Decisions that the Change names. An id that is not in the log is reported only
// for ADR and DEC: other codes, such as D-1, are often local to the Change.
function citedDecisions(change, design, log) {
  const text = [change.files["change.md"], change.files["spec.md"], design].join("\n");
  const entries = decisionEntries(log);
  const cited = new Map();
  for (const [label, prefix, number] of text.matchAll(/\b([A-Z]{1,5})-(\d+)\b/g)) {
    if (!cited.has(decisionId(prefix, number))) cited.set(decisionId(prefix, number), { label, reportable: ["ADR", "DEC"].includes(prefix) });
  }
  const named = entries.filter((entry) => cited.has(entry.id));
  return {
    // An entry inside another one is already in its lines.
    found: named.filter((entry) => !named.some((other) => other !== entry && other.from <= entry.from && other.to >= entry.to)),
    missing: [...cited].filter(([id, { reportable }]) => reportable && !entries.some((entry) => entry.id === id)).map(([, { label }]) => label),
    others: new Set(entries.filter((entry) => !cited.has(entry.id)).map((entry) => entry.id)).size
  };
}

// The part of a dependency that says what it left, never its complete evidence.
function dependencyResult(dir) {
  const dependency = loadChange(dir);
  const [file, section] = dependency.light ? ["change.md", "Verification"] : ["evidence.md", "Summary"];
  const useful = dependency.closed && findSection(dependency.files[file], section);
  return { file: useful ? file : "change.md", section: useful ? section : "Objective", closed: dependency.closed };
}

// selectContext({ changeDir, projectDir, assistant, dependencies, technologies }) ->
//   { readPolicy, read: [{ path, only?, why }], warnings, optional: [{ path, when }],
//     handoff, findings, notIncluded: [{ what, why }] }
// `dependencies` are [{ ref, dir }], with dir null when there is no such Change;
// `technologies`, the names recommended from a strong signal. An empty
// `assistant` means that it is not known.
export function selectContext({ changeDir, projectDir, assistant = "", dependencies = [], technologies = [] }) {
  const relative = (file) => path.relative(projectDir, file).split(path.sep).join("/");
  const present = (file) => fs.existsSync(path.join(projectDir, file));
  const change = loadChange(changeDir);
  const own = listFiles(changeDir);
  const read = [];
  const warnings = [];
  const optional = [];
  const notIncluded = [];

  // 1. The Change itself.
  const inChange = (name) => relative(path.join(changeDir, name));
  if (change.light) read.push({ path: inChange("change.md"), why: "scope, acceptance criteria and verification" });
  else {
    for (const [name, why] of Object.entries(CHANGE_READING)) {
      if (own.includes(name)) read.push({ path: inChange(name), why });
      else if (name !== "design.md") warnings.push(`${inChange(name)} is missing`);
    }
  }
  const others = own.filter((name) => name !== "evidence.md" && !Object.hasOwn(CHANGE_READING, name));
  if (others.length) notIncluded.push({ what: `other files in ${relative(changeDir)}`, why: others.length > 5 ? `${others.length} files` : others.join(", ") });

  // 2. What it depends on, and the decisions it names.
  for (const { ref, dir } of dependencies) {
    if (!dir) { warnings.push(`it depends on ${ref}, and there is no such Change`); continue; }
    const { file, section, closed } = dependencyResult(dir);
    read.push({ path: relative(path.join(dir, file)), only: `the ${section} section`, why: `this Change depends on it${closed ? "" : ", and it is still open"}` });
  }
  const log = readText(path.join(projectDir, DECISIONS));
  const decisions = citedDecisions(change, own.includes("design.md") ? readText(path.join(changeDir, "design.md")) : "", log);
  for (const { label, from, to } of decisions.found) read.push({ path: DECISIONS, only: `lines ${from}-${to}`, why: `${label}, named in this Change` });
  if (decisions.missing.length) warnings.push(`it names ${decisions.missing.join(", ")}, with no entry in ${DECISIONS}`);
  if (decisions.others) notIncluded.push({ what: DECISIONS, why: `${decisions.others} other decision(s). Search its headings before you make a design choice` });

  // 3. Project rules and technologies.
  for (const name of listFiles(path.join(projectDir, "knowledge", "standards")).filter((file) => file.endsWith(".md"))) {
    const file = `knowledge/standards/${name}`;
    const rule = Object.hasOwn(STANDARDS, name) ? STANDARDS[name] : null;
    if (!rule || rule.always?.(change.type)) read.push({ path: file, why: "project standard" });
    else optional.push({ path: file, when: rule.when });
  }
  if (present(TECHNOLOGY)) {
    if (technologies.length) optional.push({ path: TECHNOLOGY, when: `you work with one of these: ${technologies.join(", ")}` });
    else notIncluded.push({ what: TECHNOLOGY, why: "no technology was detected with certainty" });
  } else if (technologies.length) notIncluded.push({ what: `guidance for ${technologies.join(", ")}`, why: `aief bootstrap writes it to ${TECHNOLOGY}` });

  // 4. The assistant's own file, unless it already loads it. Kiro's is its skill.
  const policy = ASSISTANTS[assistant] ? inspectPolicyLoading(projectDir, assistant) : null;
  const instructions = ASSISTANTS[assistant]?.instructionFile;
  if (instructions && instructions !== SKILL_TARGETS[assistant] && present(instructions)) {
    if (policy.via === instructions) notIncluded.push({ what: instructions, why: `${policy.name} loads it by itself` });
    else read.push({ path: instructions, why: `instructions for ${policy.name}` });
  }
  const general = "general information about the project";
  if (present("README.md")) {
    if (["analysis", "definition"].includes(change.type)) read.push({ path: "README.md", why: general });
    else notIncluded.push({ what: "README.md", why: general });
  }

  // 5. What the previous agent left.
  const notes = collaborationText(change);
  return {
    readPolicy: policy?.state !== "loads",
    read, warnings, optional, notIncluded,
    handoff: change.closed ? null : latestHandoff(notes),
    findings: change.closed ? [] : reviewFindings(notes).findings.filter(isUnresolved)
  };
}

// What to continue from, for `aief prompt`; `aief status` has its own layout.
export function continueText({ handoff, findings }) {
  return [
    handoff && `Continue from this note of the previous agent. Check it against git, it may be out of date:\n\n${handoff.title ? `${handoff.title}\n` : ""}${handoff.body}\n`,
    findings.length && `Open review findings:\n\n${findings.map(({ id, severity, status, finding }) => `- ${id} (${severity}, ${status || "no status"}): ${finding}`).join("\n")}\n`
  ].filter(Boolean).join("\n");
}

// The selection as text, the same for both commands.
export function contextText({ read, warnings, optional, notIncluded }) {
  const block = (title, lines) => (lines.length ? `${title}\n\n${lines.map((line) => `- ${line}`).join("\n")}\n` : "");
  return [
    block("Read these files first:", read.map(({ path: file, only, why }) => `${file}${only ? `, only ${only}` : ""}: ${why}`)),
    block("Check with the user:", warnings),
    block("Read only if it applies:", optional.map(({ path: file, when }) => `${file}: if ${when}`)),
    block("Not included:", notIncluded.map(({ what, why }) => `${what}: ${why}`))
  ].filter(Boolean).join("\n");
}
