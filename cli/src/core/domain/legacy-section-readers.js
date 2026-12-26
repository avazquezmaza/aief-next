// The six section readers replaced by markdown-sections.js (Change 0174),
// copied unchanged from AIEF 4.3.0. Nothing in the product uses them: they are
// what the parity tests compare the shared reader against. Their removal waits
// for the independent review ADR-014 requires; the proposal is in
// changes/0174-shared-markdown-section-reader/evidence.md.
import { parseApprovalLines } from "./change.js";

// From domain/definition-enrichment.js
export function splitSections(changeMd) {
  const sections = {};
  const lines = String(changeMd || "").split(/\r?\n/);
  let current = null;
  let buffer = [];
  const flush = () => {
    if (current !== null) sections[current] = buffer.join("\n").trim();
  };
  for (const line of lines) {
    const match = line.match(/^##\s+(.+?)\s*$/);
    if (match) {
      flush();
      current = match[1];
      buffer = [];
    } else if (current !== null) {
      buffer.push(line);
    }
  }
  flush();
  return sections;
}

// From domain/change.js
function evidenceLineCounts(evidenceMd) {
  let pending = 0;
  let substantive = 0;
  for (const line of String(evidenceMd || "").split(/\r?\n/)) {
    const text = line.trim();
    if (!text) continue;
    if (/^Pending\.$/.test(text)) { pending++; continue; }
    if (/^#{1,6}\s/.test(text)) continue;
    if (/^>/.test(text)) continue;
    substantive++;
  }
  return { pending, substantive };
}

// From domain/change.js
export function evidenceSectionIsPlaceholder(evidenceMd, name) {
  const lines = String(evidenceMd || "").split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp(`^##\\s+${name}\\s*$`, "i").test(line.trim()));
  if (start === -1) return false;
  for (const line of lines.slice(start + 1)) {
    if (/^##\s/.test(line.trim())) break;
    if (evidenceLineCounts(line).substantive) return false;
  }
  return true;
}

// From domain/change.js
export function parseSpecApprovalLines(specMd) {
  const match = String(specMd || "").match(/^##\s+Acceptance Criteria\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im);
  if (!match) return [];
  return parseApprovalLines(match[1]).filter((line) => line.label === "human" || line.label === "review");
}

// From domain/change.js
export function parseDependsOn(changeMd) {
  const match = String(changeMd || "").match(/^##\s+Depends on\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im);
  if (!match) return [];
  const ids = [];
  for (const line of match[1].split(/\r?\n/)) {
    const item = line.match(/^\s*[-*+]\s+`?(\d+(?:-[a-z0-9][a-z0-9-]*)?)`?/i);
    if (item) ids.push(item[1]);
  }
  return ids;
}

// From services/change-verifier.js
export function extractSection(md, headingText) {
  const escaped = headingText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = String(md || "").match(new RegExp(`^(#{2,3})\\s+${escaped}\\s*\\r?\\n([\\s\\S]*?)(?=\\r?\\n#{2,3}\\s|$)`, "im"));
  return match ? match[2].trim() : null;
}

// From domain/evidence-sections.js
function findHeadingStart(evidenceMd, heading) {
  const marker = `## ${heading}\n\n`;
  if (evidenceMd.startsWith(marker)) return 0;
  const withNewline = evidenceMd.indexOf(`\n${marker}`);
  return withNewline === -1 ? -1 : withNewline + 1;
}

// From domain/evidence-sections.js
export function sectionBodySpan(evidenceMd, heading) {
  const headingStart = findHeadingStart(evidenceMd, heading);
  if (headingStart === -1) return null;
  const bodyStart = headingStart + `## ${heading}\n\n`.length;
  const nextHeading = evidenceMd.indexOf("\n## ", bodyStart);
  const bodyEnd = nextHeading === -1 ? evidenceMd.length : nextHeading;
  return { bodyStart, bodyEnd };
}
