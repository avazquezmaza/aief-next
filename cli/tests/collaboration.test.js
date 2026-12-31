// Handoff notes, review findings and the aief-review skill (Change 0186, ADR-047).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeProject, aief } from "./helpers/cli-runner.js";
import { latestHandoff, reviewFindings, reviewProblems, findingProblem, isUnresolved } from "../src/core/domain/collaboration.js";
import { skillTemplate, skillVersion, SKILL_NAMES, REVIEW_SKILL } from "../src/core/domain/assistant-skill.js";

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const HEAD = "| ID | Severity | Finding | Status | Checked by |\n|---|---|---|---|---|\n";
const table = (...rows) => `## Review\n\nReviewed by Gemini CLI.\n\n${HEAD}${rows.join("\n")}\n`;
const problems = (md, closed = false) => reviewProblems({ closed, files: { "evidence.md": md } });
const finding = (over) => ({ id: "R1", severity: "Major", finding: "Empty input passes", status: "Open", checkedBy: "", ...over });

test("latestHandoff: the first note only; the whole section without notes; nothing when empty", () => {
  const md = "# Evidence\n\n## Handoff\n\n### 2026-02-02 — B → any\n- Next: two\n\n### 2026-01-01 — A → B\n- Next: one\n\n## Findings\n\nx\n";
  assert.deepEqual(latestHandoff(md), { title: "2026-02-02 — B → any", body: "- Next: two" });
  assert.deepEqual(latestHandoff("## Handoff\n\n- Next: x\n"), { title: "", body: "- Next: x" });
  for (const none of ["", "## Findings\n\nx\n", "## Handoff\n\n", "## Handoff\n\nPending.\n"]) assert.equal(latestHandoff(none), null, none);
});

test("reviewFindings: columns by name, bold cells, escaped pipes and rows without outer pipes", () => {
  const [a, b] = reviewFindings("## Review\n\nStatus | **Severity** | Finding | ID | Checked by\n---|---|---|---|---\nOpen | **Major** | `a \\| b` fails | R7 | \nFixed: test | Minor | typo | R8 | Ana\n").findings;
  assert.deepEqual(a, { id: "R7", severity: "**Major**", finding: "`a \\| b` fails", status: "Open", checkedBy: "" });
  assert.deepEqual([b.id, b.status, b.checkedBy], ["R8", "Fixed: test", "Ana"]);
  assert.equal(reviewFindings(`## Review\n\n${HEAD}| | Major | bad | Open | ends in \\|`).findings[0].checkedBy, "ends in \\|");
  assert.equal(reviewFindings(`## Review\n\n${HEAD}| | Major | bad | Open | |`).findings[0].id, "#1");
});

test("reviewFindings: a second table, a second Review section and a code block hide nothing", () => {
  const row = (id) => `| ${id} | Blocker | bad | Open | |`;
  const md = `${table(row("R1"))}\ntext\n\n${HEAD}${row("R2")}\n\n\`\`\`\n${HEAD}${row("R3")}\n\`\`\`\n\n## Findings\n\nx\n\n${table(row("R4"))}`;
  assert.deepEqual(reviewFindings(md).findings.map((f) => f.id), ["R1", "R2", "R3", "R4"]);
  assert.equal(problems(md).length, 4);
});

test("only an unresolved Blocker or Major stops the close", () => {
  for (const [over, expected] of [
    [{}, /R1 \(Major\) is open: Empty input passes/],
    [{ severity: "**Blocker**" }, /is open/],
    [{ status: "Fixed: added a check" }, /nobody confirmed it/],
    [{ status: "Fixed", checkedBy: "—" }, /nobody confirmed it/],
    [{ status: "Fixed", checkedBy: "Pending" }, /nobody confirmed it/],
    [{ status: "Fixed", checkedBy: "Gemini CLI, 2026-01-15" }, null],
    [{ status: "Rejected", checkedBy: "Ana" }, /without saying why/],
    [{ status: "Rejected:", checkedBy: "Ana" }, /without saying why/],
    [{ status: "Rejected: out of scope", checkedBy: "Ana" }, null],
    [{ status: "Deferred", checkedBy: "Ana" }, /without saying to which Change/],
    [{ status: "Deferred: 0190", checkedBy: "Ana" }, null],
    [{ status: "Not fixed", checkedBy: "Ana" }, /status "Not fixed" is not understood/],
    [{ status: "" }, /status "" is not understood/],
    [{ severity: "High" }, /severity "High" is not understood/],
    [{ severity: "Minor" }, null],
    [{ severity: "Question", status: "" }, null]
  ]) {
    const problem = findingProblem(finding(over));
    if (expected) assert.match(problem || "", expected, JSON.stringify(over));
    else assert.equal(problem, null, JSON.stringify(over));
  }
  assert.equal(isUnresolved(finding({ severity: "Minor" })), true);
  assert.equal(isUnresolved(finding({ severity: "Minor", status: "Fixed" })), false);
});

test("a table that cannot be read stops the close; a closed Change and a review without findings do not", () => {
  assert.match(problems("## Review\n\n| Problem | Priority |\n|---|---|\n| bad | high |\n")[0], /not a table of findings: "\| Problem \| Priority \|"/);
  assert.match(problems("## Review\n\n| ID | Severity | Finding | Status |\n|---|---|---|---|\n| R1 | Major | bad | Fixed |\n")[0], /nobody confirmed it/);
  assert.deepEqual(problems(table("| R1 | Major | bad | Open | |"), true), []);
  assert.deepEqual(problems("## Review\n\nReviewed by Ana. No findings.\n\nVerdict: PASS\n"), []);
  assert.deepEqual(problems("## Verification\n\n| ID | Severity | Finding | Status |\n|---|---|---|---|\n| 1 | Major | x | Open |\n"), []);
});

const DIR = "changes/0001-t";
const NOTE = "## Handoff\n\n### 2026-01-15 — Gemini CLI → any\n- Problem: the cache failed.\n- Next: add the test.\n\n### 2026-01-01 — Old\n- Next: old step.\n\n";
const root = { "README.md": "x\n", "AGENTS.md": "x\n", "knowledge/decisions.md": "x\n" };
const normal = (evidence, change = "") => makeProject({
  ...root,
  [`${DIR}/change.md`]: `# Change\n\n## Type\n\nFix\n\n## Objective\n\nx\n\n## Scope\n\ny\n${change}`,
  [`${DIR}/spec.md`]: "# Specification\n\n## Acceptance Criteria\n\n- [x] It works.\n",
  [`${DIR}/tasks.md`]: "# Tasks\n\n- [x] Do it.\n",
  [`${DIR}/evidence.md`]: `# Evidence\n\n## Summary\n\nDone.\n\n## Verification\n\n- \`npm test\`: 3 pass.\n\n${evidence}`
});
const light = (extra) => makeProject({
  ...root,
  [`${DIR}/change.md`]: `# Change\n\n## Type\n\nFix\n\n## Scope\n\nx\n\n## Why light\n\ny\n\n## Acceptance Criteria\n\n- [x] It works.\n\n## Verification\n\n- \`npm test\`: 3 pass.\n\n${extra}`
});

for (const [form, make] of [["Normal", normal], ["Light", light]]) {
  test(`${form} Change: an open Major blocks close, warns in verify, and closes once confirmed`, () => {
    const file = form === "Normal" ? "evidence.md" : "change.md";
    const dir = make(NOTE + table("| R1 | Major | Empty input passes | Open | |", "| R2 | Minor | Typo | Open | |"));
    const verify = aief(dir, ["verify", "--change", "0001"]);
    assert.equal(verify.status, 0, verify.out);
    assert.match(verify.out, /! .*review finding R1 \(Major\) is open: Empty input passes/);
    assert.doesNotMatch(verify.out, /finding R2/);
    const close = aief(dir, ["close", "--yes"]);
    assert.equal(close.status, 1);
    assert.match(close.out, /review finding R1 \(Major\) is open/);

    const status = aief(dir, ["status", "--change", "0001"]).out;
    assert.match(status, /Latest handoff \(check it against git, it may be out of date\): 2026-01-15 — Gemini CLI → any\n {2}- Problem: the cache failed\.\n {2}- Next: add the test\./);
    assert.doesNotMatch(status, /old step/);
    assert.match(status, /Blockers:\n- review finding R1 \(Major\) is open: Empty input passes\n/);
    assert.match(status, /Open review findings that do not block:\n- R2 \(Minor, Open\): Typo\n/);
    assert.equal(status.split("Empty input passes").length - 1, 1, "a blocking finding is shown once");

    const full = path.join(dir, DIR, file);
    fs.writeFileSync(full, fs.readFileSync(full, "utf8").replace("passes | Open | |", "passes | Fixed: check added | Gemini CLI, 2026-01-16 |"));
    const closed = aief(dir, ["close", "--yes"]);
    assert.equal(closed.status, 0, closed.out);
    const after = aief(dir, ["status", "--change", "0001"]).out;
    assert.doesNotMatch(after, /Latest handoff|Open review findings/);
  });
}

test("a Change without these sections shows nothing about them", () => {
  const dir = normal("");
  assert.doesNotMatch(aief(dir, ["status", "--change", "0001"]).out, /handoff|review/i);
  assert.equal(aief(dir, ["close", "--yes"]).status, 0);
});

test("a review left in change.md of a four-file Change must move, or nothing would read it", () => {
  const { status, out } = aief(normal("", `\n${table("| R1 | Blocker | bad | Open | |")}`), ["close", "--yes"]);
  assert.equal(status, 1);
  assert.match(out, /change\.md still has Review: move it to evidence\.md/);
  assert.match(aief(normal("", `\n${NOTE}`), ["close"]).out, /change\.md still has Handoff: move it to evidence\.md/);
});

// --- the two skills ---

test("aief-review template: name, version, copies in this repository, and the format the CLI reads", () => {
  const template = skillTemplate(REVIEW_SKILL);
  assert.match(template, /^---\nname: aief-review\ndescription: .{100,1024}\n/);
  assert.equal(skillVersion(template), "1.1.0");
  for (const dir of [".kiro", ".agents"]) assert.equal(fs.readFileSync(path.join(REPO, dir, "skills/aief-review/SKILL.md"), "utf8"), template, dir);
  const example = template.match(/```markdown\n([\s\S]*?)```/)[1];
  assert.equal(problems(example).length, 1);
  assert.match(problems(example)[0], /review finding R1 \(Major\) is open/);
});

test("the handoff example in aief-change is one that the CLI reads", () => {
  const example = [...skillTemplate().matchAll(/```markdown\n([\s\S]*?)```/g)].map((m) => m[1]).find((text) => text.includes("## Handoff"));
  const note = latestHandoff(example);
  assert.equal(note.title, "2026-01-15 — Gemini CLI → any");
  assert.match(note.body, /^- State:[\s\S]*- Next:/);
});

test("skill install writes both skills, keeps an edited one, and update never creates the missing one", () => {
  const dir = makeProject(root);
  const file = (name) => path.join(dir, ".claude/skills", name, "SKILL.md");
  assert.equal(aief(dir, ["skill", "install", "claude"]).status, 0);
  for (const name of SKILL_NAMES) assert.equal(fs.readFileSync(file(name), "utf8"), skillTemplate(name));

  fs.appendFileSync(file(REVIEW_SKILL), "\nour rule\n");
  assert.match(aief(dir, ["skill", "install", "claude"]).out, /aief-review\/SKILL\.md was edited — left as is/);
  assert.match(aief(dir, ["update"]).out, /aief-review\/SKILL\.md was edited/);
  assert.match(fs.readFileSync(file(REVIEW_SKILL), "utf8"), /our rule/);

  fs.rmSync(file(REVIEW_SKILL));
  assert.match(aief(dir, ["doctor"]).out, /! \.claude\/skills\/aief-review\/SKILL\.md is not installed — run: aief skill install claude/);
  assert.match(aief(dir, ["update"]).out, /aief-review skill not installed for: claude — run aief skill install <assistant> to add it/);
  assert.equal(fs.existsSync(file(REVIEW_SKILL)), false);
});

test("each skill has its own list of old versions", () => {
  const old = fs.readFileSync(path.join(REPO, "cli/tests/fixtures/aief-change-skill-1.1.0.md"), "utf8");
  const target = ".claude/skills/aief-review/SKILL.md";
  const dir = makeProject({ ...root, [target]: old });
  aief(dir, ["update"]);
  assert.equal(fs.readFileSync(path.join(dir, target), "utf8"), old);
});

test("doctor and update say nothing about aief-review when the assistant has no AIEF skill", () => {
  const dir = makeProject(root);
  for (const command of ["doctor", "update"]) assert.doesNotMatch(aief(dir, [command]).out, /aief-review/);
});
