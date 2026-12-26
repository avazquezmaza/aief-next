// Change 0177, defect D-A: `verify --strict` judges a whole section, not its
// first line. Content after a bare "-" counts; the next heading does not.
import test from "node:test";
import assert from "node:assert/strict";
import { makeProject, aief } from "./helpers/cli-runner.js";
import { checkStrictCompleteness } from "../src/core/services/change-verifier.js";

const change = ({ success = "- Works.", inScope = "- a", outScope = "- b" } = {}) =>
  `# Change\n\n## Type\n\nFix\n\n## Scope\n\n### In scope\n\n${inScope}\n\n### Out of scope\n\n${outScope}\n\n## Success Criteria\n\n${success}\n\n## Status\n\nIn Progress\n`;
const spec = ({ requirements = "- R1", criteria = "- [x] ok" } = {}) =>
  `# Specification\n\n## Requirements\n\n${requirements}\n\n## Acceptance Criteria\n\n${criteria}\n`;
const problems = (changeMd, specMd) => checkStrictCompleteness({ files: { "change.md": changeMd, "spec.md": specMd, "tasks.md": "", "evidence.md": "" } });

const SECTIONS = {
  "Success Criteria": { write: (body) => [change({ success: body }), spec()], message: "change.md Success Criteria is still the scaffold placeholder" },
  "In scope": { write: (body) => [change({ inScope: body }), spec()], message: "change.md Scope › In scope is still the scaffold placeholder" },
  "Out of scope": { write: (body) => [change({ outScope: body }), spec()], message: "change.md Scope › Out of scope is still the scaffold placeholder" },
  Requirements: { write: (body) => [change(), spec({ requirements: body })], message: "spec.md Requirements is empty" },
  "Acceptance Criteria": { write: (body) => [change(), spec({ criteria: body })], message: "spec.md Acceptance Criteria is empty" }
};

for (const [title, { write, message }] of Object.entries(SECTIONS)) {
  for (const eol of ["\n", "\r\n"]) {
    const check = (body) => problems(...write(body).map((markdown) => markdown.replace(/\n/g, eol)));
    const label = `${title}, ${eol === "\n" ? "LF" : "CRLF"}`;

    test(`${label}: nothing, or only placeholders, is empty`, () => {
      for (const body of ["", "-", "-\n-", "\n\n-\n\n", "*\n  +", "####\n\n-"]) assert.deepEqual(check(body), [message], JSON.stringify(body));
    });

    test(`${label}: real content counts wherever it is`, () => {
      for (const body of ["- real", "-\n- real", "-\n\nreal", "real", "### Group\n\n- real", "#### Real detail"]) {
        // A ### heading ends a ### section, so that shape is for the ## ones.
        if (body.startsWith("### ") && title.endsWith("scope")) continue;
        assert.deepEqual(check(body), [], JSON.stringify(body));
      }
    });
  }
}

test("Acceptance Criteria: empty checkboxes are placeholders, in any number and with any bullet", () => {
  for (const body of ["- [ ]", "* [ ]\n+ [ ]", "-\n- [ ]"]) assert.deepEqual(problems(change(), spec({ criteria: body })), [SECTIONS["Acceptance Criteria"].message]);
  assert.deepEqual(problems(change(), spec({ criteria: "- [ ]\n- [x] real" })), []);
});

test("two sections with the same title: one with content is enough", () => {
  assert.deepEqual(problems(change(), "# Specification\n\n## Requirements\n\n-\n\n## Requirements\n\n- R1\n"), []);
});

test("an indented heading is text: it neither opens nor ends a section", () => {
  assert.deepEqual(problems(change(), spec({ requirements: "  ## Not a heading\n\n- R1" })), []);
  assert.deepEqual(problems(change(), "# Specification\n\n  ## Requirements\n\n-\n"), []);
});

test("a heading at the end of the file with nothing below is empty; a missing one is not reported", () => {
  assert.deepEqual(problems(change(), "# Specification\n\n## Acceptance Criteria\n\n- [x] ok\n\n## Requirements"), [SECTIONS.Requirements.message]);
  assert.deepEqual(problems("# Change\n", "# Specification\n"), []);
});

test("verify --strict and its exit code follow", () => {
  const files = (requirements) => ({
    "README.md": "x\n", "AGENTS.md": "x\n", "changes/0001-t/change.md": change(), "changes/0001-t/spec.md": spec({ requirements }),
    "changes/0001-t/tasks.md": "# Tasks\n\n- [x] done\n", "changes/0001-t/evidence.md": "# Evidence\n\n## Summary\n\nWork.\n\n## Verification\n\nok\n"
  });
  const empty = aief(makeProject(files("")), ["verify", "--strict"]);
  assert.equal(empty.status, 1);
  assert.match(empty.out, /spec\.md Requirements is empty/);
  assert.equal(aief(makeProject(files("-\n- R1: real")), ["verify", "--strict"]).status, 0);
});
