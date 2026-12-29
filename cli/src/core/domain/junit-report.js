// JUnit XML report parsing (Change 0071 — evidence capture from `aief close
// --evidence-from <path>`). AIEF never executes a test, a command, or
// reaches the network (ADR-021's own discipline) — this only reads a file
// the user's own test runner/CI already produced. Extraction is a fixed,
// deterministic regex over <testsuite ...> root attributes, summed across
// every suite found — the same "fixed regular expressions, never a
// heuristic parser, never AI" discipline sdd-model.js already established
// for Markdown extraction. No XML parser dependency — still zero runtime
// dependencies.

import { renderProvenance } from "./evidence-provenance.js";

// Quoted values may contain ">". Comments and CDATA are test output, not markup:
// they are matched whole and skipped, never removed, so the text around them
// cannot join into a tag.
const TOKEN_RE = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<testsuite\b((?:[^>"']|"[^"]*"|'[^']*')*)>|<\/testsuite\s*>/gi;
const ATTR_RE = /(\w[\w:-]*)="([^"]*)"/g;

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

const COUNTS = ["tests", "failures", "errors", "skipped", "time"];

// The totals of a suite with others inside it. Most tools repeat the inner
// totals in the outer suite, so adding both counts each test twice; some leave
// the outer one without totals. The larger of the two is right for both, and a
// failure inside is never hidden by an outer 0 (Change 0180).
function withNested(suite) {
  const inner = sumSuites(suite.nested);
  return Object.fromEntries(COUNTS.map((key) => [key, Math.max(num(suite.attrs[key]), inner[key])]));
}

function sumSuites(suites) {
  const totals = suites.map(withNested);
  return Object.fromEntries(COUNTS.map((key) => [key, totals.reduce((sum, t) => sum + t[key], 0)]));
}

// parseJUnitReport(content) -> { suiteCount, suiteNames, tests, failures,
//   errors, skipped, time, passed } | null (no <testsuite> element found).
// Suites inside another suite are part of it: they are not counted apart.
export function parseJUnitReport(content) {
  const root = { nested: [] };
  const open = [root];
  for (const match of String(content || "").matchAll(TOKEN_RE)) {
    if (match[0].startsWith("<!")) continue;
    if (match[1] === undefined) { if (open.length > 1) open.pop(); continue; }
    const suite = { attrs: Object.fromEntries([...match[1].matchAll(ATTR_RE)].map((a) => [a[1], a[2]])), nested: [] };
    open.at(-1).nested.push(suite);
    if (!match[1].trimEnd().endsWith("/")) open.push(suite);
  }
  const suites = root.nested;
  if (!suites.length) return null;

  const totals = sumSuites(suites);
  return {
    suiteCount: suites.length,
    suiteNames: suites.map((s) => s.attrs.name).filter(Boolean),
    ...totals,
    passed: Math.max(0, totals.tests - totals.failures - totals.errors - totals.skipped)
  };
}

// renderCapturedVerification(reportPath, report, provenance?) -> the
// "## Verification" section body text (Change 0071's own marker: literally
// starts with "Captured from `" — replaceOrAppendEvidenceSection() uses
// this prefix to recognize its own previous capture and safely re-capture,
// never to mistake genuine human prose for one).
//
// `provenance` (Change 0129, evidence-provenance.js's buildProvenance())
// is optional and purely additive: omitting it reproduces this function's
// exact pre-0129 output, byte for byte — existing callers/tests that never
// pass a third argument are unaffected.
export function renderCapturedVerification(reportPath, report, provenance) {
  const base = `Captured from \`${reportPath}\` (JUnit XML, ${report.suiteCount} suite(s)) — not executed by AIEF.\n\n- Tests: ${report.tests}\n- Passed: ${report.passed}\n- Failed: ${report.failures}\n- Errors: ${report.errors}\n- Skipped: ${report.skipped}\n- Duration: ${report.time}s`;
  if (!provenance) return base;
  return `${base}\n\n${renderProvenance(provenance)}`;
}
