// Change 0175: `aief prompt` in a project that has both CLAUDE.md and
// GEMINI.md — the state `aief bootstrap --assistant gemini` leaves in a project
// that already used Claude Code. It must ask or stop, never choose by itself.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { BIN, makeProject, aief } from "./helpers/cli-runner.js";

const CHANGE = "changes/0001-thing";
const FILES = {
  "README.md": "x\n", "AGENTS.md": "# Rules\n",
  "CLAUDE.md": "@AGENTS.md\n\nOur Claude notes.\r\n", "GEMINI.md": "@AGENTS.md\n",
  [`${CHANGE}/change.md`]: "# Change\n\n## Status\n\nIn Progress\n", [`${CHANGE}/spec.md`]: "# Specification\n",
  [`${CHANGE}/tasks.md`]: "# Tasks\n\n- [ ] Do\n", [`${CHANGE}/evidence.md`]: "# Evidence\n\nPending.\n"
};
const NO_ENV = { AIEF_ASSISTANT: "" };
const snapshot = (dir) => Object.fromEntries(fs.readdirSync(dir, { recursive: true }).sort()
  .filter((file) => fs.statSync(path.join(dir, file)).isFile()).map((file) => [file, fs.readFileSync(path.join(dir, file), "utf8")]));

// Runs a command and checks that no file was created, changed or removed.
function untouched(dir, run) {
  const before = snapshot(dir);
  const result = run();
  assert.deepEqual(snapshot(dir), before);
  return result;
}

function targets(out, id) {
  const [own, other] = id === "claude" ? ["CLAUDE.md", "GEMINI.md"] : ["GEMINI.md", "CLAUDE.md"];
  assert.match(out, new RegExp(`^- ${own.replace(".", "\\.")}$`, "m"));
  assert.doesNotMatch(out, new RegExp(`^- ${other.replace(".", "\\.")}$`, "m"));
}

// Simulated terminal: tests what AIEF does with an answer where no real one can
// be opened. prompt-terminal.test.js (Change 0176) uses a real terminal.
function answer(dir, input) {
  const terminal = "data:text/javascript,import tty from 'node:tty'; tty.isatty = () => true;";
  const r = spawnSync(process.execPath, ["--import", terminal, BIN, "prompt"], { cwd: dir, input, encoding: "utf8", env: { ...process.env, ...NO_ENV } });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

test("without a terminal it stops, names both and gives the three ways to choose", () => {
  const dir = makeProject(FILES);
  const r = untouched(dir, () => aief(dir, ["prompt"], NO_ENV));
  assert.equal(r.status, 1);
  assert.match(r.out, /Multiple assistant files detected \(claude, gemini\)/);
  for (const way of ["aief prompt <name>", "AIEF_ASSISTANT=<name> aief prompt", "aief prompt --set-assistant <name>"]) assert.ok(r.out.includes(way), way);
  assert.doesNotMatch(r.out, /Copy this prompt/);
});

test("interactive: it asks, uses the answer for that run only and saves nothing", () => {
  const dir = makeProject(FILES);
  for (const [typed, id] of [["gemini\n", "gemini"], ["Claude\n", "claude"]]) {
    const r = untouched(dir, () => answer(dir, typed));
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /Which one should this prompt target — claude\/gemini\? /);
    assert.match(r.out, new RegExp(`"${id}" was chosen interactively for this run only — nothing was saved`));
    targets(r.out, id);
  }
});

test("interactive: no answer or one that is not offered stops without a prompt", () => {
  const dir = makeProject(FILES);
  for (const typed of ["", "\n", "1\n", "codex\n", "claude gemini\n"]) {
    const r = untouched(dir, () => answer(dir, typed));
    assert.equal(r.status, 1, JSON.stringify(typed));
    assert.match(r.out, /No valid selection made among: claude, gemini/);
    assert.doesNotMatch(r.out, /Copy this prompt/);
  }
});

test("an explicit name, AIEF_ASSISTANT and a saved default each choose, in that order", () => {
  const dir = makeProject(FILES);
  for (const id of ["claude", "gemini"]) {
    const other = id === "claude" ? "gemini" : "claude";
    const saved = makeProject({ ...FILES, "knowledge/assistant.json": JSON.stringify({ defaultAssistant: other }) });
    for (const [project, args, env, expected] of [
      [dir, ["prompt", id], NO_ENV, id],
      [dir, ["prompt", "--assistant", id], NO_ENV, id],
      [dir, ["prompt"], { AIEF_ASSISTANT: id }, id],
      [saved, ["prompt"], NO_ENV, other],
      [saved, ["prompt"], { AIEF_ASSISTANT: id }, id],
      [saved, ["prompt", id], { AIEF_ASSISTANT: other }, id]
    ]) {
      const r = untouched(project, () => aief(project, args, env));
      assert.equal(r.status, 0, r.out);
      targets(r.out, expected);
    }
  }
});

test("--show-assistant says the choice is open", () => {
  const dir = makeProject(FILES);
  const r = untouched(dir, () => aief(dir, ["prompt", "--show-assistant"], NO_ENV));
  assert.match(r.out, /ambiguous — multiple native files detected \(claude, gemini\)/);
});

test("adding Gemini to a Claude project keeps CLAUDE.md, and then a bare prompt stops instead of choosing", () => {
  const dir = makeProject(FILES);
  fs.rmSync(path.join(dir, "GEMINI.md"));
  targets(aief(dir, ["prompt"], NO_ENV).out, "claude");
  assert.equal(aief(dir, ["bootstrap", "--assistant", "gemini"], NO_ENV).status, 0);
  assert.equal(fs.readFileSync(path.join(dir, "CLAUDE.md"), "utf8"), FILES["CLAUDE.md"]);
  assert.equal(fs.readFileSync(path.join(dir, "GEMINI.md"), "utf8"), "@AGENTS.md\n");
  const r = aief(dir, ["prompt", "--change", "0001"], NO_ENV);
  assert.equal(r.status, 1);
  assert.match(r.out, /\(claude, gemini\)/);
});
