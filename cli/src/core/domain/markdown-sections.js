// The one reader of Markdown sections in Change files (Change 0174). It says
// where headings and sections are; what a section means stays with each
// caller. Pure: no I/O, no dependencies.
//
// Positions are offsets into the original text, so a caller that edits a
// section can leave every other character as it was.
//
// Deliberate limits, all inherited from the readers this replaces:
// - A `## ` line inside a fenced code block counts as a heading.
// - Only ATX headings (`## Title`); a trailing `##` is part of the title.
// - Lines end at "\n" or "\r\n". A lone "\r", U+2028 or U+2029 is ordinary
//   whitespace inside a line, unless a caller asks for `anyLineBreak`; only
//   Acceptance Criteria does, so that no approval there stops blocking.

const HEADING = /^(\s*)(#{1,6})(?=\s|$)([\s\S]*)$/;

const LINE_BREAK = /\r?\n/g;
const ANY_LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/g;

// readHeadings(markdown, { splitTitle, anyLineBreak }) ->
//   [{ level, title, indented, raw, start, end }]
// `raw` is the line without its line ending; `start`/`end` delimit it. With
// `splitTitle`, a bare `##` takes its title from the next line that has text,
// unless that line is a heading, and `raw`/`end` then include that line.
// Callers that decide whether approvals block use it, so that a heading broken
// in two never hides one.
export function readHeadings(markdown, { splitTitle = false, anyLineBreak = false } = {}) {
  const text = String(markdown || "");
  const headings = [];
  const readLine = (start, end) => {
    const raw = text.slice(start, end);
    const match = raw.match(HEADING);
    if (match) headings.push({ level: match[2].length, title: match[3].trim(), indented: match[1] !== "", raw, start, end });
  };
  let start = 0;
  for (const lineBreak of text.matchAll(anyLineBreak ? ANY_LINE_BREAK : LINE_BREAK)) {
    readLine(start, lineBreak.index);
    start = lineBreak.index + lineBreak[0].length;
  }
  readLine(start, text.length);
  return splitTitle ? headings.map((h) => (h.title ? h : withTitleBelow(text, h, anyLineBreak))) : headings;
}

function withTitleBelow(text, heading, anyLineBreak) {
  // The rest of the heading's own line is blank, so the first text is on a later line.
  const below = text.slice(heading.end).match(anyLineBreak ? /^\s*(\S.*)/ : /^\s*(\S[^\n]*)/);
  if (!below || HEADING.test(below[1])) return heading;
  let end = heading.end + below[0].length;
  if (text[end] === "\n" && text[end - 1] === "\r") end -= 1;
  return { ...heading, title: below[1].trim(), raw: text.slice(heading.start, end), end };
}

// readSections(markdown, { indented, untitled, splitTitle, anyLineBreak }) -> every
// `##` section, in document order, as { ...heading, body }. A section ends at the next `##`
// heading, so `###` sub-headings belong to its body. By default a heading with
// leading spaces is ordinary text, and a bare `##` ends the section before it;
// the options exist because some callers have always read those otherwise.
export function readSections(markdown, { indented = false, untitled = true, splitTitle = false, anyLineBreak = false } = {}) {
  const text = String(markdown || "");
  const headings = readHeadings(text, { splitTitle, anyLineBreak }).filter((h) => h.level === 2 && (indented || !h.indented) && (untitled || h.title));
  return headings.map((heading, i) => ({ ...heading, body: text.slice(heading.end, headings[i + 1]?.start ?? text.length) }));
}

// The first section with this title, ignoring case, or null.
export function findSection(markdown, title, options) {
  const wanted = title.toLowerCase();
  return readSections(markdown, options).find((section) => section.title.toLowerCase() === wanted) || null;
}
