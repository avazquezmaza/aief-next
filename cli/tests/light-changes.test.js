// A Change with only change.md is Light (ADR-045, Change 0182).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeProject, aief } from "./helpers/cli-runner.js";
import { loadChange } from "../src/core/domain/change.js";
import { genericChangeFiles } from "../src/commands/shared.js";

const DIR = "changes/0001-t";
const root = { "README.md": "x\n", "AGENTS.md": "x\n", "knowledge/decisions.md": "x\n" };
const sections = {
  Type: "Fix", Scope: "Correct one sentence.", "Why light": "One sentence, easy to undo.",
  "Acceptance Criteria": "- [x] The sentence is right.", Verification: "- `npm test`: 3 pass.", Status: "Open"
};
// A section set to null is left out.
const light = (changes = {}) => `# Change\n\n${Object.entries({ ...sections, ...changes }).filter(([, body]) => body !== null).map(([title, body]) => `## ${title}\n\n${body}\n`).join("\n")}`;
const project = (changes, files = {}) => makeProject({ ...root, [`${DIR}/change.md`]: typeof changes === "string" ? changes : light(changes), ...files });
const verify = (dir, ...args) => aief(dir, ["verify", "--change", "0001", ...args]);
const changeMd = (dir) => fs.readFileSync(path.join(dir, DIR, "change.md"), "utf8");

test("a complete Light Change is verified, closed, and still passes when closed", () => {
  const dir = project();
  for (const args of [["verify"], ["verify", "--strict"], ["verify", "--change", "0001"]]) {
    const { status, out } = aief(dir, args);
    assert.equal(status, 0, out);
    assert.doesNotMatch(out, /missing|cannot close|AIEF 5\.0/);
  }
  assert.match(aief(dir, ["status", "--change", "0001"]).out, /Depth: light/);
  assert.equal(aief(dir, ["close", "--yes"]).status, 0);
  assert.match(changeMd(dir), /## Status\n\nClosed \(/);
  assert.match(verify(dir).out, /✓ changes\/0001-t \(closed\)[\s\S]*Result: PASS/);
  assert.match(aief(dir, ["verify"]).out, /Result: PASS/);
});

test("only change.md alone is Light: every other combination names what is missing", () => {
  const all = ["spec.md", "tasks.md", "evidence.md"];
  for (let mask = 1; mask < 8; mask++) {
    const present = all.filter((_, i) => mask & (1 << i));
    const dir = project({}, Object.fromEntries(present.map((file) => [`${DIR}/${file}`, "- x\n"])));
    const change = loadChange(path.join(dir, DIR));
    assert.equal(change.light, false);
    assert.deepEqual(change.missing, all.filter((file) => !present.includes(file)));
  }
  assert.deepEqual(loadChange(path.join(project({}, { [`${DIR}/design.md`]: "x" }), DIR)).missing, all);
  assert.equal(loadChange(path.join(project({}, { [`${DIR}/notes.md`]: "x" }), DIR)).light, true);
  const noChangeMd = makeProject({ ...root, [`${DIR}/notes.md`]: "x" });
  assert.deepEqual(loadChange(path.join(noChangeMd, DIR)).missing, ["change.md", ...all]);
  const onlySpec = makeProject({ ...root, [`${DIR}/spec.md`]: "x" });
  assert.deepEqual(loadChange(path.join(onlySpec, DIR)).missing, ["change.md", "tasks.md", "evidence.md"]);
});

test("a Change that lost its other files is an error, open or closed", () => {
  for (const status of ["In Progress", "Closed (2026-01-01)"]) {
    const dir = project(genericChangeFiles("0001", "t")["change.md"].replace(/## Status\s+\S.*/, `## Status\n\n${status}`));
    const { status: code, out } = aief(dir, ["verify"]);
    assert.equal(code, 1, out);
    assert.match(out, /no section: Why light, Acceptance Criteria, Verification — .*aief grow to add spec\.md, tasks\.md and evidence\.md/);
  }
});

test("each required section must exist", () => {
  for (const title of ["Scope", "Why light", "Acceptance Criteria", "Verification"]) {
    const dir = project({ [title]: null });
    assert.match(verify(dir).out, new RegExp(`no section: ${title} —`));
    assert.equal(aief(dir, ["close", "--yes"]).status, 1);
  }
});

test("approvals, decisions and the types that need them are refused, even when closed", () => {
  const refused = [
    [{ "Acceptance Criteria": "- [x] (human) Approved" }, /cannot hold a \(human\) approval: "Approved"/],
    [{ Tasks: "- [ ] (review) Second pair of eyes" }, /cannot hold a \(review\) approval/],
    [{ Tasks: "- [x] (gate:tests) Run" }, /cannot hold a \(gate:tests\) approval/],
    [{ "Acceptance Criteria": "- [x] a\r- [x] (human) Hidden" }, /cannot hold a \(human\) approval: "Hidden"/],
    [{ Decision: "Use A." }, /cannot hold a Decision/],
    [{ "Decision (human)": "Use A." }, /cannot hold a Decision/],
    [{ Type: "Analysis" }, /Type analysis cannot be a Light Change/],
    [{ Type: "Definición" }, /Type definition cannot be a Light Change/],
    [{ Type: "Enrichment" }, /Type enrichment cannot be a Light Change/]
  ];
  for (const [changes, message] of refused) {
    for (const Status of ["Open", "Closed (2026-01-01)"]) {
      const { status, out } = verify(project({ ...changes, Status }));
      assert.equal(status, 1, out);
      assert.match(out, message);
    }
    const dir = project(changes);
    assert.equal(aief(dir, ["close", "--yes"]).status, 1);
    assert.doesNotMatch(changeMd(dir), /Closed \(/);
  }
});

test("what is not finished blocks the close; verify names it and passes", () => {
  const unfinished = [
    [{ Scope: "-" }, /change\.md Scope is empty/],
    [{ "Why light": "" }, /change\.md Why light is empty/],
    [{ "Acceptance Criteria": "- [ ]" }, /change\.md Acceptance Criteria is empty/],
    [{ "Acceptance Criteria": "- [ ] a\n- [x] b" }, /1 unchecked item\(s\) in change\.md/],
    [{ Tasks: "- [ ] one\n- [ ] two" }, /2 unchecked item\(s\) in change\.md/],
    [{ Verification: "All good." }, /change\.md shows no verification/],
    [{ Verification: "- `npm test`\n- Failed: login" }, /change\.md declares a failed verification: "- Failed: login" — fix it, or run aief grow to add spec\.md/],
    [{ Verification: "- `npm test`\n- Not run: no database" }, /change\.md declares a check that was not run/]
  ];
  for (const [changes, message] of unfinished) {
    const dir = project(changes);
    const checked = verify(dir);
    assert.equal(checked.status, 0, checked.out);
    assert.match(checked.out, /! this Change cannot close yet: /);
    assert.match(checked.out, message);
    const { status, out } = aief(dir, ["close", "--yes"]);
    assert.equal(status, 1, out);
    assert.equal(out.split("\n").filter((line) => message.test(line)).length, 1, out);
    assert.doesNotMatch(out, /AIEF 5\.0/);
  }
});

test("an untouched Verification is in progress while open, and a warning once closed", () => {
  for (const Verification of ["Pending.", ""]) {
    const dir = project({ Verification });
    assert.match(verify(dir).out, /○ changes\/0001-t — in progress/);
    assert.match(aief(dir, ["close", "--yes"]).out, /○ change\.md Verification has not been completed yet/);
    const closed = aief(project({ Verification, Status: "Closed (2026-01-01)" }), ["verify"]);
    assert.equal(closed.status, 0, closed.out);
    assert.match(closed.out, /is closed but its Verification was never completed/);
  }
});

test("an empty change.md, a TODO or an unreadable status is still named", () => {
  assert.match(verify(project(" \n")).out, /change\.md empty/);
  assert.match(aief(project(" \n"), ["close"]).out, /○ change\.md is empty/);
  assert.match(verify(project({ Scope: "TODO" }), "--strict").out, /\[strict\] change\.md contains an unresolved TODO/);
  const dir = project({ Status: "Done" });
  assert.match(verify(dir).out, /status is declared but not understood/);
  assert.match(aief(dir, ["close"]).out, /○ status is declared but not understood/);
});

test("--evidence-from writes the report into change.md and creates no other file", () => {
  const report = (failures) => `<testsuite name="s" tests="3" failures="${failures}"/>`;
  const dir = project({ Verification: "Pending." }, { "good.xml": report(0), "bad.xml": report(1) });
  const failed = aief(dir, ["close", "--yes", "--evidence-from", "bad.xml"]);
  assert.equal(failed.status, 1, failed.out);
  assert.match(failed.out, /into changes\/0001-t\/change\.md's Verification/);
  assert.match(failed.out, /declares a failed verification/);
  const passed = aief(dir, ["close", "--yes", "--evidence-from", "good.xml"]);
  assert.equal(passed.status, 0, passed.out);
  assert.deepEqual(fs.readdirSync(path.join(dir, DIR)), ["change.md"]);
  assert.match(changeMd(dir), /## Verification\n\n### Captured Test Report[\s\S]*- Failed: 0[\s\S]*## Status\n\nClosed \(/);
});

test("prompt names only the file that exists", () => {
  const out = aief(project(), ["prompt", "--change", "0001"]).out;
  const own = out.replace(/Change procedure \(aief-change\):[\s\S]*?(?=\nVerification in change\.md already exists)/, "");
  assert.notEqual(own, out);
  assert.doesNotMatch(own, /spec\.md|tasks\.md|evidence\.md/);
  assert.match(own, /acceptance criteria in change\.md/);
  assert.match(own, /update changes\/0001-t\/change\.md/);
  assert.doesNotMatch(aief(project({ Verification: "Pending." }), ["prompt"]).out, /already exists and has real content/);
});
