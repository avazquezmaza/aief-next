// Change 0193 (ADR-052): `aief bootstrap` offers the approval guard in a real
// terminal, installs it only after a yes, and never asks anywhere else.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { BIN, POSIX, makeProject, aief, aiefWithInput } from "./helpers/cli-runner.js";

const PTY = path.join(path.dirname(fileURLToPath(import.meta.url)), "helpers", "pty.py");
const available = POSIX && spawnSync("python3", ["--version"]).status === 0;
const options = { skip: available || (POSIX && process.env.CI) ? false : "needs python3 on Linux or macOS to open a terminal" };
const QUESTION = "Install it? [y/N]: ";
const CLAUDE_HOOK = ".claude/hooks/aief-approval-guard.mjs";
const GEMINI_HOOK = ".gemini/hooks/aief-approval-guard.mjs";

// `typed` is null when no question is expected.
function terminal(dir, typed, args = ["bootstrap"], env = {}) {
  const r = spawnSync("python3", ["-I", PTY, typed ?? "", typed === null ? "" : QUESTION, process.execPath, BIN, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, CI: "", ...env } });
  assert.notEqual(r.status, 97, `the question never appeared:\n${r.stdout}${r.stderr}`);
  assert.notEqual(r.status, 98, `it kept waiting:\n${r.stdout}${r.stderr}`);
  if (typed === null) assert.ok(!r.stdout.includes(QUESTION), r.stdout);
  return { status: r.status, out: r.stdout };
}
const has = (dir, file) => fs.existsSync(path.join(dir, file));
const json = (dir, file) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));

test("yes: installs and registers the guard for Claude Code, and nothing else", options, () => {
  for (const typed of ["y\n", " YES \n"]) {
    const dir = makeProject({ ".claude/settings.json": JSON.stringify({ model: "x", permissions: { deny: ["Read(a)"] } }) });
    const r = terminal(dir, typed);
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /approval guard for Claude Code\./);
    assert.match(r.out, /✓ Registered the approval guard as a PreToolUse hook in \.claude\/settings\.json/);
    assert.match(r.out, /mitigation, not a guarantee.*Restart Claude Code/);
    assert.match(r.out, /Next steps:/);
    const settings = json(dir, ".claude/settings.json");
    assert.equal(settings.hooks.PreToolUse.length, 1);
    assert.equal(settings.model, "x");
    assert.deepEqual(settings.permissions, { deny: ["Read(a)"] }, "the question does not mention credential rules, so none is added");
    assert.ok(!has(dir, ".gemini"));
    assert.match(aief(dir, ["doctor"]).out, /✓ Approval guard hook installed and registered/);
  }
});

test("the installed guard refuses an edit that checks a (human) box, in Claude Code and Gemini CLI", options, () => {
  const dir = makeProject({ "GEMINI.md": "@AGENTS.md\n", "changes/0001-x/tasks.md": "# Tasks\n\n- [ ] (human) Owner approves\n" });
  assert.match(terminal(dir, "y\n").out, /approval guard for Claude Code and Gemini CLI\./);
  const input = { file_path: path.join(dir, "changes/0001-x/tasks.md"), old_string: "- [ ] (human)", new_string: "- [x] (human)" };
  const run = (hook, event, env) => spawnSync(process.execPath, [path.join(dir, hook)], { cwd: dir, input: JSON.stringify(event), encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: "", ...env } });
  assert.equal(run(CLAUDE_HOOK, { hook_event_name: "PreToolUse", tool_name: "Edit", tool_input: input }, { CLAUDE_PROJECT_DIR: dir }).status, 2);
  const gemini = run(GEMINI_HOOK, { hook_event_name: "BeforeTool", tool_name: "replace", tool_input: input }, { GEMINI_PROJECT_DIR: dir });
  assert.equal(JSON.parse(gemini.stdout).decision, "deny");
  assert.equal(json(dir, ".gemini/settings.json").hooks.BeforeTool.length, 1);
});

for (const [name, typed, status] of [["just Enter", "\n", 0], ["n", "n\n", 0], ["Ctrl+D", "\x04", 0], ["something else", "maybe\n", 0], ["Ctrl+C", "\x03", 130]]) {
  test(`${name}: the project is complete and has no guard`, options, () => {
    const dir = makeProject();
    const r = terminal(dir, typed);
    assert.equal(r.status, status, r.out);
    for (const file of ["AGENTS.md", "knowledge/skills.md", "changes/0001-adopt-aief/evidence.md", ".claude/skills/aief-change/SKILL.md"]) assert.ok(has(dir, file), file);
    assert.ok(!has(dir, CLAUDE_HOOK));
    assert.ok(!has(dir, ".claude/settings.json"));
    if (status === 0) assert.match(r.out, /not installed\. To add it later: aief guardrails install --approval-hook/);
  });
}

test("without a terminal, in CI or with the output elsewhere: no question and no guard", options, () => {
  const check = (dir, out) => { assert.ok(!out.includes(QUESTION)); assert.ok(!has(dir, CLAUDE_HOOK)); };
  let dir = makeProject();
  check(dir, aief(dir, ["bootstrap"]).out);
  dir = makeProject();
  check(dir, aiefWithInput(dir, ["bootstrap"], "y\ny\n", { CI: "" }).out);
  dir = makeProject();
  check(dir, terminal(dir, null, ["bootstrap"], { CI: "true" }).out);
  // Input is a terminal, output is a file.
  dir = makeProject();
  spawnSync("python3", ["-I", PTY, "", "", "sh", "-c", `"${process.execPath}" "${BIN}" bootstrap > out.txt`], { cwd: dir, encoding: "utf8", env: { ...process.env, CI: "" } });
  check(dir, fs.readFileSync(path.join(dir, "out.txt"), "utf8"));
  assert.ok(has(dir, "AGENTS.md"));
});

test("it asks only for assistants with a guard, and only when the project has none", options, () => {
  for (const id of ["codex", "kiro", "cursor"]) terminal(makeProject(), null, ["bootstrap", "--assistant", id]);
  const gemini = makeProject();
  assert.match(terminal(gemini, "y\n", ["bootstrap", "--assistant", "gemini"]).out, /approval guard for Gemini CLI\./);
  assert.ok(has(gemini, GEMINI_HOOK) && !has(gemini, CLAUDE_HOOK));
  terminal(gemini, null, ["bootstrap", "--assistant", "gemini"]);
  const local = makeProject();
  aief(local, ["guardrails", "install", "--approval-hook", "--local"]);
  terminal(local, null);
  fs.rmSync(path.join(local, CLAUDE_HOOK));
  terminal(local, null);
});

test("a settings file that cannot be read stays as it is, and the reason is shown", options, () => {
  const dir = makeProject({ ".claude/settings.json": "{ not json" });
  const r = terminal(dir, "y\n");
  assert.match(r.out, /! Approval guard not installed: \.claude\/settings\.json is not valid JSON/);
  assert.equal(fs.readFileSync(path.join(dir, ".claude/settings.json"), "utf8"), "{ not json");
  assert.ok(!has(dir, CLAUDE_HOOK));
});

test("a new project (bootstrap <name>) gets the guard inside it", options, () => {
  const dir = makeProject();
  assert.equal(terminal(dir, "y\n", ["bootstrap", "app"]).status, 0);
  assert.ok(has(dir, `app/${CLAUDE_HOOK}`) && !has(dir, ".claude"));
});

test("--interactive: the guard question comes first, then the usual one", options, () => {
  const dir = makeProject();
  const r = terminal(dir, "n\ns\n", ["bootstrap", "--interactive"]);
  assert.equal(r.status, 0, r.out);
  assert.ok(r.out.indexOf(QUESTION) < r.out.indexOf("Create your first Change now?"));
  assert.match(r.out, /Next steps:/);
});
