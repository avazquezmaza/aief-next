// The shared section reader (Change 0174).
import test from "node:test";
import assert from "node:assert/strict";
import { readHeadings, readSections, findSection } from "../src/core/domain/markdown-sections.js";
import { sectionHasContent } from "../src/core/services/change-verifier.js";
import { sectionBodySpan } from "../src/core/domain/evidence-sections.js";
import { evidenceSectionIsPlaceholder, parseDependsOn } from "../src/core/domain/change.js";
import { splitSections } from "../src/core/domain/definition-enrichment.js";

const bodies = (markdown, options) => readSections(markdown, options).map((s) => [s.title, s.body]);

test("headings carry level, title and exact position", () => {
  const markdown = "# Change\n\n## Scope  \n\n### In scope\n";
  const headings = readHeadings(markdown);
  assert.deepEqual(headings.map((h) => [h.level, h.title]), [[1, "Change"], [2, "Scope"], [3, "In scope"]]);
  for (const h of headings) assert.equal(markdown.slice(h.start, h.end), h.raw);
});

test("what is not a heading: no space, seven hashes, prose", () => {
  assert.deepEqual(readHeadings("#tag\n##NoSpace\n####### Seven\ntext ## Not\n"), []);
});

test("sub-headings belong to the section above them", () => {
  assert.deepEqual(bodies("# T\nintro\n## A\n\n### A1\na1\n#### A2\n## B\nb"), [["A", "\n\n### A1\na1\n#### A2\n"], ["B", "\nb"]]);
});

test("bullets, empty bullets and checkboxes stay in the body as written", () => {
  const body = "\n\n-\n- one\n* two\n+ three\n- [ ] open\n- [x] (human) done\n- [-] dropped\n  - nested\n";
  assert.deepEqual(bodies(`## Tasks${body}`), [["Tasks", body]]);
});

test("a heading inside a fenced code block counts, as in 4.3.0", () => {
  assert.deepEqual(bodies("## Evidence\n```md\n## Example\n- [ ] x\n```\nafter\n").map(([t]) => t), ["Evidence", "Example"]);
});

test("CRLF: titles and offsets exclude the line ending, bodies keep it", () => {
  const markdown = "## A\r\n\r\n- one\r\n## B\r\ntwo";
  const [a, b] = readSections(markdown);
  assert.deepEqual([a.title, a.raw, a.end], ["A", "## A", 4]);
  assert.equal(a.body, "\r\n\r\n- one\r\n");
  assert.equal(b.body, "\r\ntwo");
  assert.equal(markdown.slice(b.start, b.end), "## B");
});

test("empty sections, no sections and empty input", () => {
  assert.deepEqual(bodies("## A\n## B\n\n## C"), [["A", "\n"], ["B", "\n\n"], ["C", ""]]);
  for (const empty of ["", null, undefined, "prose only"]) assert.deepEqual(readSections(empty), []);
});

test("repeated headings are all returned; findSection takes the first, ignoring case", () => {
  const markdown = "## Notes\none\n## Other\n## NOTES\ntwo\n";
  assert.equal(readSections(markdown).length, 3);
  assert.equal(findSection(markdown, "notes").body, "\none\n");
  assert.equal(findSection(markdown, "Missing"), null);
});

test("an indented heading is text unless asked for", () => {
  const markdown = "## A\n  ## B\nb\n";
  assert.deepEqual(bodies(markdown), [["A", "\n  ## B\nb\n"]]);
  assert.deepEqual(bodies(markdown, { indented: true }).map(([t]) => t), ["A", "B"]);
});

test("a bare ## ends a section unless told to ignore it", () => {
  const markdown = "## A\na\n##\nb\n";
  assert.deepEqual(bodies(markdown), [["A", "\na\n"], ["", "\nb\n"]]);
  assert.deepEqual(bodies(markdown, { untitled: false }), [["A", "\na\n##\nb\n"]]);
});

test("splitTitle: a bare ## takes its title from the next line with text, and only when asked", () => {
  for (const markdown of ["##\nDepends on\n- 0001\n", "## \n\n  Depends on  \n- 0001\n", "##\r\nDepends on\r\n- 0001\r\n"]) {
    assert.equal(findSection(markdown, "Depends on"), null);
    const section = findSection(markdown, "Depends on", { splitTitle: true });
    assert.equal(section.body.trim(), "- 0001");
    assert.equal(markdown.slice(section.start, section.end), section.raw);
  }
  // The next line is a heading itself, or there is none: the ## stays untitled.
  for (const markdown of ["##\n## Depends on\n- 0001\n", "##\n", "##"]) assert.equal(readHeadings(markdown, { splitTitle: true })[0].title, "");
  // A heading that has a title is never changed.
  const whole = "# T\n## Scope\nDepends on\n### Sub\ntext\n";
  assert.deepEqual(readHeadings(whole, { splitTitle: true }), readHeadings(whole));
});

test("dependencies under a heading split in two are still read", () => {
  for (const heading of ["## Depends on", "##\nDepends on", "## \r\n\r\nDepends on\r"]) assert.deepEqual(parseDependsOn(`${heading}\n\n- 0001-base-api\n`), ["0001-base-api"]);
});

// Approved by the owner on 2026-12-25: `##` and two or more spaces, no title.
test("## with two or more spaces and no title creates no unnamed section in a Definition Change", () => {
  for (const spaces of ["  ", "    "]) {
    assert.deepEqual(splitSections(`## Context\nfirst\n##${spaces}\nsecond\n## Recommendation\nr\n`), { Context: `first\n##${spaces}\nsecond`, Recommendation: "r" });
  }
  assert.deepEqual(splitSections("##  \ntext before any section\n"), {});
});

// Provisionally approved on 2026-12-25. Only "\n" and "\r\n" end a line.
test("a lone CR, U+2028 and U+2029 are text inside a line, never a line break", () => {
  for (const separator of ["\r", "\u2028", "\u2029"]) {
    // Before a heading: the ## is no longer at the start of a line.
    assert.deepEqual(bodies(`## A\nx${separator}## B\ny\n`), [["A", `\nx${separator}## B\ny\n`]]);
    // After a title: what follows is part of the title.
    assert.deepEqual(bodies(`## A${separator}x\ny\n`), [[`A${separator}x`, "\ny\n"]]);
    // At the end of a title: whitespace, so the title does not change.
    assert.deepEqual(bodies(`## A${separator}\r\ny\n`), [["A", "\r\ny\n"]]);
  }
});

// The 4.3.0 defects that Change 0174 pinned here, corrected by Change 0177.
test("the defects pinned by Change 0174 are corrected", () => {
  assert.equal(sectionHasContent("## In scope\n\n-\n- real content\n", "In scope"), true);
  assert.equal(sectionHasContent("## Requirements\n\n## Acceptance Criteria\n", "Requirements"), false);
  const empty = "## Verification\n\n## Risks\n\nNone.\n";
  assert.equal(sectionBodySpan(empty, "Verification").bodyEnd, empty.indexOf("## Risks"));
  assert.deepEqual(sectionBodySpan("## Verification\r\n\r\nx\r\n", "Verification"), { bodyStart: 15, bodyEnd: 22 });
});

// Evidence placeholders: these two readings were covered only by the comparison
// with the 4.3.0 readers, removed by Change 0179.
test("an evidence section is found under an indented heading, and a bare ## does not end it", () => {
  assert.equal(evidenceSectionIsPlaceholder("  ## Summary\n\nWork.\n", "Summary"), false);
  assert.equal(evidenceSectionIsPlaceholder("## Summary\n\nPending.\n\n  ## Verification\n\nok\n", "Summary"), true);
  assert.equal(evidenceSectionIsPlaceholder("## Summary\n\n##\n\nWork.\n", "Summary"), false);
});
