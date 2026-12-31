// How much a Change documents: --depth, aief grow and the signals of a Light
// Change that may be too small for its work (Change 0185, ADR-046).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { makeProject, aief } from "./helpers/cli-runner.js";

const root = { "README.md": "x\n", "AGENTS.md": "x\n", "knowledge/decisions.md": "x\n" };
const NAME = "0001-fix-typo";
const at = (dir, file) => path.join(dir, "changes", NAME, file);
const files = (dir) => fs.readdirSync(path.join(dir, "changes", NAME)).sort();
const FOUR = ["change.md", "evidence.md", "spec.md", "tasks.md"];
const create = (dir, ...args) => aief(dir, ["new-change", "fix typo", "--no-branch", ...args]);
const light = (...args) => { const dir = makeProject(root); assert.equal(create(dir, "--depth", "light", ...args).status, 0); return dir; };
const DONE = "# Change\n\n## Type\n\nFix\n\n## Scope\n\nOne sentence.\n\n## Why light\n\nEasy to undo.\n\n## Acceptance Criteria\n\n- [x] It is right.\n\n## Verification\n\n- `npm test`: pass.\n";

// --- creation ---

test("--depth light creates only change.md; it is valid from the start and closes when filled in", () => {
  const dir = light("--type", "fix");
  assert.deepEqual(files(dir), ["change.md"]);
  const changeMd = fs.readFileSync(at(dir, "change.md"), "utf8");
  assert.match(changeMd, /## Type\n\nFix\n\n## Objective\n\nfix typo\n/);
  const verify = aief(dir, ["verify"]);
  assert.equal(verify.status, 0, verify.out);
  const close = aief(dir, ["close", "--yes"]);
  assert.equal(close.status, 1);
  for (const pending of [/Verification has not been completed/, /Scope is empty/, /Why light is empty/, /Acceptance Criteria is empty/]) assert.match(close.out, pending);
  fs.writeFileSync(at(dir, "change.md"), changeMd.replace("## Scope\n\n-", "## Scope\n\nOne sentence.").replace("## Why light\n\n-", "## Why light\n\nEasy to undo.")
    .replace("- [ ]", "- [x] It is right.").replace("Pending.", "- `npm test`: pass."));
  assert.equal(aief(dir, ["close", "--yes"]).status, 0);
});

test("without --depth, or with normal, a Change has four files and the short templates", () => {
  for (const args of [[], ["--depth", "Normal"]]) {
    const dir = makeProject(root);
    assert.equal(create(dir, ...args).status, 0);
    assert.deepEqual(files(dir), FOUR);
    const text = FOUR.map((file) => fs.readFileSync(at(dir, file), "utf8")).join("\n");
    assert.doesNotMatch(text, /## (Success Criteria|Goal|Lessons Learned)/);
    assert.deepEqual(fs.readFileSync(at(dir, "evidence.md"), "utf8").match(/^## .*/gm), ["## Summary", "## Verification"]);
  }
});

test("--depth full adds design.md and two approvals that block the close", () => {
  const dir = makeProject(root);
  assert.match(create(dir, "--depth", "full").out, /edit change\.md, spec\.md and design\.md/);
  assert.deepEqual(files(dir), ["change.md", "design.md", "evidence.md", "spec.md", "tasks.md"]);
  const { out } = aief(dir, ["verify", "--strict"]);
  assert.match(out, /unresolved required human decision: Approve design\.md/);
  assert.match(out, /unresolved required independent review: Independent review of the result/);
});

test("--depth is refused before anything is written when it is unknown or does not apply", () => {
  for (const [args, message] of [
    [["--depth", "huge"], /unknown depth "huge"\. Valid depths: light, normal, full/],
    [["--depth", "constructor"], /unknown depth/],
    [["--depth", "light", "--type", "analysis"], /does not apply to --type analysis/],
    [["--depth", "full", "--type", "definition"], /does not apply to --type definition/]
  ]) {
    const dir = makeProject(root);
    const { status, out } = create(dir, ...args);
    assert.equal(status, 1);
    assert.match(out, message);
    assert.equal(fs.existsSync(path.join(dir, "changes", NAME)), false);
  }
  assert.equal(create(makeProject(root), "--depth", "normal", "--type", "definition").status, 0);
});

test("--depends-on works in a Light Change", () => {
  const dir = makeProject(root);
  aief(dir, ["new-change", "base", "--no-branch"]);
  aief(dir, ["new-change", "small", "--no-branch", "--depth", "light", "--depends-on", "1"]);
  assert.match(aief(dir, ["status", "--graph"]).out, /- 0002-small -> 0001-base/);
  assert.match(aief(dir, ["status", "--change", "0002"]).out, /Depth: light/);
});

// --- growth ---

test("grow adds the three files, keeps change.md byte for byte and says what to move", () => {
  const dir = light();
  fs.writeFileSync(at(dir, "change.md"), DONE);
  const { status, out } = aief(dir, ["grow"]);
  assert.equal(status, 0, out);
  assert.deepEqual(files(dir), FOUR);
  assert.equal(fs.readFileSync(at(dir, "change.md"), "utf8"), DONE);
  for (const step of [/Acceptance Criteria: move them to spec\.md/, /Verification: move it to evidence\.md/, /Why light: remove it/]) {
    assert.match(out, step);
    assert.match(aief(dir, ["verify"]).out, step);
    assert.match(aief(dir, ["close"]).out, step);
  }
});

test("grow continues after an interruption and never overwrites", () => {
  const dir = light();
  fs.writeFileSync(at(dir, "spec.md"), "mine\n");
  assert.match(aief(dir, ["verify"]).out, /tasks\.md missing/);
  const { status, out } = aief(dir, ["grow", "--change", "0001"]);
  assert.equal(status, 0, out);
  assert.doesNotMatch(out, /Created .*spec\.md/);
  assert.equal(fs.readFileSync(at(dir, "spec.md"), "utf8"), "mine\n");
  assert.deepEqual(files(dir), FOUR);
  assert.match(aief(dir, ["grow", "0001"]).out, /already has the four files/);
});

test("an approval or a criterion left in change.md stops the close until it is moved", () => {
  const four = (changeMd) => makeProject({ ...root,
    [`changes/${NAME}/change.md`]: changeMd,
    [`changes/${NAME}/spec.md`]: "# Specification\n\n## Requirements\n\n- a\n\n## Acceptance Criteria\n\n- [x] ok\n",
    [`changes/${NAME}/tasks.md`]: "# Tasks\n\n- [x] done\n",
    [`changes/${NAME}/evidence.md`]: "# Evidence\n\n## Summary\n\nx\n\n## Verification\n\n- `npm test`\n" });
  const left = "# Change\n\n## Scope\n\nx\n\n## Acceptance Criteria\n\n- [ ] (human) Approve\n";
  assert.equal(aief(four(left), ["close", "--yes"]).status, 1);
  assert.equal(aief(four("# Change\n\n## Scope\n\nx\n"), ["close", "--yes"]).status, 0);
  // Verification alone is ordinary text, and a closed Change is not judged.
  assert.equal(aief(four("# Change\n\n## Scope\n\nx\n\n## Verification\n\nHow it will be checked.\n"), ["close", "--yes"]).status, 0);
  assert.doesNotMatch(aief(four(`${left}\n## Status\n\nClosed (2026-01-01)\n`), ["verify"]).out, /still has/);
});

test("grow refuses a closed Change, one without change.md, and an unknown one", () => {
  const closed = light();
  fs.writeFileSync(at(closed, "change.md"), `${DONE}\n## Status\n\nClosed (2026-01-01)\n`);
  const noChange = makeProject({ ...root, [`changes/${NAME}/spec.md`]: "x\n" });
  for (const [dir, message] of [[closed, /is closed\. Nothing was written/], [noChange, /has no change\.md\. Nothing was written/]]) {
    const before = files(dir);
    const { status, out } = aief(dir, ["grow", "--change", "0001"]);
    assert.equal(status, 1);
    assert.match(out, message);
    assert.deepEqual(files(dir), before);
  }
  for (const args of [["grow", "--change", "0009"], ["grow", "0009"]]) {
    const dir = light();
    assert.equal(aief(dir, args).status, 1);
    assert.deepEqual(files(dir), ["change.md"]);
  }
});

// --- signals ---

const git = (dir, ...args) => {
  const result = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
};
function repository(branch = "main") {
  const dir = makeProject({ ...root, "app.js": "1\n" });
  git(dir, "init", "-q", "-b", branch);
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "base");
  git(dir, "checkout", "-qb", "fix/0001-fix-typo");
  fs.mkdirSync(path.join(dir, "changes", NAME), { recursive: true });
  fs.writeFileSync(at(dir, "change.md"), DONE);
  return dir;
}
const write = (dir, file) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), "x\n"); };
const signals = (dir) => {
  const list = (out) => out.split("\n").filter((line) => line.startsWith("! Light may not fit: "));
  const found = list(aief(dir, ["close"]).out);
  const verify = aief(dir, ["verify", "--change", "0001"]);
  assert.deepEqual(list(verify.out), found);
  assert.equal(verify.status, 0);
  return found;
};

test("a Light Change on a branch that touches dependencies, migrations or CI gets a notice, and closes", () => {
  const dir = repository();
  write(dir, "app.js");
  write(dir, "docs/package.json.md");
  assert.deepEqual(signals(dir), []);
  write(dir, "api/package.json");
  write(dir, "db/migrations/1.py");
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "work");
  write(dir, ".github/workflows/ci.yml");
  const found = signals(dir);
  assert.equal(found.length, 3);
  assert.match(found[0], /dependencies: api\/package\.json — .*aief grow/);
  assert.match(found[1], /database migrations: db\/migrations\/1\.py/);
  assert.match(found[2], /CI configuration: \.github\/workflows\/ci\.yml/);
  assert.equal(aief(dir, ["close", "--yes"]).status, 0);
  assert.deepEqual(signals(dir), []);
});

test("more than ten files give a notice; the Change's own files do not count", () => {
  const dir = repository();
  for (let i = 0; i < 10; i++) write(dir, `src/${i}.js`);
  write(dir, `changes/${NAME}/package.json`);
  write(dir, `changes/${NAME}/notes.md`);
  assert.deepEqual(signals(dir), []);
  write(dir, "src/10.js");
  assert.match(signals(dir).join("\n"), /this branch changes 11 files/);
});

test("work that was already on the base branch does not count", () => {
  const dir = repository("master");
  git(dir, "checkout", "-q", "master");
  write(dir, "package.json");
  git(dir, "add", "package.json");
  git(dir, "commit", "-qm", "earlier");
  git(dir, "checkout", "-q", "-B", "fix/0001-fix-typo");
  assert.deepEqual(signals(dir), []);
  // dev left from an older main: only what is new since dev counts.
  git(dir, "branch", "main", "HEAD~1");
  assert.deepEqual(signals(dir), []);
});

test("no signals for a Change with four files, or outside git", () => {
  const dir = repository();
  write(dir, "package.json");
  assert.equal(signals(dir).length, 1);
  aief(dir, ["grow"]);
  assert.deepEqual(signals(dir), []);
  const plain = light();
  write(plain, "package.json");
  assert.deepEqual(signals(plain), []);
});
