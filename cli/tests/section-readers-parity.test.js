// Change 0174: each caller of the shared section reader must give the result
// its 4.3.0 reader gave. Generated documents mix the shapes that told the old
// readers apart; the generator is seeded, so a failure is reproducible. Delete
// this file together with legacy-section-readers.js.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as legacy from "../src/core/domain/legacy-section-readers.js";
import { splitSections } from "../src/core/domain/definition-enrichment.js";
import { evidenceSectionIsPlaceholder, parseSpecApprovalLines, parseDependsOn } from "../src/core/domain/change.js";
import { sectionHasContent } from "../src/core/services/change-verifier.js";
import { sectionBodySpan } from "../src/core/domain/evidence-sections.js";

const TITLES = ["Summary", "Verification", "Acceptance Criteria", "Depends on", "Requirements", "In scope", "Decision (human)"];
const LINES = [
  "", "", "-", "Pending.", "Some prose.", "- [ ]", "- [ ] (human) approve", "* [x] (review) checked", "+ [-] (human) skipped",
  "- 0001-base-api", "* `0002`", "  - nested", "```", "```md", "# Title", "### Sub", "#### Deep", "##", "## ", "#hashtag", "##NoSpace", "> quote", "   ",
  // A bare "##" above one of these is a heading split in two (4.3.0 accepted it in three readers).
  ...TITLES, "  Acceptance Criteria ", "###",
  ...TITLES.flatMap((t) => [`## ${t}`, `## ${t}`, `### ${t}`, `## ${t.toUpperCase()}`, `  ## ${t}`, `##  ${t}  `, `##\t${t}`, `## ${t} ##`, `## ${t} extra`])
];

function random(seed) {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Change 0177 corrected these two readers, so they agree with 4.3.0 only where
// 4.3.0 was right. Its first line decided: real text there still means content,
// nothing below still means none, and a "-" or a heading there decides nothing.
const agreed = { filled: 0, empty: 0, span: 0 };
function assertStrictAgrees(markdown, title) {
  const isCriteria = title === "Acceptance Criteria";
  const line = legacy.extractSection(markdown, title);
  const now = sectionHasContent(markdown, title, { anyLineBreak: isCriteria, emptyCheckboxes: isCriteria });
  const label = `${title} in ${JSON.stringify(markdown)}`;
  if (line === null || /^([-*+]|#{1,6}(\s.*)?)$/.test(line) || (isCriteria && /^[-*+] \[ \]$/.test(line))) return;
  if (line === "") return void (now === false && agreed.empty++);
  assert.equal(now, true, label);
  agreed.filled++;
}

// The text of a section, wherever 4.3.0 found the first one and did not run
// into the next heading.
function assertSpanAgrees(markdown, title) {
  const before = legacy.sectionBodySpan(markdown, title);
  if (!before) return;
  const now = sectionBodySpan(markdown, title);
  const text = markdown.slice(before.bodyStart, before.bodyEnd);
  if (now.bodyStart + 2 !== before.bodyStart || /^##(\s|$)/m.test(text)) return;
  assert.equal(markdown.slice(now.bodyStart, now.bodyEnd).trim(), text.trim(), `${title} in ${JSON.stringify(markdown)}`);
  agreed.span++;
}

function assertSame(markdown) {
  const check = (name, now, before) => assert.deepEqual(now, before, `${name} differs for ${JSON.stringify(markdown)}`);
  check("splitSections", splitSections(markdown), legacy.splitSections(markdown));
  check("parseSpecApprovalLines", parseSpecApprovalLines(markdown), legacy.parseSpecApprovalLines(markdown));
  check("parseDependsOn", parseDependsOn(markdown), legacy.parseDependsOn(markdown));
  for (const title of TITLES) {
    assertStrictAgrees(markdown, title);
    assertSpanAgrees(markdown, title);
  }
  for (const title of ["Summary", "Verification"]) check(`evidenceSectionIsPlaceholder ${title}`, evidenceSectionIsPlaceholder(markdown, title), legacy.evidenceSectionIsPlaceholder(markdown, title));
}

test("generated documents read the same as with the 4.3.0 readers", () => {
  const next = random(174);
  for (let n = 0; n < 6000; n++) {
    const lines = Array.from({ length: Math.floor(next() * 14) }, () => LINES[Math.floor(next() * LINES.length)]);
    const eol = ["\n", "\n", "\r\n"][Math.floor(next() * 3)];
    assertSame(lines.join(eol) + (next() < 0.7 ? eol : ""));
  }
});

test("every Change file in this repository reads the same as with the 4.3.0 readers", () => {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "changes");
  const files = fs.readdirSync(root, { recursive: true }).filter((file) => file.endsWith(".md"));
  assert.ok(files.length > 600);
  for (const file of files) {
    const markdown = fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");
    assertSame(markdown);
    assertSame(markdown.replace(/\n/g, "\r\n"));
  }
});

// Acceptance Criteria is read as in 4.3.0 whatever the line break is, so that an
// approval never stops blocking (owner decision, Change 0174).
test("Acceptance Criteria with unusual line breaks reads the same as with the 4.3.0 readers", () => {
  const next = random(2028);
  const pick = (list) => list[Math.floor(next() * list.length)];
  const lines = [
    "", "##", "##   ", "Acceptance Criteria", "## Acceptance Criteria", "## Acceptance Criteria", "  ## Acceptance Criteria", "### Acceptance Criteria",
    "## Next", "### Sub", "text", "-", "- [ ]", "- [ ] (human) approve", "- [ ] (human) approve", "- [x] (review) checked", "* [-] (review) dropped"
  ];
  let found = 0;
  for (let n = 0; n < 20000; n++) {
    let markdown = "";
    for (let i = Math.floor(next() * 12); i >= 0; i--) markdown += pick(lines) + pick(["\n", "\n", "\r\n", "\r", "\u2028", "\u2029", "\r\r\n", "\n\u2028", ""]);
    const label = JSON.stringify(markdown);
    const before = legacy.parseSpecApprovalLines(markdown);
    found += before.length ? 1 : 0;
    assert.deepEqual(parseSpecApprovalLines(markdown), before, label);
    assertStrictAgrees(markdown, "Acceptance Criteria");
  }
  assert.ok(found > 1000, `only ${found} documents had approvals`);
});

test("the comparisons for the two corrected readers did compare", () => {
  for (const [kind, count] of Object.entries(agreed)) assert.ok(count > 100, `${kind}: ${count}`);
});

// The accepted differences, stated once against the old code.
test("the other differences from the 4.3.0 readers are the two the owner accepted", () => {
  assert.deepEqual(legacy.splitSections("## A\nx\n##  \ny\n"), { A: "x", " ": "y" });
  assert.deepEqual(splitSections("## A\nx\n##  \ny\n"), { A: "x\n##  \ny" });
  for (const separator of ["\r", "\u2028", "\u2029"]) {
    const markdown = `text${separator}## Depends on\n- 0001\n`;
    assert.deepEqual(legacy.parseDependsOn(markdown), ["0001"]);
    assert.deepEqual(parseDependsOn(markdown), []);
  }
});
