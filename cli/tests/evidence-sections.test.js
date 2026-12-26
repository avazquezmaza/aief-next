import test from "node:test";
import assert from "node:assert/strict";

import fs from "node:fs";
import path from "node:path";
import { makeProject, aief } from "./helpers/cli-runner.js";
import { replaceOrAppendEvidenceSection } from "../src/core/domain/evidence-sections.js";

const MARKER = "Captured from `";
const evidenceMd = (verificationBody) => `# Evidence\n\n## Summary\n\nPending.\n\n## Verification\n\n${verificationBody}\n\n## Findings\n\nPending.\n`;
const bodyV1 = "Captured from `report.xml` (JUnit XML, 1 suite(s)) — not executed by AIEF.\n\n- Tests: 10\n- Failed: 1";
const bodyV2 = "Captured from `report.xml` (JUnit XML, 1 suite(s)) — not executed by AIEF.\n\n- Tests: 10\n- Failed: 0";

test("replaceOrAppendEvidenceSection: placeholder body becomes the sub-block", () => {
  const result = replaceOrAppendEvidenceSection(evidenceMd("Pending."), "Verification", MARKER, bodyV1);
  assert.match(result, /## Verification\n\n### Captured Test Report\n\nCaptured from `report\.xml`/);
  assert.match(result, /## Findings\n\nPending\./, "sections after the one touched are untouched");
});

test("replaceOrAppendEvidenceSection: human prose (no prior capture) is preserved, sub-block appended below it", () => {
  const humanText = "I manually ran the tests and they passed.";
  const result = replaceOrAppendEvidenceSection(evidenceMd(humanText), "Verification", MARKER, bodyV1);
  assert.match(result, new RegExp(`## Verification\\n\\n${humanText}\\n\\n### Captured Test Report`));
});

test("replaceOrAppendEvidenceSection: re-capture after a placeholder-origin capture replaces in place, no duplicate", () => {
  const first = replaceOrAppendEvidenceSection(evidenceMd("Pending."), "Verification", MARKER, bodyV1);
  const second = replaceOrAppendEvidenceSection(first, "Verification", MARKER, bodyV2);
  assert.equal((second.match(/### Captured Test Report/g) || []).length, 1);
  assert.match(second, /Failed: 0/);
  assert.doesNotMatch(second, /Failed: 1/);
});

test("replaceOrAppendEvidenceSection: re-capture after a human-prose-origin capture replaces in place, human prose still untouched, no duplicate (the bug an earlier design had)", () => {
  const humanText = "I manually ran the tests and they passed.";
  const first = replaceOrAppendEvidenceSection(evidenceMd(humanText), "Verification", MARKER, bodyV1);
  const second = replaceOrAppendEvidenceSection(first, "Verification", MARKER, bodyV2);
  assert.equal((second.match(/### Captured Test Report/g) || []).length, 1);
  assert.ok(second.includes(humanText), "human prose must survive a second capture");
  assert.match(second, /Failed: 0/);
  assert.doesNotMatch(second, /Failed: 1/);
});

test("replaceOrAppendEvidenceSection: section is the last one in the file, multi-line body — never truncated", () => {
  const lastSection = "# Evidence\n\n## Summary\n\nPending.\n\n## Verification\n\nLine one.\n\nLine two.\n";
  const result = replaceOrAppendEvidenceSection(lastSection, "Verification", MARKER, bodyV1);
  assert.match(result, /Line one\.\n\nLine two\./, "prior multi-line body must survive intact, not be truncated at the first blank line");
  assert.match(result, /### Captured Test Report/);
});

test("replaceOrAppendEvidenceSection: heading not found at all appends a new section at the end", () => {
  const noVerification = "# Evidence\n\n## Summary\n\nPending.\n";
  const result = replaceOrAppendEvidenceSection(noVerification, "Verification", MARKER, bodyV1);
  assert.match(result, /## Verification\n\n### Captured Test Report/);
});

test("replaceOrAppendEvidenceSection: only the named section is ever touched", () => {
  const md = "# Evidence\n\n## Summary\n\nReal summary text, untouched.\n\n## Verification\n\nPending.\n\n## Findings\n\nReal findings, untouched.\n";
  const result = replaceOrAppendEvidenceSection(md, "Verification", MARKER, bodyV1);
  assert.match(result, /## Summary\n\nReal summary text, untouched\./);
  assert.match(result, /## Findings\n\nReal findings, untouched\./);
});

// --- Change 0177: D-B (empty section) and D-C (Windows line endings) ---

const capture = (markdown, body = bodyV1) => replaceOrAppendEvidenceSection(markdown, "Verification", MARKER, body);
const BLOCK_V1 = `### Captured Test Report\n\n${bodyV1}`;
const BLOCK_V2 = `### Captured Test Report\n\n${bodyV2}`;

for (const [name, eol] of [["LF", "\n"], ["CRLF", "\r\n"]]) {
  const as = (markdown) => markdown.replace(/\n/g, eol);

  test(`${name}: the report goes into the section, whatever it holds, and nothing else changes`, () => {
    for (const [before, kept] of [
      ["## Verification\n\n", ""], ["## Verification\n", ""], ["## Verification\n\n\n\n", ""],
      ["## Verification\n\nPending.\n\n", ""],
      ["## Verification\n\nI ran them.\n\n- one\n\n", "I ran them.\n\n- one\n\n"]
    ]) {
      for (const next of ["## Risks\n\nNone.\n", "##\n\nloose text\n", ""]) {
        const head = "# Evidence\n\n## Summary\n\nWork.\n\n";
        const expected = (block) => as(`${head}## Verification\n\n${kept}${block}\n${next && `\n${next}`}`);
        const first = capture(as(head + before + next));
        assert.equal(first, expected(BLOCK_V1));
        assert.equal(capture(first, bodyV2), expected(BLOCK_V2), "a second capture replaces the first");
      }
    }
  });

  test(`${name}: text right below the heading stays where it is`, () => {
    assert.equal(capture(as("## Verification\nI ran them.\n## Risks\n")), as(`## Verification\nI ran them.\n\n${BLOCK_V1}\n\n## Risks\n`));
  });

  test(`${name}: a section after the report, and one missing altogether, use the file's line endings`, () => {
    const later = capture(as(`## Verification\n\n${BLOCK_V1}\n\n### Manual checks\n\nDone.\n`), bodyV2);
    assert.equal(later, as(`## Verification\n\n${BLOCK_V2}\n### Manual checks\n\nDone.\n`));
    assert.equal(capture(as("# Evidence\n\nText.\n")), as(`# Evidence\n\nText.\n\n## Verification\n\n${BLOCK_V1}\n`));
  });

  test(`${name}: a block with that title written by hand is kept`, () => {
    const byHand = "## Verification\n\n### Captured Test Report\n\nMy own notes.\n";
    const first = capture(as(byHand));
    assert.equal(first, as(`${byHand}\n${BLOCK_V1}\n`));
    assert.equal(capture(first, bodyV2), as(`${byHand}\n${BLOCK_V2}\n`));
  });

  test(`${name}: an indented heading is text, and a file may lack its last line break`, () => {
    const indented = "## Verification\n\n  ### Captured Test Report\n\nCaptured from `old`\n";
    assert.equal(capture(as(indented)), as(`${indented}\n${BLOCK_V1}\n`));
    assert.equal(capture(as("# Evidence\n\nText.")), as(`# Evidence\n\nText.\n\n## Verification\n\n${BLOCK_V1}\n`));
  });

  test(`${name}: close --evidence-from writes one Verification section, also when run twice`, () => {
    const evidence = as("# Evidence\n\n## Summary\n\nWork.\n\n## Verification\n\n## Risks\n\nNone.\n");
    const dir = makeProject({
      "README.md": "x\n", "AGENTS.md": "x\n", "r.xml": '<testsuite tests="1" failures="0"><testcase name="a"/></testsuite>',
      "changes/0001-t/change.md": "# Change\n\n## Status\n\nIn Progress\n", "changes/0001-t/spec.md": "# Specification\n",
      "changes/0001-t/tasks.md": "# Tasks\n\n- [x] done\n", "changes/0001-t/evidence.md": evidence
    });
    for (let run = 0; run < 2; run++) {
      const r = aief(dir, ["close", "--evidence-from", "r.xml"]);
      assert.equal(r.status, 0, r.out);
      const result = fs.readFileSync(path.join(dir, "changes/0001-t/evidence.md"), "utf8");
      assert.equal(result.match(/^## Verification/gm).length, 1);
      assert.equal(result.match(/^### Captured Test Report/gm).length, 1);
      assert.ok(result.indexOf("### Captured Test Report") < result.indexOf("## Risks"));
      assert.ok(result.endsWith(as("\n\n## Risks\n\nNone.\n")));
      assert.equal(/[^\r]\n/.test(result), eol === "\n", "one kind of line ending");
    }
  });
}
