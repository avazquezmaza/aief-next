// The closing rules of ADR-044 (Change 0180): notices in 4.4, blocking since 5.0 (Change 0194).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeProject, aief } from "./helpers/cli-runner.js";
import { verificationOutcome } from "../src/core/domain/verification-outcome.js";
import { genericChangeFiles } from "../src/commands/shared.js";

const NOTICE = "! this Change cannot close yet: ";
const base = {
  "README.md": "x\n", "AGENTS.md": "x\n", "knowledge/decisions.md": "x\n",
  "changes/0001-t/change.md": "# Change\n\n## Type\n\nFix\n\n## Scope\n\n### In scope\n\n- a\n\n### Out of scope\n\n- b\n\n## Success Criteria\n\n- ok\n\n## Status\n\nIn Progress\n",
  "changes/0001-t/spec.md": "# Specification\n\n## Requirements\n\n- R1\n\n## Acceptance Criteria\n\n- [x] ok\n",
  "changes/0001-t/tasks.md": "# Tasks\n\n- [x] done\n",
  "changes/0001-t/evidence.md": "# Evidence\n\n## Summary\n\nWork.\n\n## Verification\n\n- `npm test`: 3 pass.\n"
};
const project = (changes = {}) => makeProject({ ...base, ...Object.fromEntries(Object.entries(changes).map(([file, text]) => [file.includes("/") || file === "r.xml" ? file : `changes/0001-t/${file}.md`, text])) });
const evidence = (verification) => `# Evidence\n\n## Summary\n\nWork.\n\n## Verification\n\n${verification}\n`;
const criteria = (lines) => `# Specification\n\n## Requirements\n\n- R1\n\n## Acceptance Criteria\n\n${lines}\n`;
const notices = (out) => out.split("\n").filter((line) => line.startsWith(NOTICE)).map((line) => line.slice(NOTICE.length));
const blockers = (out) => out.split("\n").filter((line) => line.startsWith("○ ")).map((line) => line.slice(2));
const changeMd = (dir) => fs.readFileSync(path.join(dir, "changes/0001-t/change.md"), "utf8");

// `close` and `verify --change` must give one list. It stops `close`, never `verify`.
function check(changes, expected) {
  const dir = project(changes);
  const verify = aief(dir, ["verify", "--change", "0001"]);
  assert.equal(verify.status, 0, verify.out);
  const before = changeMd(dir);
  const close = aief(dir, ["close", "--yes", "--change", "0001"]);
  const found = blockers(close.out);
  assert.deepEqual(notices(verify.out), found);
  assert.equal(found.length, expected.length, found.join("\n"));
  expected.forEach((pattern, i) => assert.match(found[i], pattern));
  assert.equal(close.status, expected.length ? 1 : 0, close.out);
  if (expected.length) assert.equal(changeMd(dir), before, "a refused close writes nothing");
  else assert.match(changeMd(dir), /Closed \(/);
  return dir;
}

test("a complete Change closes", () => check({}, []));

test("H1: a Change with an untouched spec.md does not close", () => {
  check({ spec: genericChangeFiles("0001", "t")["spec.md"] }, [/spec\.md Requirements is empty/, /spec\.md Acceptance Criteria is empty/]);
});

test("a missing or empty spec.md is reported once", () => {
  const empty = project({ spec: "" });
  assert.deepEqual(blockers(aief(empty, ["close"]).out), ["spec.md is empty"]);
  fs.rmSync(path.join(empty, "changes/0001-t/spec.md"));
  assert.deepEqual(blockers(aief(empty, ["close"]).out), ["spec.md is missing"]);
});

test("an untouched scope is named", () => {
  check({ change: genericChangeFiles("0001", "t")["change.md"] }, [/In scope/, /Out of scope/]);
});

test("H2: an imported report with failures does not close; the report is still written", () => {
  const dir = project({ "r.xml": '<testsuite tests="3" failures="2" errors="1"/>' });
  const r = aief(dir, ["close", "--evidence-from", "r.xml", "--yes"]);
  assert.equal(r.status, 1, r.out);
  assert.deepEqual(blockers(r.out).map((n) => n.match(/"(.*?)"/)[1]), ["- Failed: 2", "- Errors: 1"]);
  assert.doesNotMatch(changeMd(dir), /Closed \(/);
  assert.match(fs.readFileSync(path.join(dir, "changes/0001-t/evidence.md"), "utf8"), /Failed: 2/);
  const clean = project({ "r.xml": '<testsuite tests="3" failures="0"/>' });
  assert.equal(aief(clean, ["close", "--evidence-from", "r.xml", "--yes"]).status, 0);
});

test("unchecked criteria are counted; checked, [-], empty and approval lines are not", () => {
  check({ spec: criteria("- [ ] one\n* [ ] two\n  + [ ] three\n- [x] done\n- [-] dropped: not needed\n- [ ]\n- [x] (human) approved") }, [/^3 unchecked Acceptance Criteria/]);
  check({ spec: "# Specification\n\n## Requirements\n\n- R1\n" }, [/no Acceptance Criteria section/]);
});

test("an unchecked (human) criterion still blocks, and is not reported twice", () => {
  const r = aief(project({ spec: criteria("- [ ] (human) approve") }), ["close", "--yes"]);
  assert.equal(r.status, 1);
  assert.equal(blockers(r.out).length, 1);
  assert.match(blockers(r.out)[0], /unchecked \(human\) approval/);
});

test("declared outcomes: failed and not run need a person; the word in prose does not count", () => {
  check({ evidence: evidence("- `npm test`\n- Failed: the export test") }, [/declares a failed verification: "- Failed: the export test"/]);
  check({ evidence: evidence("**Not run:** no Windows machine") }, [/was not run: "\*\*Not run:\*\* no Windows machine"/]);
  check({ evidence: evidence("- `npm test`: it failed at first and was fixed.\n- Failed: 0") }, []);
  check({ evidence: evidence("Manual: opened the page and saw the list") }, []);
  check({ evidence: evidence("Not applicable: `npm test`, there is no code") }, [/shows no verification/]);
  check({ evidence: evidence("Everything works.") }, [/shows no verification/]);
});

test("a person's acceptance clears failed and not run, and nothing else", () => {
  const failed = evidence("- `npm test`\n- Failed: 1\n- Not run: Windows");
  check({ evidence: failed, tasks: "# Tasks\n\n- [x] (human) Accepted: the export test, until 0002\n" }, []);
  check({ evidence: failed, tasks: "# Tasks\n\n- [x] (human) Reviewed the diff\n- [x] Accepted: by the assistant\n- [x] (review) Accepted: by a reviewer\n" }, [/failed verification/, /not run/]);
  check({ evidence: failed, spec: criteria("- [x] (human) Accepts the failing test\n- [ ] one") }, [/^1 unchecked/]);
});

test("an acceptance that is not checked does not count", () => {
  const r = aief(project({ evidence: evidence("Failed: x"), tasks: "# Tasks\n\n- [ ] (human) Accepted: x\n" }), ["close"]);
  assert.deepEqual(blockers(r.out).map((b) => /unchecked task|failed verification/.test(b)), [true, true]);
});

test("a closed Change is never judged, nor a whole-project verify", () => {
  const spec = genericChangeFiles("0001", "t")["spec.md"];
  const closed = project({ spec, change: base["changes/0001-t/change.md"].replace("In Progress", "Closed (2026-01-01)") });
  assert.deepEqual(notices(aief(closed, ["verify", "--change", "0001"]).out), []);
  assert.deepEqual(notices(aief(project({ spec }), ["verify"]).out), []);
});

test("--strict does not repeat as a notice what it reports as an error; --json carries the notices", () => {
  const dir = project({ spec: `${genericChangeFiles("0001", "t")["spec.md"]}- [ ] one\n` });
  const strict = aief(dir, ["verify", "--strict", "--change", "0001"]);
  assert.match(strict.out, /\[strict\] spec\.md Requirements is empty/);
  assert.deepEqual(notices(strict.out), ["1 unchecked Acceptance Criteria in spec.md"]);
  const json = JSON.parse(aief(dir, ["verify", "--json", "--change", "0001"]).out);
  assert.equal(json.result, "PASS");
  assert.equal(json.warnings.filter((w) => w.includes("this Change cannot close yet")).length, 2);
});

test("evidence that is not finished is reported once, by the readiness rule", () => {
  const r = aief(project({ evidence: genericChangeFiles("0001", "t")["evidence.md"] }), ["close"]);
  assert.deepEqual(blockers(r.out), ["evidence.md has not been completed yet"]);
});

test("verificationOutcome: fenced output shows a command but its lines are not markers; free-form evidence is read whole", () => {
  assert.deepEqual(verificationOutcome(evidence("```\nnpm test\nFailed: 3\n```")), { failed: [], notRun: [], passed: true });
  assert.deepEqual(verificationOutcome("# Evidence\n\n## 2. Checks\n\n- `npm test`\n- Failed: x\n"), { failed: ["- Failed: x"], notRun: [], passed: true });
  assert.deepEqual(verificationOutcome(evidence("Manual:\r\nErrors: none")), { failed: [], notRun: [], passed: false });
  assert.deepEqual(verificationOutcome(""), { failed: [], notRun: [], passed: false });
});

test("0194: status and verify send an unfinished Change back to work, never to close", () => {
  const dir = project({ spec: criteria("- [ ] one") });
  assert.match(aief(dir, ["status", "--change", "0001", "--next"]).out, /1 unchecked Acceptance Criteria/);
  assert.doesNotMatch(aief(dir, ["verify"]).out, /aief close --yes/);
  assert.match(aief(project(), ["verify"]).out, /aief close --yes/);
});

test("0194: the Change that bootstrap creates closes after its tasks, with nothing else to write", () => {
  const dir = makeProject({ "README.md": "x\n" });
  aief(dir, ["bootstrap"]);
  assert.deepEqual(blockers(aief(dir, ["close"]).out), ["2 unchecked task(s) in tasks.md"]);
  const tasks = path.join(dir, "changes/0001-adopt-aief/tasks.md");
  fs.writeFileSync(tasks, fs.readFileSync(tasks, "utf8").replaceAll("- [ ]", "- [x]"));
  assert.equal(aief(dir, ["close", "--yes"]).status, 0);
});
