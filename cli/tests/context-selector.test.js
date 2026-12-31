// What to read for one Change: one test per selection rule (Change 0191, ADR-051).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeProject, aief } from "./helpers/cli-runner.js";
import { selectContext, decisionEntries } from "../src/core/services/context-selector.js";

const change = (id, { type = "Feature", scope = "", depends = "", evidence = "Pending.", status = "" } = {}) => ({
  [`changes/${id}/change.md`]: `# Change\n\n## Type\n\n${type}\n\n## Objective\n\nX.\n\n## Scope\n\n${scope}\n${depends ? `\n## Depends on\n\n${depends}\n` : ""}${status ? `\n## Status\n\n${status}\n` : ""}`,
  [`changes/${id}/spec.md`]: "# Specification\n", [`changes/${id}/tasks.md`]: "# Tasks\n\n- [ ] do\n", [`changes/${id}/evidence.md`]: `# Evidence\n\n## Summary\n\n${evidence}\n`
});
const BASE = { "README.md": "x\n", "AGENTS.md": "rules\n" };
const select = (files, id, options = {}) => {
  const projectDir = makeProject({ ...BASE, ...files });
  const dependencies = (options.dependencies || []).map((ref) => ({ ref, dir: fs.existsSync(path.join(projectDir, "changes", ref)) ? path.join(projectDir, "changes", ref) : null }));
  return selectContext({ changeDir: path.join(projectDir, "changes", id), projectDir, ...options, dependencies });
};
const paths = (list) => list.map((item) => item.path);
const left = (context, what) => context.notIncluded.find((item) => item.what === what)?.why;

test("a simple Change: its own files, and nothing else; README and other files are named", () => {
  const c = select({ ...change("0001-a"), ...change("0002-b"), "changes/0001-a/notes.md": "n\n" }, "0001-a");
  assert.deepEqual(paths(c.read), ["change.md", "spec.md", "tasks.md"].map((f) => `changes/0001-a/${f}`));
  assert.deepEqual([c.warnings, c.optional, c.handoff, c.findings], [[], [], null, []]);
  assert.match(left(c, "README.md"), /general information/);
  assert.equal(left(c, "other files in changes/0001-a"), "notes.md");
  assert.doesNotMatch(JSON.stringify(c), /0002-b/);
});

test("an Analysis or a Definition Change also needs the README", () => {
  for (const type of ["Analysis", "Definition"]) {
    const c = select(change("0001-a", { type }), "0001-a");
    assert.ok(paths(c.read).includes("README.md"), type);
    assert.equal(left(c, "README.md"), undefined);
  }
});

test("a missing file of the Change is said, never requested", () => {
  const files = change("0001-a");
  delete files["changes/0001-a/spec.md"];
  const c = select(files, "0001-a");
  assert.deepEqual(paths(c.read), ["changes/0001-a/change.md", "changes/0001-a/tasks.md"]);
  assert.deepEqual(c.warnings, ["changes/0001-a/spec.md is missing"]);
});

test("design.md is requested when it exists", () => {
  const c = select({ ...change("0001-a"), "changes/0001-a/design.md": "# Design\n\nADR-3\n", "knowledge/decisions.md": "## ADR-003: x\n" }, "0001-a");
  assert.ok(paths(c.read).includes("changes/0001-a/design.md"));
  assert.ok(paths(c.read).includes("knowledge/decisions.md"));
});

test("a Light Change: only change.md", () => {
  const c = select({ "changes/0001-a/change.md": change("0001-a")["changes/0001-a/change.md"] }, "0001-a");
  assert.deepEqual(paths(c.read), ["changes/0001-a/change.md"]);
  assert.deepEqual(c.notIncluded.map((i) => i.what), ["README.md"]);
});

test("dependencies: only the result of each one; an open or missing one is said", () => {
  const files = { ...change("0004-d"), ...change("0001-closed", { evidence: "Done.", status: "Closed (2026-01-01)" }), ...change("0002-open", { evidence: "Half." }),
    "changes/0003-light/change.md": "# Change\n\n## Type\n\nFix\n\n## Verification\n\nRan.\n\n## Status\n\nClosed (2026-01-01)\n" };
  const c = select(files, "0004-d", { dependencies: ["0001-closed", "0002-open", "0003-light", "0009-none"] });
  const byPath = Object.fromEntries(c.read.map((r) => [r.path, r]));
  assert.equal(byPath["changes/0001-closed/evidence.md"].only, "the Summary section");
  assert.equal(byPath["changes/0001-closed/evidence.md"].why, "this Change depends on it");
  assert.equal(byPath["changes/0002-open/change.md"].only, "the Objective section");
  assert.match(byPath["changes/0002-open/change.md"].why, /still open/);
  assert.equal(byPath["changes/0003-light/change.md"].only, "the Verification section");
  assert.deepEqual(c.warnings, ["it depends on 0009-none, and there is no such Change"]);
});

const LOG = "# Log\n\n## ADR-012: One\n\ntext\n\n### ADR-012 detail\n\nmore\n\n## DEC-3 — Two\n\ntext\n\n### D-4 Three\n\ntext\n\n## Notes\n\nend\n";

test("decisionEntries: ids, and the lines of each entry", () => {
  assert.deepEqual(decisionEntries(LOG).filter((e) => e.from !== 7).map(({ id, from, to }) => [id, from, to]), [["ADR-12", 3, 10], ["DEC-3", 11, 18], ["D-4", 15, 18]]);
  assert.deepEqual(decisionEntries("## ADR-1: a\r\n\r\nx\r\n## ADR-2: b\r\n\r\ny").map(({ id, from, to }) => [id, from, to]), [["ADR-1", 1, 3], ["ADR-2", 4, 6]]);
  assert.deepEqual(decisionEntries(""), []);
});

test("a named decision: only its lines; the rest are counted; another way to write the number is the same one", () => {
  const c = select({ ...change("0001-a", { scope: "- See ADR-12 and DEC-003." }), "knowledge/decisions.md": LOG }, "0001-a");
  assert.deepEqual(c.read.filter((r) => r.path === "knowledge/decisions.md").map((r) => r.only), ["lines 3-10", "lines 11-18"]);
  assert.match(left(c, "knowledge/decisions.md"), /^1 other decision\(s\)\. Search its headings/);
  assert.deepEqual(c.warnings, []);
});

test("a decision named only in spec.md counts too", () => {
  const files = { ...change("0001-a"), "knowledge/decisions.md": LOG };
  files["changes/0001-a/spec.md"] = "# Specification\n\nFollow DEC-3.\n";
  assert.deepEqual(select(files, "0001-a").read.filter((r) => r.path === "knowledge/decisions.md").map((r) => r.only), ["lines 11-18"]);
});

test("a named decision that is not in the log is said, for ADR and DEC but not for local codes", () => {
  const c = select({ ...change("0001-a", { scope: "- ADR-99, DEC-98, D-97 and UTF-8." }), "knowledge/decisions.md": LOG }, "0001-a");
  assert.deepEqual(c.warnings, ["it names ADR-99, DEC-98, with no entry in knowledge/decisions.md"]);
});

test("standards: base always, testing for code, documentation for its type, and an unknown one always", () => {
  const standards = Object.fromEntries(["base", "testing", "documentation", "security", "backend", "frontend"].map((n) => [`knowledge/standards/${n}-standards.md`, "x\n"]));
  const chosen = (type) => {
    const c = select({ ...change("0001-a", { type }), ...standards, "knowledge/standards/ours.md": "x\n" }, "0001-a");
    assert.equal(c.optional.length + c.read.filter((r) => r.why === "project standard").length, 7);
    assert.ok(c.optional.every((o) => o.when));
    return c.read.filter((r) => r.why === "project standard").map((r) => path.basename(r.path));
  };
  for (const type of ["Feature", "Fix", "General"]) assert.deepEqual(chosen(type), ["base-standards.md", "ours.md", "testing-standards.md"]);
  assert.deepEqual(chosen("Documentation"), ["base-standards.md", "documentation-standards.md", "ours.md"]);
  assert.deepEqual(chosen("Analysis"), ["base-standards.md", "ours.md"]);
});

test("the assistant's file: left out only when the assistant loads it; the policy reminder when it may not load", () => {
  const files = { ...change("0001-a"), "CLAUDE.md": "@AGENTS.md\n", "GEMINI.md": "no import\n", "CURSOR.md": "x\n", ".kiro/skills/aief-change/SKILL.md": "x\n" };
  const of = (assistant, extra) => select({ ...files, ...extra }, "0001-a", { assistant });
  assert.equal(left(of("claude"), "CLAUDE.md"), "Claude Code loads it by itself");
  assert.equal(of("claude").readPolicy, false);
  assert.ok(paths(of("gemini").read).includes("GEMINI.md"));
  assert.equal(of("gemini").readPolicy, true);
  assert.ok(paths(of("cursor").read).includes("CURSOR.md"));
  assert.doesNotMatch(JSON.stringify(of("kiro").read), /SKILL\.md/);
  assert.equal(of("").readPolicy, true);
  // Gemini configured to load only AGENTS.md does not load GEMINI.md.
  assert.ok(paths(of("gemini", { ".gemini/settings.json": '{"context":{"fileName":"AGENTS.md"}}' }).read).includes("GEMINI.md"));
});

test("prompt and status show the same selection, with the latest note and the open findings; status of a closed Change shows none", () => {
  const evidence = "Work.\n\n## Handoff\n\n### Second\n- Next: test empty input.\n\n### First\n- Next: old step.\n\n## Review\n\n| ID | Severity | Finding | Status | Checked by |\n|---|---|---|---|---|\n| R1 | Major | Crash on empty | Open | |\n| R2 | Minor | Typo | Fixed: yes | |";
  const dir = makeProject({ ...BASE, ...change("0001-a", { evidence: "Done.", status: "Closed (2026-01-01)" }), ...change("0002-b", { depends: "- 0001", evidence }) });
  const prompt = aief(dir, ["prompt", "--change", "0002"]).out;
  const status = aief(dir, ["status", "--change", "0002"]).out;
  for (const out of [prompt, status]) {
    assert.match(out, /Read these files first:\n\n- changes\/0002-b\/change\.md: objective and scope\n[\s\S]*- changes\/0001-a\/evidence\.md, only the Summary section: this Change depends on it\n/);
    assert.match(out, /Not included:\n\n- README\.md: /);
    assert.match(out, /test empty input/);
    assert.match(out, /R1 \(Major/);
    assert.doesNotMatch(out, /old step|Typo/);
  }
  assert.match(prompt, /Open review findings:\n\n- R1 \(Major, Open\): Crash on empty\n/);
  assert.doesNotMatch(aief(dir, ["status", "--change", "0001"]).out, /Read these files first/);
});

test("a prompt that points to the installed skill stays short", () => {
  const dir = makeProject({ ...BASE });
  assert.equal(aief(dir, ["bootstrap", "--assistant", "claude"]).status, 0);
  const { out } = aief(dir, ["prompt", "claude", "--change", "0001"]);
  assert.match(out, /Follow the aief-change skill/);
  assert.ok(Buffer.byteLength(out) < 2600, `${Buffer.byteLength(out)} bytes`);
});
