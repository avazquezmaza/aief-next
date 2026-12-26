// Change 0175: whether each assistant is configured to load AGENTS.md, what
// `aief doctor` says about it, and the one file bootstrap may create for it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeProject, aief } from "./helpers/cli-runner.js";
import { importLine, importedPaths, inspectPolicyLoading } from "../src/core/domain/policy-loading.js";

const RULES = { "AGENTS.md": "# Rules\n" };
const inspect = (id, files = {}) => inspectPolicyLoading(makeProject({ ...RULES, ...files }), id);
const read = (dir, file) => fs.readFileSync(path.join(dir, file), "utf8");
const has = (dir, file) => fs.existsSync(path.join(dir, file));

test("importedPaths: imports count in prose, not in code or comments", () => {
  assert.deepEqual(importedPaths("@AGENTS.md\nSee @docs/a.md for more.\r\n- @./b.md\r\n"), ["AGENTS.md", "docs/a.md", "./b.md"]);
  for (const text of ["`@AGENTS.md`", "``x @AGENTS.md``", "```\n@AGENTS.md\n```", "~~~md\r\n@AGENTS.md\r\n~~~\r\n", "```\n@AGENTS.md", "````\n```\n@AGENTS.md\n````", "<!-- @AGENTS.md -->", "me@AGENTS.md", ""]) {
    assert.deepEqual(importedPaths(text), [], JSON.stringify(text));
  }
  assert.deepEqual(importedPaths("```\ncode\n```\n@AGENTS.md\n```\nmore\n```\n"), ["AGENTS.md"]);
  assert.deepEqual(importedPaths("a stray ` here\n\n@AGENTS.md\n\nand ` there"), ["AGENTS.md"]);
});

// --- Claude Code ---

test("Claude Code without CLAUDE.md reads AGENTS.md directly, and the version needed is stated", () => {
  const r = inspect("claude");
  assert.equal(r.state, "loads");
  assert.match(r.detail, /2\.1\.277 or later/);
});

test("Claude Code with an import loads it: root file, .claude/, CLAUDE.local.md, through another file, or a symlink", () => {
  for (const files of [
    { "CLAUDE.md": "# Mine\n\n@AGENTS.md\n" },
    { "CLAUDE.md": "@./AGENTS.md\r\n" },
    { ".claude/CLAUDE.md": "@../AGENTS.md\n" },
    { "CLAUDE.md": "nothing", "CLAUDE.local.md": "@AGENTS.md\n" },
    { "CLAUDE.md": "@docs/shared.md\n", "docs/shared.md": "@../AGENTS.md\n" }
  ]) assert.equal(inspect("claude", files).state, "loads", JSON.stringify(files));
  const dir = makeProject(RULES);
  fs.symlinkSync("AGENTS.md", path.join(dir, "CLAUDE.md"));
  assert.equal(inspectPolicyLoading(dir, "claude").state, "loads");
});

test("Claude Code with a CLAUDE.md that only mentions AGENTS.md does not load it; the exact line is given", () => {
  const r = inspect("claude", { "CLAUDE.md": "Follow the rules in AGENTS.md.\n" });
  assert.equal(r.state, "does-not-load");
  assert.match(r.detail, /CLAUDE\.md mentions AGENTS\.md but does not import it/);
  assert.match(r.fix, /add this line to CLAUDE\.md, outside any code block: @AGENTS\.md$/);
});

test("Claude Code does not load an import written as code, a wrong path, or a circular import", () => {
  for (const text of ["```\n@AGENTS.md\n```\n", "Use `@AGENTS.md`.\n", "@docs/AGENTS.md\n", "@CLAUDE.md\n"]) assert.equal(inspect("claude", { "CLAUDE.md": text }).state, "does-not-load", text);
  assert.match(inspect("claude", { ".claude/CLAUDE.md": "x" }).fix, /to \.claude\/CLAUDE\.md, outside any code block: @\.\.\/AGENTS\.md$/);
});

test("Claude Code: CLAUDE.local.md or a CLAUDE.md above the project also stops the direct read", () => {
  assert.match(inspect("claude", { "CLAUDE.local.md": "mine" }).fix, /^create CLAUDE\.md here with this line: @AGENTS\.md$/);
  const parent = makeProject({ "CLAUDE.md": "team", "app/AGENTS.md": "rules" });
  const r = inspectPolicyLoading(path.join(parent, "app"), "claude");
  assert.equal(r.state, "does-not-load");
  assert.match(r.detail, /\.\.\/CLAUDE\.md does not import/);
});

test("Claude Code: the personal ~/.claude/CLAUDE.md does not count", () => {
  const home = makeProject({ ".claude/CLAUDE.md": "personal", "app/AGENTS.md": "rules" });
  const r = aief(path.join(home, "app"), ["doctor"], { HOME: home, USERPROFILE: home });
  assert.match(r.out, /✓ Claude Code: configured to load it — read directly/);
});

// --- Gemini CLI ---

test("Gemini CLI: loads through an import or context.fileName, otherwise not; the trust reminder is always there", () => {
  const settings = (value) => ({ ".gemini/settings.json": JSON.stringify(value) });
  const cases = [
    [{}, "does-not-load", /^create GEMINI\.md with this line: @AGENTS\.md$/],
    [{ "GEMINI.md": "Read AGENTS.md\n" }, "does-not-load", /add this line to GEMINI\.md/],
    [{ "GEMINI.md": "```\n@AGENTS.md\n```" }, "does-not-load", /add this line to GEMINI\.md/],
    [{ "GEMINI.md": "@AGENTS.md\n" }, "loads"],
    [{ "GEMINI.md": "@./AGENTS.md\n" }, "loads"],
    [settings({ context: { fileName: "AGENTS.md" } }), "loads"],
    [settings({ context: { fileName: ["GEMINI.md", "AGENTS.md"] } }), "loads"],
    [{ ...settings({ context: { fileName: "TEAM.md" } }), "TEAM.md": "@AGENTS.md" }, "loads"],
    [{ ...settings({ context: { fileName: "TEAM.md" } }), "GEMINI.md": "@AGENTS.md" }, "does-not-load", /add "AGENTS\.md" to context\.fileName/],
    [settings({ hooks: {} }), "does-not-load", /^create GEMINI\.md/],
    [{ ".gemini/settings.json": "{ // comment\n}" }, "unknown", /correct \.gemini\/settings\.json/],
    [settings({ context: "AGENTS.md" }), "unknown", /correct \.gemini\/settings\.json/]
  ];
  for (const [files, state, fix] of cases) {
    const r = inspect("gemini", files);
    assert.equal(r.state, state, JSON.stringify(files));
    if (fix) assert.match(r.fix, fix); else assert.equal(r.fix, null);
    assert.match(r.notes.join(), /AIEF cannot confirm that this one is trusted/);
  }
});

test("Gemini CLI: a context.fileName that is not a name or a list of names is unknown, whatever GEMINI.md says", () => {
  for (const fileName of [null, 123, {}, true, [1, "AGENTS.md"], [null]]) {
    const settings = { ".gemini/settings.json": JSON.stringify({ context: { fileName } }) };
    for (const files of [settings, { ...settings, "GEMINI.md": "@AGENTS.md\n" }]) {
      const r = inspect("gemini", files);
      assert.equal(r.state, "unknown", JSON.stringify(files));
      assert.match(r.detail, /unexpected "context\.fileName"/);
      assert.match(r.fix, /correct \.gemini\/settings\.json/);
    }
  }
  for (const fileName of ["", []]) assert.equal(inspect("gemini", { ".gemini/settings.json": JSON.stringify({ context: { fileName } }) }).state, "does-not-load");
});

test("the import line to add uses / on Windows too", () => {
  assert.equal(importLine("C:\\p\\.claude\\CLAUDE.md", "C:\\p\\AGENTS.md", path.win32), "@../AGENTS.md");
  assert.equal(importLine("C:\\p\\CLAUDE.md", "C:\\p\\AGENTS.md", path.win32), "@AGENTS.md");
  assert.equal(importLine("/p/.claude/CLAUDE.md", "/p/AGENTS.md", path.posix), "@../AGENTS.md");
});

// --- Codex, Cursor, Kiro ---

test("Codex: loads according to its documentation, always marked as untested", () => {
  const plain = inspect("codex");
  assert.equal(plain.state, "loads");
  assert.match(plain.notes.join(), /AIEF has not tested it with a real installation/);
  assert.match(inspect("codex", { "CODEX.md": "x" }).notes.join(), /Codex does not read CODEX\.md/);
  assert.match(inspect("codex", { "AGENTS.md": "x".repeat(33 * 1024) }).notes.join(), /over 32 KiB/);
  const replaced = inspect("codex", { "AGENTS.override.md": "other" });
  assert.equal(replaced.state, "does-not-load");
  assert.match(replaced.notes.join(), /not tested/);
  assert.equal(inspect("codex", { "AGENTS.override.md": "\n" }).state, "loads");
});

test("Cursor and Kiro read AGENTS.md directly", () => {
  assert.equal(inspect("kiro").state, "loads");
  assert.match(inspect("cursor").notes.join(), /not tested/);
});

// --- doctor ---

test("doctor reports every assistant, marks the ones in use, states its limit, writes nothing and exits 0", () => {
  const dir = makeProject({ ...RULES, "CLAUDE.md": "See AGENTS.md" });
  const before = fs.readdirSync(dir, { recursive: true }).sort();
  const r = aief(dir, ["doctor"]);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /! Claude Code: does not load it.*\n {4}To correct it: add this line to CLAUDE\.md.*: @AGENTS\.md\n/);
  assert.match(r.out, /○ Gemini CLI: does not load it — there is no GEMINI\.md\n {4}If you use Gemini CLI: create GEMINI\.md/);
  assert.match(r.out, /✓ Codex: configured to load it/);
  assert.match(r.out, /✓ Cursor: .*[\s\S]*✓ Kiro: /);
  assert.match(r.out, /It cannot prove that an assistant read or followed the policy\./);
  assert.deepEqual(fs.readdirSync(dir, { recursive: true }).sort(), before);
  assert.equal(read(dir, "CLAUDE.md"), "See AGENTS.md");
});

test("doctor says nothing about loading a policy that does not exist", () => {
  const r = aief(makeProject({ "README.md": "x" }), ["doctor"]);
  assert.equal(r.status, 0);
  assert.doesNotMatch(r.out, /Project policy/);
});

test("doctor names a setting of the wrong type instead of crashing", () => {
  for (const [file, value, message] of [
    [".claude/settings.json", { permissions: { deny: 5 } }, /unexpected "permissions\.deny"/],
    [".claude/settings.json", { hooks: { PreToolUse: {} } }, /unexpected "hooks\.PreToolUse"/],
    [".gemini/settings.json", { hooks: { BeforeTool: {} } }, /unexpected "hooks\.BeforeTool"/],
    [".gemini/settings.json", { hooks: [] }, /unexpected "hooks"/]
  ]) {
    const r = aief(makeProject({ ...RULES, [file]: JSON.stringify(value) }), ["doctor"]);
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, message);
  }
});

// --- bootstrap ---

test("bootstrap --assistant gemini creates a one-line GEMINI.md that loads AGENTS.md, once", () => {
  const dir = makeProject({ "README.md": "x" });
  const first = aief(dir, ["bootstrap", "--assistant", "gemini"]);
  assert.equal(first.status, 0, first.out);
  assert.match(first.out, /✓ Created GEMINI\.md/);
  assert.equal(read(dir, "GEMINI.md"), "@AGENTS.md\n");
  assert.equal(inspectPolicyLoading(dir, "gemini").state, "loads");
  assert.match(read(dir, "changes/0001-adopt-aief/evidence.md"), /GEMINI\.md/);
  assert.ok(!has(dir, "CLAUDE.md") && !has(dir, "CODEX.md") && !has(dir, ".gemini"));
  assert.doesNotMatch(aief(dir, ["bootstrap", "--assistant", "gemini"]).out, /GEMINI\.md/);
});

test("bootstrap creates it for a new project and for a saved Gemini preference, and for no other choice", () => {
  const dir = makeProject({ "README.md": "x" });
  assert.equal(aief(dir, ["bootstrap", "app", "--assistant", "gemini"]).status, 0);
  assert.equal(read(dir, "app/GEMINI.md"), "@AGENTS.md\n");
  const saved = makeProject({ "knowledge/assistant.json": JSON.stringify({ defaultAssistant: "gemini" }) });
  aief(saved, ["bootstrap"]);
  assert.ok(has(saved, "GEMINI.md"));
  for (const args of [[], ["--assistant", "claude"], ["--assistant", "codex"], ["--assistant", "cursor"], ["--assistant", "kiro"]]) {
    const other = makeProject({ "README.md": "x" });
    assert.equal(aief(other, ["bootstrap", ...args]).status, 0);
    for (const file of ["GEMINI.md", "CLAUDE.md", "CODEX.md", "CURSOR.md"]) assert.ok(!has(other, file), `${args} ${file}`);
  }
});

test("bootstrap never changes an existing instruction file or Gemini setting; it explains the correction", () => {
  const existing = { "GEMINI.md": "Ours, see AGENTS.md\r\n", "CLAUDE.md": "Claude rules", "CODEX.md": "c", "CURSOR.md": "u", ".gemini/settings.json": "{\"ui\":{}}" };
  const dir = makeProject(existing);
  const r = aief(dir, ["bootstrap", "--assistant", "gemini"]);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /Gemini CLI does not load AGENTS\.md yet.*add this line to GEMINI\.md/);
  for (const [file, content] of Object.entries(existing)) assert.equal(read(dir, file), content, file);
});

test("bootstrap creates no GEMINI.md when context.fileName already decides which files load", () => {
  for (const [fileName, message] of [["AGENTS.md", null], ["TEAM.md", /add "AGENTS\.md" to context\.fileName/]]) {
    const settings = JSON.stringify({ context: { fileName } });
    const dir = makeProject({ ".gemini/settings.json": settings });
    const r = aief(dir, ["bootstrap", "--assistant", "gemini"]);
    assert.equal(r.status, 0, r.out);
    assert.ok(!has(dir, "GEMINI.md"));
    assert.equal(read(dir, ".gemini/settings.json"), settings);
    if (message) assert.match(r.out, message);
  }
});

test("bootstrap says it cannot tell when the Gemini setting cannot be checked, and creates nothing", () => {
  for (const settings of ["{ not json", JSON.stringify({ context: { fileName: null } })]) {
    const dir = makeProject({ ".gemini/settings.json": settings });
    const r = aief(dir, ["bootstrap", "--assistant", "gemini"]);
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /! Cannot tell whether Gemini CLI loads AGENTS\.md: .*correct \.gemini\/settings\.json/);
    assert.doesNotMatch(r.out, /does not load AGENTS\.md/);
    assert.ok(!has(dir, "GEMINI.md"));
    assert.equal(read(dir, ".gemini/settings.json"), settings);
  }
});

test("bootstrap does not write through a GEMINI.md link whose target is missing", () => {
  const dir = makeProject({ "README.md": "x" });
  fs.symlinkSync("elsewhere.md", path.join(dir, "GEMINI.md"));
  const r = aief(dir, ["bootstrap", "--assistant", "gemini"]);
  assert.equal(r.status, 0, r.out);
  assert.ok(!has(dir, "elsewhere.md"));
});
