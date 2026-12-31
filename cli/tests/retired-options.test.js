// What AIEF 5.0 retired (Changes 0181, 0189, 0190): messages on stderr.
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

test("--profile is accepted without effect, with a notice on stderr", () => {
  const r = run("prompt", "--profile", "architect");
  assert.equal(r.status, 0);
  assert.equal(r.err.trim(), "! --profile has no effect since AIEF 5.0. Instead: say in your request whether the assistant should implement or review.");
  assert.equal(r.out, plain.out);
  assert.doesNotMatch(plain.out, /profile/i);
});

test("prompt --skill and --list-skills name what replaces them, print no prompt and exit 1", () => {
  for (const [args, instead] of [
    [["--skill", "adversarial-review"], /aief prompt --review --change <id>/], [["--skill", "change-context"], /aief status --change <id>/],
    [["--skill", "architecture-definition"], /aief prompt --change <id>, or the aief-change skill, under Definition Changes/],
    [["--skill", "data-definition"], /aief prompt --change <id>, or the aief-change skill, under Definition Changes/],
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

test("prompt --skill without an id, or with an empty one, also gets the removal message", () => {
  for (const args of [["--skill"], ["--skill", ""], ["--skill="], ["--skill", "--change", "0001"]]) {
    const r = run("prompt", ...args);
    assert.equal(r.status, 1, args.join(" "));
    assert.equal(r.err, "--skill was removed in AIEF 5.0. Instead: the skills of your assistant (aief-change, aief-review).\n");
    assert.equal(r.out, "");
  }
  assert.match(run("prompt", "--skill=change-context").err, /^--skill change-context was removed .* aief status --change <id>\.$/m);
});

test("prompt --review: no note about a file it does not use, and a hint that keeps --review", () => {
  assert.equal(run("prompt", "gemini", "--review", "--change", "0001").err, "");
  assert.match(run("prompt", "gemini", "--change", "0001").err, /GEMINI\.md not found/);
  const two = makeProject({ "AGENTS.md": "x\n", "changes/0001-a/change.md": "# Change\n", "changes/0002-b/change.md": "# Change\n" });
  const hint = (...args) => { const r = spawnSync(process.execPath, [BIN, ...args], { cwd: two, encoding: "utf8", env: { ...process.env, AIEF_ASSISTANT: "" } }); return r.stdout + r.stderr; };
  assert.match(hint("prompt", "cursor", "--review"), /aief prompt cursor --review --change /);
  assert.match(hint("prompt", "cursor"), /aief prompt cursor --change /);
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

test("use-profile and its help name what replaces them and exit 1", () => {
  for (const args of [["use-profile"], ["use-profile", "reviewer"], ["help", "use-profile"]]) {
    const r = run(...args);
    assert.equal(r.status, 1, args.join(" "));
    assert.equal(r.err, "use-profile was removed in AIEF 5.0. Instead: say in your request whether the assistant should implement or review.\n");
    assert.equal(r.out, "");
  }
});

test("a profiles/ folder of the project is not touched", () => {
  const own = makeProject({ "README.md": "x\n", "profiles/README.md": "ours\n", "profiles/dba.md": "ours too\n" });
  assert.equal(spawnSync(process.execPath, [BIN, "bootstrap"], { cwd: own, encoding: "utf8" }).status, 0);
  assert.deepEqual(fs.readdirSync(path.join(own, "profiles")).sort(), ["README.md", "dba.md"]);
  assert.equal(fs.readFileSync(path.join(own, "profiles/README.md"), "utf8"), "ours\n");
});

test("AIEF does not recommend a retired option", () => {
  for (const args of [["help", "prompt"], ["help", "analyze"], ["prompt", "nobody"]]) {
    const r = run(...args);
    const text = r.out + r.err;
    assert.doesNotMatch(text, /--profile/, args.join(" "));
  }
});
