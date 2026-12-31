// Notices for what AIEF 5.0 retires (Change 0181), on stderr, and what it already removed (Change 0189).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { BIN, makeProject } from "./helpers/cli-runner.js";
import { skillProcedure, REVIEW_SKILL } from "../src/core/domain/assistant-skill.js";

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

test("prompt --skill and --list-skills name what replaces them, print no prompt and exit 1", () => {
  for (const [args, instead] of [
    [["--skill", "adversarial-review"], /aief prompt --review --change <id>/], [["--skill", "change-context"], /aief status --change <id>/],
    [["--skill", "architecture-definition"], /aief-change skill, under Definition Changes/], [["--skill", "data-definition"], /aief-change skill, under Definition Changes/],
    [["--skill", "nope"], /the skills of your assistant/], [["--skill", "toString"], /the skills of your assistant/], [["--list-skills"], /your assistant lists its own skills/]
  ]) {
    const r = run("prompt", ...args);
    assert.equal(r.status, 1, args.join(" "));
    assert.match(r.err, new RegExp(`^${args.join(" ")} was removed in AIEF 5\\.0\\. Instead: `));
    assert.match(r.err, instead);
    assert.doesNotMatch(r.err, /undefined/);
    assert.equal(r.out, "");
  }
});

test("prompt --review: the review text for any assistant, or the installed skill; it writes nothing", () => {
  const evidence = path.join(dir, "changes/0001-t/evidence.md");
  const before = fs.readFileSync(evidence, "utf8");
  for (const args of [[], ["cursor"], ["claude"]]) {
    const r = run("prompt", ...args, "--review", "--change", "0001");
    assert.equal(r.status, 0, r.err);
    assert.match(r.out, /Review this Change independently\. Do not modify its code[^\n]*\n\nchanges\/0001-t\n/);
    assert.ok(r.out.includes(skillProcedure(REVIEW_SKILL).trim()), args.join());
    assert.doesNotMatch(r.out, /# Working an AIEF Change|Act as the/);
  }
  assert.equal(run("skill", "install", "claude").status, 0);
  const pointed = run("prompt", "claude", "--review").out;
  assert.match(pointed, /Follow the aief-review skill \(\.claude\/skills\/aief-review\/SKILL\.md\)/);
  assert.ok(!pointed.includes("# Reviewing an AIEF Change"));
  assert.ok(run("prompt", "cursor", "--review").out.includes("# Reviewing an AIEF Change"));
  assert.equal(fs.readFileSync(evidence, "utf8"), before);
});

test("use-profile gives the notice and still works", () => {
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
