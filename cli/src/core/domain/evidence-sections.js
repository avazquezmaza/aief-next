// Targeted evidence.md section read/replace (Change 0071). Never touches any
// section other than the one named, and never touches anything in it besides
// its own previously-captured sub-block — the same "consume, never silently
// modify" discipline this project applies to evidence.md everywhere else
// (prompt()'s evidence guard, ADR-021's Requirement Verification).
//
// The capture is always rendered as its own `### <subHeading>` block, even
// when the section body was the untouched "Pending." placeholder — a second
// bug, also caught by manual testing before this shipped: an earlier version
// special-cased the placeholder (replacing the whole body with no
// sub-heading) and only recognized "already captured" by checking whether
// the *entire* body started with the marker — which broke the moment the
// section had prior human prose (the append path added a sub-block, but a
// second capture no longer saw a body starting with the marker, so it kept
// appending a new block instead of replacing the existing one). Always
// using the same sub-block shape makes "is this already my own capture"
// one check, regardless of what else is in the section.

import { readHeadings } from "./markdown-sections.js";

const SUB_HEADING = "Captured Test Report";

// { bodyStart, bodyEnd } of the section, or null: from the end of its heading
// line to the next `##` heading. The title must match exactly, case and spacing
// included, because this span is written to. An empty section is a span too, and
// "\n" and "\r\n" read the same (Change 0177).
export function sectionBodySpan(evidenceMd, heading) {
  const headings = readHeadings(evidenceMd).filter((h) => h.level === 2 && !h.indented);
  const at = headings.findIndex((h) => h.raw === `## ${heading}`);
  if (at === -1) return null;
  return { bodyStart: headings[at].end, bodyEnd: headings[at + 1]?.start ?? evidenceMd.length };
}

// replaceOrAppendEvidenceSection(evidenceMd, heading, ownMarkerPrefix, newBody)
//   -> the updated evidence.md string.
//
// The capture always lands as `### Captured Test Report\n\n<newBody>`:
// - Section body is empty or exactly "Pending." -> that sub-block becomes the whole
//   body (nothing human-written is lost — there was nothing there).
// - Section body already contains a `### Captured Test Report` sub-block
//   whose own content starts with `ownMarkerPrefix` (a previous capture) ->
//   that exact sub-block is replaced in place — idempotent, regardless of
//   what else is in the section (placeholder-replaced or human prose alike).
// - Any other existing body (real human/assistant prose, no prior capture)
//   -> left exactly as is; the sub-block is appended below it.
// - Heading not found at all (a non-standard evidence.md) -> a new
//   `## <heading>` section (with the sub-block as its body) is appended at
//   the end of the file.
// What is written uses the file's own line ending, the first one found in it.
export function replaceOrAppendEvidenceSection(evidenceMd, heading, ownMarkerPrefix, newBody) {
  const eol = evidenceMd.match(/\r?\n/)?.[0] ?? "\n";
  const subBlock = `### ${SUB_HEADING}\n\n${newBody}`.replace(/\r?\n/g, eol);
  const span = sectionBodySpan(evidenceMd, heading);
  if (!span) {
    const separator = evidenceMd.endsWith("\n") ? eol : eol + eol;
    return `${evidenceMd}${separator}## ${heading}${eol}${eol}${subBlock}${eol}`;
  }
  const { bodyStart, bodyEnd } = span;
  // Starts with the line breaks below the heading, so kept text stays where it is.
  const body = withoutTrailingBreaks(evidenceMd.slice(bodyStart, bodyEnd));
  const after = evidenceMd.slice(bodyEnd);
  const write = (kept, rest = "") =>
    `${evidenceMd.slice(0, bodyStart)}${kept}${eol}${eol}${subBlock}${rest}${eol}${after && eol}${after}`;

  if (body.trim() === "Pending.") return write("");

  const subHeadings = readHeadings(body).filter((h) => h.level === 3 && !h.indented);
  const own = subHeadings.findIndex((h) => h.raw === `### ${SUB_HEADING}` && body.slice(h.end).trimStart().startsWith(ownMarkerPrefix));
  if (own === -1) return write(body);
  // Replace only this prior sub-block, preserving everything before it (human
  // prose, or an earlier unrelated "### " sub-section) and after it untouched.
  const next = subHeadings[own + 1];
  return write(withoutTrailingBreaks(body.slice(0, subHeadings[own].start)), next ? eol + body.slice(next.start) : "");
}

const withoutTrailingBreaks = (text) => text.replace(/(?:\r?\n)+$/, "");
