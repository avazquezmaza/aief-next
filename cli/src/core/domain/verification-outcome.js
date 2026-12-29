// What `## Verification` in evidence.md declares (Change 0180, ADR-044). AIEF
// runs nothing: every outcome is what a person, an assistant or an imported
// report says. Only explicit markers count. The word "failed" in prose does
// not: it usually describes an error that was fixed.
import { findSection } from "./markdown-sections.js";

const MARKER = /^\s*(?:[-*+]\s+)?\**(failed|errors|not run|not applicable|manual)\**\s*:\**\s*(.*)$/i;
const FENCE = /^\s*(?:```|~~~)/;

// verificationOutcome(evidenceMd) -> { failed, notRun, passed }
// `failed` and `notRun` hold the declaring lines. `passed` is true when a
// command, a `Manual:` check or an imported report is shown; it says that
// something was recorded, never that it is true. Free-form evidence, without
// that heading, is read whole.
export function verificationOutcome(evidenceMd) {
  const outcome = { failed: [], notRun: [], passed: false };
  const body = findSection(evidenceMd, "Verification", { indented: true, untitled: false })?.body ?? String(evidenceMd || "");
  let fenced = false;
  for (const line of body.split(/\r?\n/)) {
    if (FENCE.test(line)) { fenced = !fenced; outcome.passed = true; continue; }
    if (fenced) continue;
    const marker = line.match(MARKER);
    const kind = marker?.[1].toLowerCase();
    const text = marker?.[2].trim() || "";
    // "Failed: 0" and "Errors: 0" are counts, as an imported report writes them.
    const count = text.match(/^\d+\b/)?.[0];
    if (kind === "errors" || (kind === "failed" && count !== undefined)) {
      if (Number(count) > 0) outcome.failed.push(line.trim());
    } else if (kind === "failed") outcome.failed.push(line.trim());
    else if (kind === "not run") outcome.notRun.push(line.trim());
    else if (kind === "manual") outcome.passed ||= text !== "";
    else if (kind !== "not applicable" && /`[^`]+`/.test(line)) outcome.passed = true;
  }
  return outcome;
}
