// Notices for what AIEF 5.0 retires (Change 0181): on stderr, and nothing else changes.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { BIN, makeProject } from "./helpers/cli-runner.js";
import { listSkillDescriptors } from "../src/core/services/skill-service.js";

const dir = makeProject({
  "README.md": "x\n", "AGENTS.md": "x\n", "changes/0001-t/change.md": "# Change\n\n## Type\n\nFix\n", "changes/0001-t/spec.md": "# Specification\n",
  "changes/0001-t/tasks.md": "# Tasks\n\n- [ ] do\n", "changes/0001-t/evidence.md": "# Evidence\n\n## Summary\n\nPending.\n"
});
const run = (...args) => { const r = spawnSync(process.execPath, [BIN, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, AIEF_ASSISTANT: "" } }); return { status: r.status, out: r.stdout, err: r.stderr }; };
const plain = run("prompt");

test("a prompt without retired options has no notice", () => {
  assert.equal(plain.status, 0, plain.err);
  assert.doesNotMatch(plain.out + plain.err, /retired/);
});

test("--profile gives the notice on stderr and still sets the role in the prompt", () => {
  const r = run("prompt", "--profile", "architect");
  assert.equal(r.status, 0);
  assert.equal(r.err.trim(), "! --profile is retired in AIEF 5.0. Instead: say in your request whether the assistant should implement or review.");
  assert.equal(r.out, plain.out.replace("Act as the developer profile", "Act as the architect profile"));
});

test("every registered Skill names its replacement, and its output stays", () => {
  const skills = listSkillDescriptors();
  assert.ok(skills.length > 0);
  for (const { id } of skills) {
    const r = run("prompt", "--skill", id);
    assert.equal(r.status, 0, r.err);
    assert.match(r.err, new RegExp(`! --skill ${id} is retired in AIEF 5\\.0\\. Instead: (?!undefined)\\S`));
    assert.match(r.out, new RegExp(`Skill: ${id}`));
  }
});

test("an unknown Skill gives its error, without a notice", () => {
  const r = run("prompt", "--skill", "nope");
  assert.equal(r.status, 1);
  assert.match(r.err, /Unknown Skill "nope"/);
  assert.doesNotMatch(r.err, /retired/);
});

test("--list-skills and use-profile give the notice and still work", () => {
  const list = run("prompt", "--list-skills");
  assert.match(list.err, /^! --list-skills is retired/);
  assert.match(list.out, /adversarial-review/);
  const profile = run("use-profile", "reviewer");
  assert.equal(profile.status, 0);
  assert.match(profile.err, /^! use-profile is retired/);
  assert.equal(profile.out, "Use AGENTS.md.\n\nAct as the reviewer profile.\n\nWork only on the active Change.\n\n");
});

test("AIEF does not recommend a retired option", () => {
  for (const args of [["help", "prompt"], ["help", "analyze"], ["prompt", "nobody"]]) {
    const r = run(...args);
    const text = r.out + r.err;
    assert.doesNotMatch(text, /--profile/, args.join(" "));
  }
});
