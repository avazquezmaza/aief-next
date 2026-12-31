// `aief verify` counts closed Changes without problems instead of listing them (Change 0183).
import test from "node:test";
import assert from "node:assert/strict";
import { makeProject, aief } from "./helpers/cli-runner.js";

const root = { "README.md": "x\n", "AGENTS.md": "x\n", "knowledge/decisions.md": "x\n" };
const change = (id, status, { scope = "a", evidence = "Work." } = {}) => ({
  [`changes/${id}/change.md`]: `# Change\n\n## Scope\n\n### In scope\n\n- ${scope}\n\n## Status\n\n${status}\n`,
  [`changes/${id}/spec.md`]: "# Specification\n\n## Acceptance Criteria\n\n- [x] ok\n",
  [`changes/${id}/tasks.md`]: "# Tasks\n\n- [x] done\n",
  [`changes/${id}/evidence.md`]: `# Evidence\n\n## Summary\n\n${evidence}\n`
});
const CLOSED = "Closed (2026-01-01)";

test("closed Changes are counted; the open one is listed", () => {
  const dir = makeProject({ ...root, ...change("0001-a", CLOSED), ...change("0002-b", CLOSED), ...change("0003-c", "Open") });
  const { status, out } = aief(dir, ["verify"]);
  assert.equal(status, 0, out);
  assert.match(out, /✓ changes\/0003-c\n✓ 2 closed Changes\n/);
  assert.doesNotMatch(out, /0001-a|0002-b/);
});

test("a project without closed Changes shows no count", () => {
  assert.doesNotMatch(aief(makeProject({ ...root, ...change("0001-a", "Open") }), ["verify"]).out, /closed Change/);
});

test("every problem of a closed Change is still named, and is not counted as fine", () => {
  const broken = { ...change("0003-c", CLOSED) };
  delete broken["changes/0003-c/spec.md"];
  const dir = makeProject({ ...root, ...change("0001-a", CLOSED), ...change("0002-b", CLOSED, { evidence: "Pending." }), ...broken });
  const { status, out } = aief(dir, ["verify"]);
  assert.equal(status, 1, out);
  assert.match(out, /0002-b is closed but evidence\.md was never completed/);
  assert.match(out, /0003-c\/spec\.md missing/);
  assert.match(out, /✓ 1 closed Change\n/);
});

test("--strict still names the gaps of a closed Change, and only an open one fails (Change 0196)", () => {
  const run = (state) => aief(makeProject({ ...root, ...change("0001-a", state, { scope: "TODO" }) }), ["verify", "--strict"]);
  const closed = run(CLOSED);
  assert.equal(closed.status, 0, closed.out);
  assert.match(closed.out, /! changes\/0001-a: \[strict\] change\.md contains an unresolved TODO/);
  const open = run("Open");
  assert.equal(open.status, 1, open.out);
  assert.match(open.out, /✗ changes\/0001-a: \[strict\] change\.md contains an unresolved TODO/);
});

test("verify --change still names a closed Change", () => {
  const { out } = aief(makeProject({ ...root, ...change("0001-a", CLOSED) }), ["verify", "--change", "0001"]);
  assert.match(out, /✓ changes\/0001-a \(closed\)/);
  assert.doesNotMatch(out, /1 closed Change/);
});
