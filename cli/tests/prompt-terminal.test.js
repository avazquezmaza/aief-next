// Change 0176: `aief prompt` in a real terminal. AIEF runs inside a
// pseudo-terminal and the answer is typed after the question appears, so these
// tests cover what a simulated stdin cannot: that the command waits for it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { BIN, POSIX, makeProject } from "./helpers/cli-runner.js";

const PTY = path.join(path.dirname(fileURLToPath(import.meta.url)), "helpers", "pty.py");
// Node cannot open a pseudo-terminal by itself; Python's standard library can.
// Without it the tests are skipped, except in CI, where they must run.
const available = POSIX && spawnSync("python3", ["--version"]).status === 0;
const options = { skip: available || (POSIX && process.env.CI) ? false : "needs python3 on Linux or macOS to open a terminal" };

const CHANGE = "changes/0001-thing";
const BASE = {
  "README.md": "x\n", "AGENTS.md": "# Rules\n",
  [`${CHANGE}/change.md`]: "# Change\n\n## Status\n\nIn Progress\n", [`${CHANGE}/spec.md`]: "# Specification\n",
  [`${CHANGE}/tasks.md`]: "# Tasks\n\n- [ ] Do\n", [`${CHANGE}/evidence.md`]: "# Evidence\n\nPending.\n"
};
const CLAUDE = { "CLAUDE.md": "@AGENTS.md\n\nOur Claude notes.\r\n" };
const GEMINI = { "GEMINI.md": "@AGENTS.md\n\nOur Gemini notes.\n" };
const BOTH = { ...BASE, ...CLAUDE, ...GEMINI };
const QUESTION = "Which one should this prompt target — claude/gemini? ";
const NOT_ANSWERED = 97;

const snapshot = (dir) => Object.fromEntries(fs.readdirSync(dir, { recursive: true }).sort()
  .filter((file) => fs.statSync(path.join(dir, file)).isFile()).map((file) => [file, fs.readFileSync(path.join(dir, file), "utf8")]));

// Runs `aief <args>` in a terminal; `typed` is null when no question is expected.
// Whatever happens, no file of the project may change.
function terminal(files, typed, { args = ["prompt"], env = {} } = {}) {
  const dir = makeProject(files);
  const before = snapshot(dir);
  const r = spawnSync("python3", ["-I", PTY, typed ?? "", typed === null ? "" : QUESTION, process.execPath, BIN, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, AIEF_ASSISTANT: "", ...env } });
  assert.notEqual(r.status, NOT_ANSWERED, `ended before the question could be answered:\n${r.stdout}${r.stderr}`);
  assert.deepEqual(snapshot(dir), before);
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

function targets(r, id) {
  assert.equal(r.status, 0, r.out);
  const files = { claude: "CLAUDE.md", gemini: "GEMINI.md" };
  for (const [assistant, file] of Object.entries(files)) assert.equal(new RegExp(`^- ${file}: `, "m").test(r.out), assistant === id, `${file}\n${r.out}`);
}

for (const [typed, id] of [["claude\n", "claude"], ["gemini\n", "gemini"], ["  Gemini \n", "gemini"]]) {
  test(`both files, the user types ${JSON.stringify(typed)}: that assistant, for this run only`, options, () => {
    const r = terminal(BOTH, typed);
    targets(r, id);
    assert.ok(r.out.includes(`"${id}" was chosen interactively for this run only — nothing was saved`));
  });
}

for (const [name, typed] of [["just Enter", "\n"], ["Ctrl+D", "\x04"], ["a number", "1\n"], ["an assistant not offered", "codex\n"], ["both names", "claude gemini\n"]]) {
  test(`both files, the user types ${name}: it stops, with no prompt and no default`, options, () => {
    const r = terminal(BOTH, typed);
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /No valid selection made among: claude, gemini/);
    assert.doesNotMatch(r.out, /Copy this prompt/);
  });
}

test("both files, the user presses Ctrl+C: the command is interrupted, with no prompt", options, () => {
  const r = terminal(BOTH, "\x03");
  assert.equal(r.status, 130, r.out);
  assert.doesNotMatch(r.out, /Copy this prompt/);
});

test("one file only: that assistant, without asking", options, () => {
  for (const [files, id] of [[CLAUDE, "claude"], [GEMINI, "gemini"]]) {
    const r = terminal({ ...BASE, ...files }, null);
    targets(r, id);
    assert.doesNotMatch(r.out, /Which one/);
  }
});

test("both files and a name, AIEF_ASSISTANT or a saved default: used without asking", options, () => {
  for (const id of ["claude", "gemini"]) {
    const saved = { ...BOTH, "knowledge/assistant.json": JSON.stringify({ defaultAssistant: id }) };
    for (const r of [
      terminal(BOTH, null, { args: ["prompt", id] }),
      terminal(BOTH, null, { args: ["prompt", "--assistant", id] }),
      terminal(BOTH, null, { env: { AIEF_ASSISTANT: id } }),
      terminal(saved, null)
    ]) {
      targets(r, id);
      assert.doesNotMatch(r.out, /Which one/);
    }
  }
});

test("both files and no terminal: it stops at once and lists the ways to choose, even with an answer piped in", () => {
  for (const stdio of ["ignore", "pipe"]) {
    const dir = makeProject(BOTH);
    const before = snapshot(dir);
    const r = spawnSync(process.execPath, [BIN, "prompt"], { cwd: dir, input: stdio === "pipe" ? "gemini\n" : undefined, stdio: [stdio, "pipe", "pipe"], encoding: "utf8", timeout: 20000, env: { ...process.env, AIEF_ASSISTANT: "" } });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no interactive terminal to choose/);
    assert.match(r.stderr, /aief prompt <name>[\s\S]*AIEF_ASSISTANT=<name> aief prompt[\s\S]*aief prompt --set-assistant <name>/);
    assert.equal(r.stdout.includes("Copy this prompt"), false);
    assert.deepEqual(snapshot(dir), before);
  }
});
