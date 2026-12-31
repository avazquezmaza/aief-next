import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeProject, aief } from "./helpers/cli-runner.js";
import { ASSISTANTS } from "../src/core/domain/assistants.js";
import { ASSISTANT_FILES } from "../src/core/domain/assistant-resolver.js";
import { SKILL_TARGETS } from "../src/core/domain/assistant-skill.js";
import * as guardrails from "../src/core/domain/guardrails.js";
import { inspectPolicyLoading } from "../src/core/domain/policy-loading.js";

// Every registered assistant (Change 0163: Cursor and Kiro joined Claude, Codex and Gemini).
const assistants = ASSISTANT_FILES;

function fixture(t) {
  const dir = makeProject({ "README.md": "A small library.", "AGENTS.md": "Follow the selected specification." });
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const file of Object.values(assistants)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), "Follow AGENTS.md.\n");
  }
  for (const name of ["first", "second"]) assert.equal(aief(dir, ["new-change", name]).status, 0);
  return dir;
}

// The procedure is the one part of a prompt that legitimately differs: a pointer to an installed
// skill, or the procedure itself (ADR-039 D5).
const PROCEDURE = /\n(?:Follow the aief-change skill \([^)]+\) for the Change procedure\.|Change procedure \(aief-change\):\n\n[\s\S]*?)\n(?=\nWhere results belong:)/;

test("parity covers every registered assistant", () => {
  assert.deepEqual(Object.keys(assistants).sort(), ["claude", "codex", "cursor", "gemini", "kiro"]);
});

// Change 0175: one registry; everything else is derived from it.
const FIELDS = ["name", "instructionFile", "detectedBy", "skill", "guardrail", "starterFile"];

for (const [assistant, descriptor] of Object.entries(ASSISTANTS)) {
  test(`${assistant}: its descriptor states every field, and a policy rule exists for it`, (t) => {
    assert.deepEqual(Object.keys(descriptor), FIELDS);
    for (const field of ["name", "instructionFile", "detectedBy"]) assert.ok(typeof descriptor[field] === "string" && descriptor[field], field);
    if (descriptor.guardrail) assert.deepEqual(Object.keys(descriptor.guardrail), ["settings", "localSettings", "hook", "event", "matcher"]);
    if (descriptor.starterFile) assert.deepEqual(Object.keys(descriptor.starterFile), ["path", "content"]);
    const dir = makeProject({ "AGENTS.md": "rules" });
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    assert.match(inspectPolicyLoading(dir, assistant).state, /^(loads|does-not-load|unknown)$/);
  });
}

test("the constants derived from the registry keep their 4.3.0 values and order", () => {
  assert.deepEqual(Object.entries(ASSISTANT_FILES), [["claude", "CLAUDE.md"], ["gemini", "GEMINI.md"], ["codex", "CODEX.md"], ["cursor", "CURSOR.md"], ["kiro", ".kiro/skills/aief-change/SKILL.md"]]);
  assert.deepEqual(Object.entries(SKILL_TARGETS), [["claude", ".claude/skills/aief-change/SKILL.md"], ["kiro", ".kiro/skills/aief-change/SKILL.md"], ["codex", ".agents/skills/aief-change/SKILL.md"], ["gemini", ".agents/skills/aief-change/SKILL.md"]]);
  assert.deepEqual(guardrails.GUARDRAIL_ASSISTANTS, ["claude", "gemini"]);
  assert.deepEqual([guardrails.settingsPath(false), guardrails.settingsPath(true), guardrails.HOOK_PATH, guardrails.HOOK_MATCHER], [".claude/settings.json", ".claude/settings.local.json", ".claude/hooks/aief-approval-guard.mjs", "Edit|Write|MultiEdit"]);
  assert.deepEqual(guardrails.HOOK_ARGS, ["${CLAUDE_PROJECT_DIR}/.claude/hooks/aief-approval-guard.mjs"]);
  assert.deepEqual([guardrails.GEMINI_SETTINGS_PATH, guardrails.GEMINI_HOOK_PATH, guardrails.GEMINI_HOOK_MATCHER], [".gemini/settings.json", ".gemini/hooks/aief-approval-guard.mjs", "write_file|replace"]);
  assert.equal(guardrails.GEMINI_HOOK_COMMAND, 'node "$GEMINI_PROJECT_DIR/.gemini/hooks/aief-approval-guard.mjs"');
});

test("no other module keeps its own list of assistants", () => {
  const src = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src");
  const names = Object.keys(ASSISTANTS);
  for (const file of fs.readdirSync(src, { recursive: true }).filter((f) => f.endsWith(".js") && !f.endsWith("assistants.js"))) {
    for (const line of fs.readFileSync(path.join(src, file), "utf8").split("\n").filter((l) => !/^\s*\/\//.test(l))) {
      assert.ok(names.filter((n) => new RegExp(`["'|]${n}["'|\\]]`).test(line)).length < 2, `${file}: ${line.trim().slice(0, 120)}`);
    }
  }
});

for (const [assistant, nativeFile] of Object.entries(assistants)) {
  test(`${assistant}: explicit Change selection and native instructions are isolated from other assistants`, (t) => {
    const dir = fixture(t);
    const result = aief(dir, ["prompt", assistant, "--change", "0001"], { AIEF_ASSISTANT: "invalid" });
    assert.equal(result.status, 0, result.out);
    assert.ok(result.out.includes("changes/0001-first/spec.md"));
    assert.match(result.out, nativeLine(assistant, nativeFile));
    assert.ok(!result.out.includes("changes/0002-second"));
    for (const other of Object.values(assistants).filter((file) => file !== nativeFile)) {
      assert.ok(!result.out.includes(`- ${other}`));
    }
    fs.unlinkSync(path.join(dir, nativeFile));
    const fallback = aief(dir, ["prompt", assistant, "--change", "0001"]);
    assert.equal(fallback.status, 0, fallback.out);
    assert.match(fallback.out, /Use AGENTS.md/);
    for (const other of Object.values(assistants)) assert.ok(!fallback.out.includes(`- ${other}`));
  });

  test(`${assistant}: ambiguous Change selection fails and writes nothing`, (t) => {
    const dir = fixture(t);
    const before = fs.readFileSync(path.join(dir, "changes/0001-first/tasks.md"), "utf8");
    const result = aief(dir, ["prompt", assistant]);
    assert.notEqual(result.status, 0);
    assert.match(result.out, /--change/);
    assert.equal(fs.readFileSync(path.join(dir, "changes/0001-first/tasks.md"), "utf8"), before);
  });

  test(`${assistant}: prompting cannot clear human or independent review gates`, (t) => {
    const dir = fixture(t);
    const change = path.join(dir, "changes/0001-first");
    const tasks = "# Tasks\n\n- [x] Implement the requested scope.\n- [ ] (human) Approve outcome.\n- [ ] (review) Review independently.\n";
    fs.writeFileSync(path.join(change, "tasks.md"), tasks);
    fs.writeFileSync(path.join(change, "spec.md"), "# Specification\n\n## Goal\n\nKeep the result stable.\n");
    fs.writeFileSync(path.join(change, "evidence.md"), "# Evidence\n\nImplementation was verified locally. Human and review gates remain open.\n");
    assert.equal(aief(dir, ["prompt", assistant, "--change", "0001"]).status, 0);
    const closed = aief(dir, ["close", "--yes", "--change", "0001"], { AIEF_ASSISTANT: assistant });
    assert.notEqual(closed.status, 0, closed.out);
    assert.match(closed.out, /unchecked task/i);
    assert.equal(fs.readFileSync(path.join(change, "tasks.md"), "utf8"), tasks);
    assert.doesNotMatch(fs.readFileSync(path.join(change, "change.md"), "utf8"), /Closed \(/);
  });

  test(`${assistant}: the prompt points to its installed skill, or carries the procedure when it has none`, (t) => {
    const dir = fixture(t);
    const install = aief(dir, ["skill", "install", assistant]);
    assert.equal(install.status, 0, install.out);
    const { out } = aief(dir, ["prompt", assistant, "--change", "0001"]);
    if (SKILL_TARGETS[assistant]) {
      assert.ok(fs.existsSync(path.join(dir, SKILL_TARGETS[assistant])));
      assert.ok(out.includes(`Follow the aief-change skill (${SKILL_TARGETS[assistant]}) for the Change procedure.`), out);
      assert.doesNotMatch(out, /Change procedure \(aief-change\):/);
    } else {
      assert.match(install.out, new RegExp(`${assistant} has no skill mechanism`));
      assert.match(out, /Change procedure \(aief-change\):\n\n# Working an AIEF Change/);
    }
  });
}

// Where the prompt names an assistant's own file (Change 0191): Kiro's is its skill.
const nativeLine = (assistant, file) => new RegExp(assistant === "kiro" ? `Follow the aief-change skill \\(${file}\\)` : `^- ${file}: `, "m");

test("prompt bodies are identical across assistants apart from their instruction file, policy reminder and procedure", (t) => {
  const dir = fixture(t);
  const prompts = Object.entries(assistants).map(([assistant, file]) => {
    const result = aief(dir, ["prompt", assistant, "--change", "0001"]);
    assert.equal(result.status, 0, result.out);
    assert.match(result.out, PROCEDURE);
    return result.out.replace(new RegExp(`^- ${file}: .*\n`, "m"), "").replace(" If it is not already in your context, read it first.", "").replace(PROCEDURE, "\nPROCEDURE\n");
  });
  for (const body of prompts.slice(1)) assert.equal(body, prompts[0]);
});
