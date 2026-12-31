// Change 0174: a (human) or (review) Acceptance Criterion blocks however its
// heading is written. Runs the real commands, with the shapes on which the
// section readers of 4.3.0 and the shared one could disagree.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeProject, aief } from "./helpers/cli-runner.js";
import { parseSpecApprovalLines } from "../src/core/domain/change.js";

const CHANGE = "changes/0001-thing";
const change = "# Change\n\n## ID\n\n`0001-thing`\n\n## Type\n\nFix\n\n## Success Criteria\n\n- Works.\n\n## Status\n\nIn Progress\n";
const project = (spec) => makeProject({
  "README.md": "x\n", "AGENTS.md": "# Rules\n", "knowledge/skills.md": "x\n",
  [`${CHANGE}/change.md`]: change,
  [`${CHANGE}/spec.md`]: spec,
  [`${CHANGE}/tasks.md`]: "# Tasks\n\n- [x] Done\n",
  [`${CHANGE}/evidence.md`]: "# Evidence\n\n## Summary\n\nReal work.\n\n## Verification\n\n- `npm test`: passes.\n"
});
const spec = (heading, criteria) => `# Specification\n\n## Requirements\n\n- R1\n\n${heading}\n\n${criteria}\n`;

const HEADINGS = {
  "on one line": "## Acceptance Criteria",
  "split in two lines": "##\nAcceptance Criteria",
  "split, trailing space": "## \nAcceptance Criteria",
  "split, blank lines and indentation": "##\n\n\n  Acceptance Criteria  "
};

for (const [name, heading] of Object.entries(HEADINGS)) {
  for (const eol of ["\n", "\r\n"]) {
    const label = `heading ${name}, ${eol === "\n" ? "LF" : "CRLF"}`;
    const write = (criteria) => project(spec(heading, criteria).replace(/\n/g, eol));

    test(`${label}: an open approval criterion stops close and --strict, and plain verify does not change`, () => {
      const dir = write("- [x] Works\n- [ ] (human) Accept the wording\n- [ ] (review) Second reader");
      const plain = aief(dir, ["verify"]);
      const reference = aief(project(spec(HEADINGS["on one line"], "- [x] Works\n- [ ] (human) Accept the wording\n- [ ] (review) Second reader")), ["verify"]);
      assert.deepEqual(plain, reference);

      const strict = aief(dir, ["verify", "--strict"]);
      assert.equal(strict.status, 1, strict.out);
      assert.match(strict.out, /\(human\) approval in spec\.md Acceptance Criteria: Accept the wording/);
      assert.match(strict.out, /\(review\) approval in spec\.md Acceptance Criteria: Second reader/);

      const close = aief(dir, ["close", "--yes"]);
      assert.equal(close.status, 1, close.out);
      assert.match(close.out, /Accept the wording/);
      assert.equal(fs.readFileSync(path.join(dir, CHANGE, "change.md"), "utf8"), change);
    });

    test(`${label}: an abandoned approval blocks, a checked one is reported as relied on`, () => {
      assert.equal(aief(write("- [-] (human) Accept the wording"), ["close", "--yes"]).status, 1);
      const closed = aief(write("- [x] (human) Accept the wording"), ["close", "--yes"]);
      assert.equal(closed.status, 0, closed.out);
      assert.match(closed.out, /\(human\) Accept the wording \[spec\.md\]/);
    });

    test(`${label}: --strict still finds untouched placeholder criteria`, () => {
      assert.match(aief(write("- [ ]"), ["verify", "--strict"]).out, /spec\.md Acceptance Criteria is empty/);
    });
  }
}

const approvals = (markdown) => parseSpecApprovalLines(markdown).map((line) => line.text);

test("a bare ## or ## with spaces still ends Acceptance Criteria, as in 4.3.0", () => {
  for (const bare of ["##", "## ", "##   "]) {
    assert.deepEqual(approvals(`## Acceptance Criteria\n- [ ] (human) in\n${bare}\n- [ ] (review) out\n`), ["in"]);
  }
});

// Owner decision, Change 0174: an unusual line break next to the heading does
// not stop an approval from blocking, as in 4.3.0.
for (const [name, separator] of [["a lone CR", "\r"], ["U+2028", "\u2028"], ["U+2029", "\u2029"]]) {
  const shapes = {
    "after the heading": (criteria) => `## Requirements\n\n- R1\n\n## Acceptance Criteria${separator}${criteria}\n`,
    "before the heading": (criteria) => `## Requirements\n\n- R1${separator}## Acceptance Criteria\n${criteria}\n`,
    "on both sides": (criteria) => `## Requirements\n\n- R1${separator}## Acceptance Criteria${separator}${criteria}\n`,
    "inside a split heading": (criteria) => `## Requirements\n\n- R1\n\n##${separator}Acceptance Criteria\n${criteria}\n`
  };
  for (const [where, write] of Object.entries(shapes)) {
    test(`${name} ${where}: an open approval stops close and --strict; a checked one does not`, () => {
      for (const label of ["human", "review"]) {
        const dir = project(write(`- [ ] (${label}) Accept the wording`));
        assert.equal(aief(dir, ["verify"]).status, 0);
        const strict = aief(dir, ["verify", "--strict"]);
        assert.equal(strict.status, 1, strict.out);
        assert.match(strict.out, new RegExp(`\\(${label}\\) approval in spec\\.md Acceptance Criteria: Accept the wording`));
        const close = aief(dir, ["close", "--yes"]);
        assert.equal(close.status, 1, close.out);
        assert.match(close.out, /Accept the wording/);
        assert.equal(fs.readFileSync(path.join(dir, CHANGE, "change.md"), "utf8"), change);

        const done = project(write(`- [x] (${label}) Accept the wording`));
        assert.equal(aief(done, ["verify", "--strict"]).status, 0);
        const closed = aief(done, ["close", "--yes"]);
        assert.equal(closed.status, 0, closed.out);
        assert.ok(closed.out.includes(`(${label}) Accept the wording [spec.md]`), closed.out);
      }
    });
  }

  test(`${name} before the heading: --strict still finds untouched placeholder criteria`, () => {
    assert.match(aief(project(shapes["before the heading"]("- [ ]")), ["verify", "--strict"]).out, /spec\.md Acceptance Criteria is empty/);
  });

  test(`${name} between criteria: only the section's own approvals count`, () => {
    assert.deepEqual(approvals(`## Acceptance Criteria\n- [x] a${separator}b\n- [ ] (human) ok\n`), ["ok"]);
    assert.deepEqual(approvals(`## Acceptance Criteria\n- [ ] (human) ok\nx${separator}## Next\n- [ ] (review) later\n`), ["ok"]);
    // Not recognized by 4.3.0 either: the character is inside the approval line itself.
    assert.deepEqual(approvals(`## Acceptance Criteria\n- [ ] (human) one${separator}two\n`), []);
  });
}
