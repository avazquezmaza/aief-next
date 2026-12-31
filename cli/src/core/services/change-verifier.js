// ChangeVerifier: every rule `aief verify` and `aief close` use to judge a
// Change, in one place. Both entry points read the same Change fields
// (missing/empty/closed/type/evidencePlaceholder/openTasksCount, computed
// once by loadChange()) so there is exactly one implementation of each rule
// — `close` does not carry a second, diverging copy of "is this ready".
import path from "node:path";
import { createVerificationReport, addLine, setNext } from "../domain/verification-report.js";
import { analyzeDefinitionSections } from "../domain/definition-enrichment.js";
import { parseApprovalLines, parseSpecApprovalLines, CHANGE_TYPES } from "../domain/change.js";
import { verificationOutcome } from "../domain/verification-outcome.js";
import { findSection, readHeadings } from "../domain/markdown-sections.js";
import { approvalsNeverUnchecked } from "./approval-history.js";
import { lightSignals } from "./light-signals.js";
import { reviewProblems } from "../domain/collaboration.js";

// Enrichment Changes are Discovery-phase: they precede a real implemented
// product, so a missing README.md must not fail verify by itself (limitation:
// this is a name/Type heuristic, not a full phase model — see docs/workflow.md,
// "Starting from a Requirement Source").
function checkEnrichmentChange(change) {
  const problems = [];
  const changeMd = change.files["change.md"];
  const specMd = change.files["spec.md"];
  if (!/^##\s*requirement\s*source/im.test(changeMd)) problems.push("change.md missing a Requirement Source section");
  if (!/read-only/i.test(changeMd)) problems.push("change.md does not mark the source as read-only");
  if (!/^##\s*open\s*questions/im.test(specMd)) problems.push("spec.md missing an Open Questions section");
  if (!/requires\s*human\s*review/im.test(changeMd)) problems.push("change.md missing the Requires Human Review status");
  return problems;
}

// What makes a Change with only change.md a valid Light Change (ADR-045). AIEF
// cannot tell whether work is simple, so it refuses what needs the other files:
// approvals, decisions and the types built on them. A Change that lost its other
// files does not have these sections, so it is still an error.
const LIGHT_SECTIONS = ["Scope", "Why light", "Acceptance Criteria", "Verification"];
const TYPES_NEVER_LIGHT = ["analysis", "definition", "enrichment"];
const ADD_FILES = "run aief grow to add spec.md, tasks.md and evidence.md";

function lightChangeProblems(change) {
  const changeMd = change.files["change.md"];
  const has = (title) => findSection(changeMd, title, { splitTitle: true, anyLineBreak: true }) !== null;
  const absent = LIGHT_SECTIONS.filter((title) => !has(title));
  const problems = [];
  if (absent.length) problems.push(`only change.md exists and it has no section: ${absent.join(", ")} — write what is missing for a Light Change, or ${ADD_FILES}`);
  if (TYPES_NEVER_LIGHT.includes(change.type)) problems.push(`Type ${change.type} cannot be a Light Change — ${ADD_FILES}`);
  if (has("Decision") || has("Decision (human)")) problems.push(`a Light Change cannot hold a Decision — ${ADD_FILES}`);
  for (const line of parseApprovalLines(changeMd.replace(/[\r\u2028\u2029]/g, "\n"))) {
    problems.push(`a Light Change cannot hold a (${line.label}) approval: "${line.text}" — ${ADD_FILES}`);
  }
  return problems;
}

// What a Change that grew from Light still has to move (ADR-046). With four
// files, nothing reads the criteria or the review in change.md, so an open item
// there would not stop the close. `Verification` alone is ordinary text in some
// Changes and says nothing.
export function sectionsToMove(change) {
  if (change.light || change.closed || change.missing.length) return [];
  const has = (title) => findSection(change.files?.["change.md"], title, { splitTitle: true, anyLineBreak: true }) !== null;
  const criteria = has("Acceptance Criteria");
  const why = has("Why light");
  return [
    ...(criteria ? ["change.md still has Acceptance Criteria: move them to spec.md"] : []),
    ...((criteria || why) && has("Verification") ? ["change.md still has Verification: move it to evidence.md"] : []),
    ...(has("Review") ? ["change.md still has Review: move it to evidence.md"] : []),
    ...(has("Handoff") ? ["change.md still has Handoff: move it to evidence.md"] : []),
    ...(why ? ["change.md still has Why light: remove it"] : [])
  ];
}

// Change 0150 (Analysis 0149, C0149-F1): `[-]` resolves an ordinary task
// but must not resolve a `(human)` or `(review)` approval — otherwise an
// approval can be skipped silently. `(gate:<id>)` lines already behave this
// way (taskLabelGate(), ADR-037), so they are not repeated here.
function abandonedApprovalProblems(tasksMd) {
  return parseApprovalLines(tasksMd)
    .filter((line) => line.state === "abandoned" && (line.label === "human" || line.label === "review"))
    .map((line) => `(${line.label}) approval marked [-]: "${line.text}" — an approval cannot be abandoned; check it, or remove the label and say why`);
}

// Change 0155 (B4 from Analysis 0154): an approval written as a spec.md
// Acceptance Criterion must hold a close exactly like one in tasks.md.
function specApprovalProblems(specMd) {
  return parseSpecApprovalLines(specMd)
    .filter((line) => line.state !== "checked")
    .map((line) => line.state === "abandoned"
      ? `(${line.label}) approval marked [-] in spec.md Acceptance Criteria: "${line.text}" — an approval cannot be abandoned; check it, or remove the label and say why`
      : `unchecked (${line.label}) approval in spec.md Acceptance Criteria: ${line.text}`);
}

// Change 0083 — `aief verify --strict`: objective, deterministic completeness
// checks, opt-in only. Every check here answers a yes/no question a machine
// can actually verify from the file — never a quality judgment. Default
// `aief verify` never calls this; see verify()/verifyProject()/verifyChange()
// below, all gated on an explicit `strict` parameter that defaults to false.
const TODO_TBD = /\b(TODO|TBD)\b/;
// Strips inline code spans (`...`, including ones a Markdown line-wrap
// carries across a newline) before TODO/TBD scanning — a token like
// `ACTIVE/TODO` documented as part of a recognized-vocabulary list is not an
// unresolved marker, and treating it as one would be a false positive no
// human actually needs reported.
function stripInlineCode(text) {
  return String(text || "").replace(/`[^`]*`/gs, "");
}

// Whether the `##` or `###` sections with this title say anything: true, false
// when they hold only blank lines, bare bullets, headings without a title and,
// for Acceptance Criteria, unlabeled empty checkboxes; or null when there is no
// such heading (Enrichment's spec.md has no `## Requirements` at all and must
// never be flagged for lacking one). A section runs to the next heading of its
// own level or higher, and every line counts (Change 0177).
//
// `anyLineBreak` is for Acceptance Criteria only, see parseSpecApprovalLines().
const SCAFFOLD_LINE = /^(?:[-*+]|#{1,6})?$/;
const SCAFFOLD_CRITERION = /^[-*+] \[ \]$/;

export function sectionHasContent(md, title, { anyLineBreak = false, emptyCheckboxes = false } = {}) {
  const text = String(md || "");
  const headings = readHeadings(text, { splitTitle: true, anyLineBreak }).filter((h) => !h.indented);
  const wanted = title.toLowerCase();
  const isContent = (line) => !SCAFFOLD_LINE.test(line) && !(emptyCheckboxes && SCAFFOLD_CRITERION.test(line));
  let found = null;
  for (const [i, h] of headings.entries()) {
    if ((h.level !== 2 && h.level !== 3) || h.title.toLowerCase() !== wanted) continue;
    const next = headings.slice(i + 1).find((other) => other.level <= h.level);
    const lines = text.slice(h.end, next?.start ?? text.length).split(anyLineBreak ? /[\n\r\u2028\u2029]/ : /\r?\n/);
    if (lines.some((line) => isContent(line.trim()))) return true;
    found = false;
  }
  return found;
}

// Change 0086 — a Definition Change (Change 0079) governance invariant: a
// `Decisions Required` entry is not resolved merely because its `(human)`
// approval *tasks* were checked off. Checking a task records that a human
// looked; it says nothing about what `## Decision (human)` actually
// contains. Reproduced: `aief close --yes` previously succeeded with every
// `(human)` task checked while `## Decision (human)` still held the
// scaffold's untouched "Pending human approval..." sentence — the exact
// Case 2 governance bypass a focused pre-merge review found. Shared by
// checkStrictCompleteness() (opt-in, informational) and
// checkChangeReadiness() (close-blocking, always on for Definition Changes)
// so the two never diverge on what "resolved" means.
export function definitionDecisionOutcomeProblem(change) {
  if (change.type !== "definition") return null;
  const changeMd = change.files?.["change.md"] || "";
  const { missing } = analyzeDefinitionSections(changeMd);
  const decisionsRequiredIsKnown = !missing.includes("Decisions Required");
  const decisionHasNoOutcome = missing.includes("Decision (human)");
  if (decisionsRequiredIsKnown && decisionHasNoOutcome) return "Decisions Required has content but Decision (human) records no outcome yet";
  return null;
}

// Sections that hold nothing but what the scaffold leaves. Used by --strict and
// by closingProblems(), with the same text.
function emptySectionProblems(change) {
  const problems = [];
  const changeMd = change.files?.["change.md"] || "";
  const specFile = change.light ? "change.md" : "spec.md";
  const specMd = change.files?.[specFile] || "";
  if (change.light) {
    for (const title of ["Scope", "Why light"]) if (sectionHasContent(changeMd, title) === false) problems.push(`change.md ${title} is empty`);
  }
  if (sectionHasContent(changeMd, "Success Criteria") === false) problems.push("change.md Success Criteria is still the scaffold placeholder");
  if (sectionHasContent(changeMd, "In scope") === false) problems.push("change.md Scope › In scope is still the scaffold placeholder");
  if (sectionHasContent(changeMd, "Out of scope") === false) problems.push("change.md Scope › Out of scope is still the scaffold placeholder");
  if (sectionHasContent(specMd, "Requirements") === false) problems.push("spec.md Requirements is empty");

  // The scaffold's own untouched placeholder is one unchecked box with no
  // label — genericChangeFiles() always writes it as "- [ ]" (shared.js),
  // but "-", "*" and "+" are equally valid CommonMark bullets, the same
  // "[-*+]" tolerance change.js's countOpenTasks() already applies to
  // tasks.md (Change 0075). This exact-string check only ever recognized
  // "-", so an author who typed "* [ ]" instead had this placeholder
  // silently accepted as real content under --strict (Change 0109).
  if (sectionHasContent(specMd, "Acceptance Criteria", { anyLineBreak: true, emptyCheckboxes: true }) === false) problems.push(`${specFile} Acceptance Criteria is empty`);
  return problems;
}

// checkStrictCompleteness(change) -> string[] — one problem string per
// objective gap found. Never subjective: every rule below is "this exact,
// literal condition is true", never a heuristic score.
export function checkStrictCompleteness(change) {
  const problems = [];
  const changeMd = change.files?.["change.md"] || "";
  const specMd = change.files?.["spec.md"] || "";
  const tasksMd = change.files?.["tasks.md"] || "";

  for (const [label, content] of [["change.md", changeMd], ["spec.md", specMd], ["tasks.md", tasksMd]]) {
    if (TODO_TBD.test(stripInlineCode(content))) problems.push(`${label} contains an unresolved TODO/TBD`);
  }

  problems.push(...emptySectionProblems(change));

  const definitionProblem = definitionDecisionOutcomeProblem(change);
  if (definitionProblem) problems.push(definitionProblem);

  for (const line of tasksMd.split(/\r?\n/)) {
    // "[-*+]" tolerance (Change 0115) — the same CommonMark-bullet gap
    // countOpenTasks() (change.js, Change 0075) and the Acceptance Criteria
    // check above (Change 0109) already close: this regex only ever
    // recognized "-", so a "* [ ] (human) ..." or "+ [ ] (human) ..." task
    // was silently invisible to --strict.
    const match = line.match(/^\s*[-*+]\s*\[\s\]\s*\(human\)\s*(.+)$/i);
    if (match) problems.push(`unresolved required human decision: ${match[1].trim()}`);
    // ADR-037/D4 (Change 0125): mirrors the (human) check above — a
    // specific, named message for an unresolved (review) task, closing the
    // message-quality gap found while researching ADR-037 (the generic
    // openTasksCount check in checkChangeReadiness() already blocked close
    // on this exact line; this only makes --strict name it specifically,
    // same as it already does for (human)).
    const reviewMatch = line.match(/^\s*[-*+]\s*\[\s\]\s*\(review\)\s*(.+)$/i);
    if (reviewMatch) problems.push(`unresolved required independent review: ${reviewMatch[1].trim()}`);
  }
  problems.push(...abandonedApprovalProblems(tasksMd));
  // Change 0155: errors only while open. On a closed Change they are notices
  // (addChangeLines), so history does not start failing — as in Change 0150.
  if (!change.closed) problems.push(...specApprovalProblems(specMd));

  return problems;
}

// The one place that phrases an uninterpretable status (finding F1). A status
// that was declared but could not be read is an ERROR, never a silent "open":
// the message quotes what was found and names what is accepted, so the author
// can fix the file instead of wondering why nothing happened.
// Change 0171 (R5): this used to suggest `aief close`, a command that cannot
// resolve an `unknown` state — close refuses to write while this problem
// stands, so the advice sent the author in a circle. It names the accepted
// values and both causes instead, and deliberately does not assert which of
// the two it is: `statusRaw` may hold either an uninterpretable value or one
// of two disagreeing declarations. Naming both causes keeps the message true
// without asserting which one applies; the declarations themselves are in
// change.md, one grep away.
function statusProblem(change) {
  if (change.statusState !== "unknown") return null;
  const raw = String(change.statusRaw || "").trim();
  const seen = raw ? `"${raw.length > 60 ? `${raw.slice(0, 60)}…` : raw}"` : "(empty)";
  return `status is declared but not understood: ${seen} — accepted values are Closed, Open, Proposed, Draft, In Progress. Two causes land here: a value that could not be interpreted, or two Status declarations that disagree. Fix the Status declaration(s) in change.md.`;
}

// The readiness rules `aief close` reports before marking a Change Closed —
// same underlying Change fields `verifyProject` uses, formatted as the
// short human-readable problem strings close() has always printed.
// Evidence blocks unless it is "complete": placeholder and partial still block
// (the safety property — nobody closes on an empty template), while residual
// "Pending." markers inside real evidence no longer do (finding F3).
export function checkChangeReadiness(change) {
  if (change.light) return lightReadiness(change);
  const evidenceProblem =
    change.evidenceState === "placeholder" ? "evidence.md has not been completed yet"
      : change.evidenceState === "partial" ? "evidence.md is only partially completed (placeholders still dominate)"
        : null;
  const status = statusProblem(change);
  // Change 0086: unlike the rest of `--strict`'s objective-completeness
  // checks (still opt-in only), this one specific Definition invariant is
  // always enforced at close — the same "close adds close-specific
  // questions on top of verify's structural ones" precedent openTasksCount
  // already set (see docs/cli.md's verify-vs-close note), scoped to exactly
  // the invariant a real governance bypass was found in, not the whole of
  // checkStrictCompleteness().
  const definitionProblem = definitionDecisionOutcomeProblem(change);
  const abandonedApprovals = abandonedApprovalProblems(change.files?.["tasks.md"]);
  const specApprovals = specApprovalProblems(change.files?.["spec.md"]);
  return [
    ...change.missing.map((f) => `${f} is missing`),
    ...change.empty.map((f) => `${f} is empty`),
    ...(status ? [status] : []),
    ...(evidenceProblem ? [evidenceProblem] : []),
    ...(change.openTasksCount ? [`${change.openTasksCount} unchecked task(s) in tasks.md`] : []),
    ...(definitionProblem ? [definitionProblem] : []),
    ...abandonedApprovals,
    ...specApprovals,
    ...closingProblems(change),
    ...sectionsToMove(change),
    ...reviewProblems(change)
  ];
}

// A Light Change (ADR-045) has its own list, because everything is in change.md.
function lightReadiness(change) {
  if (change.empty.length) return ["change.md is empty"];
  const status = statusProblem(change);
  return [
    ...(status ? [status] : []),
    ...lightChangeProblems(change),
    ...(change.evidenceState === "complete" ? [] : ["change.md Verification has not been completed yet"]),
    ...closingProblems(change),
    ...reviewProblems(change)
  ];
}

// The closing rules of ADR-044. They block since 5.0 (Change 0194), as part of
// checkChangeReadiness(); `aief verify --change` shows them for an open Change.
// To turn them back into notices, take them out of checkChangeReadiness().
// A closed Change is never judged.
export function closingProblems(change) {
  if (change.closed) return [];
  const specMd = change.files?.["spec.md"] || "";
  const evidenceFile = change.light ? "change.md" : "evidence.md";
  const evidenceMd = change.files?.[evidenceFile] || "";
  const problems = emptySectionProblems(change);

  if (change.light) {
    // Criteria and optional tasks are in one file, and none carries an approval.
    if (change.openTasksCount) problems.push(`${change.openTasksCount} unchecked item(s) in change.md`);
  } else if (specMd.trim()) {
    // A missing or empty spec.md is reported as such, once.
    // Unlabeled criteria only: (human) and (review) ones already block.
    const section = findSection(specMd, "Acceptance Criteria", { splitTitle: true, anyLineBreak: true });
    if (!section) problems.push("spec.md has no Acceptance Criteria section");
    const criteria = section?.body || "";
    const unchecked = (criteria.match(/^[ \t]*[-*+][ \t]*\[ \][ \t]*(?!\((?:human|review)\))\S/gim) || []).length;
    if (unchecked) problems.push(`${unchecked} unchecked Acceptance Criteria in spec.md`);
  }

  // An untouched or partial evidence.md is reported by the readiness rules.
  if (change.evidenceState !== "complete") return problems;
  const { failed, notRun, passed } = verificationOutcome(evidenceMd);
  const accepted = [...parseApprovalLines(change.files?.["tasks.md"]), ...parseSpecApprovalLines(specMd)]
    .some((line) => line.label === "human" && line.state === "checked" && /^accept(?:s|ed)?\b/i.test(line.text));
  const accept = change.light ? `fix it, or ${ADD_FILES} so that a person can accept it`
    : 'a person can accept it with a checked "(human) Accepted: ..." item';
  if (!accepted) {
    for (const line of failed) problems.push(`${evidenceFile} declares a failed verification: "${line}" — ${accept}`);
    for (const line of notRun) problems.push(`${evidenceFile} declares a check that was not run: "${line}" — ${accept}`);
  }
  if (!passed && !failed.length && !notRun.length) problems.push(`${evidenceFile} shows no verification: a command, a \`Manual:\` check or an imported report`);
  return problems;
}

// Full `aief verify` report: required top-level files, then every Change
// directory, then the "Next:" hint — in the same order and with the same
// text as the CLI has always produced.
export function verifyProject({ hasReadme, hasAgents, hasChangesDir, hasKnowledge, changes, cwd, strict = false }) {
  const report = createVerificationReport();
  const discoveryOnly = changes.length > 0 && changes.every((c) => c.type === "enrichment" || c.basename.includes("adopt-aief"));

  if (hasReadme) addLine(report, "ok", "✓ README.md");
  else if (discoveryOnly) addLine(report, "info", "○ README.md: not required yet — no implemented product (Discovery/Enrichment phase)");
  else addLine(report, "error", "✗ Missing: README.md");

  if (hasAgents) addLine(report, "ok", "✓ AGENTS.md");
  else addLine(report, "error", "✗ Missing: AGENTS.md");

  if (hasChangesDir) addLine(report, "ok", "✓ changes");
  else addLine(report, "error", "✗ Missing: changes");

  if (hasKnowledge) addLine(report, "ok", "✓ knowledge/");
  else addLine(report, "warn", "! Recommended but missing: knowledge/");

  // Closed Changes without problems are counted, not listed: their number only
  // grows, and it hid the open ones (Change 0183).
  const closed = { count: 0 };
  for (const change of changes) {
    addChangeLines(report, change, cwd, strict, closed);
  }
  if (closed.count) addLine(report, "ok", `✓ ${closed.count} closed Change${closed.count === 1 ? "" : "s"}`);

  if (!report.passed) {
    setNext(report, "fix the issues above, then run aief verify again");
  } else {
    const open = changes.filter((c) => !c.closed);
    if (!open.length) setNext(report, "no open Change — aief new-change <name> or aief analyze");
    else if (open.length === 1) {
      const activeChange = open[0];
      // The same rules as `close` (ADR-048): recommend it only when it would
      // accept the Change, and never send finished work back to `prompt`.
      if (!checkChangeReadiness(activeChange).length) setNext(report, `aief close --yes (active Change ${activeChange.basename} looks ready)`);
      else setNext(report, `aief prompt (work the active Change: ${activeChange.basename}), then aief close`);
    } else {
      // Multiple open Changes: never present one as "the active Change" —
      // selection must be explicit (Flux Portal dogfooding finding).
      setNext(report, `${open.length} open Changes — select explicitly: aief prompt --change <id> / aief close --yes --change <id>`);
    }
  }
  return report;
}

// One Change's report lines — shared verbatim between the whole-project mode
// and the single-Change mode (`aief verify --change <id>`), so both print the
// same judgment for the same Change. With `closed`, a closed Change that is
// complete adds to its count instead of a line; its problems are still printed.
function addChangeLines(report, change, cwd, strict = false, closed = null) {
  const name = path.relative(cwd, change.dir);
  if (!change.missing.length && !change.empty.length) {
    const structuralProblems = change.light ? lightChangeProblems(change)
      : change.type === "enrichment" ? checkEnrichmentChange(change) : [];
    // An uninterpretable status is reported before anything else: while it
    // stands, every other judgment about this Change rests on a guess (F1).
    const status = statusProblem(change);
    if (status) addLine(report, "error", `✗ ${name}: ${status}`);
    if (structuralProblems.length) {
      for (const p of structuralProblems) addLine(report, "error", `✗ ${name}: ${p}`);
    } else if (status) {
      // already reported
    } else if (change.evidenceState === "complete" && change.closed && closed) {
      closed.count += 1;
    } else if (change.evidenceState === "complete") {
      addLine(report, "ok", `✓ ${name}${change.closed ? " (closed)" : ""}`);
    } else if (change.closed) {
      addLine(report, "warn", `! ${name} is closed but ${change.light ? "its Verification" : "evidence.md"} was never completed`);
    } else if (change.evidenceState === "partial") {
      addLine(report, "info", `○ ${name} — in progress (evidence partially completed; placeholders still dominate)`);
    } else {
      addLine(report, "info", `○ ${name} — in progress (evidence not completed yet; expected until the Change is closed)`);
    }
    for (const p of [...sectionsToMove(change), ...reviewProblems(change)]) addLine(report, "warn", `! ${name}: ${p}`);
    // Change 0083: strict completeness runs in addition to the judgment
    // above, never instead of it — the informational/ok/warn line above
    // still says what it always said; --strict only adds objective-gap
    // errors on top, opt-in, defaulting to none of this ever running.
    if (strict) {
      // Notices on a closed Change: rules that came later never make it fail (ADR-044, Change 0196).
      const [level, mark] = change.closed ? ["warn", "!"] : ["error", "✗"];
      for (const p of checkStrictCompleteness(change)) addLine(report, level, `${mark} ${name}: [strict] ${p}`);
      // Change 0150 (decision in 0149): a notice, never an error — three
      // closed Analysis Changes predate the convention, and a deleted
      // approval line cannot be told apart from one that never existed.
      if (/^(analysis|definition)\b/.test(change.type) && !parseApprovalLines(change.files?.["tasks.md"]).some((line) => line.label === "human")) {
        addLine(report, "warn", `! ${name}: [strict] no (human) approval line — Analysis and Definition Changes normally require one`);
      }
      if (change.closed) {
        for (const p of specApprovalProblems(change.files?.["spec.md"])) addLine(report, "warn", `! ${name}: [strict] closed with ${p}`);
      }
      // Change 0172 (D1): a notice, never an error — git cannot tell an
      // assistant that wrote an approval already checked from a person who
      // wrote and checked their own in one commit. Open Changes only: closed
      // history predates the check and is not re-judged.
      if (!change.closed) {
        for (const { file, item } of approvalsNeverUnchecked(change.dir, change.files)) {
          addLine(report, "warn", `! ${name}: [strict] ${file}: ${item} is resolved but was never committed unchecked — confirm a person gave it`);
        }
      }
      // Change 0161: a notice, never an error — history holds free-text
      // values, and an unknown one already behaves as general.
      if (change.typeInfo && !change.typeInfo.recognized) {
        addLine(report, "warn", `! ${name}: [strict] Type "${change.typeInfo.raw}" is not a known value — use one of: ${CHANGE_TYPES.map((t) => t[0].toUpperCase() + t.slice(1)).join(", ")}`);
      }
    }
  } else {
    for (const f of change.missing) addLine(report, "error", `✗ ${name}/${f} missing`);
    for (const f of change.empty) addLine(report, "error", `✗ ${name}/${f} empty`);
  }
}

// Single-Change verification (`aief verify --change <id>`): judges exactly one
// Change with the same rules as verifyProject and names it explicitly, so the
// output always states which Change was verified.
export function verifyChange(change, cwd, strict = false) {
  const report = createVerificationReport();
  addLine(report, "info", `Verified Change: ${path.relative(cwd, change.dir)}`);
  addChangeLines(report, change, cwd, strict);
  const reported = strict ? checkStrictCompleteness(change) : [];
  for (const p of closingProblems(change).filter((p) => !reported.includes(p))) addLine(report, "warn", `! this Change cannot close yet: ${p}`);
  for (const p of lightSignals(change)) addLine(report, "warn", `! Light may not fit: ${p}`);
  if (!report.passed) setNext(report, "fix the issues above, then run aief verify again");
  else if (change.closed) setNext(report, "aief status");
  else if (checkChangeReadiness(change).length) setNext(report, `aief prompt --change ${change.basename}, then aief close --change ${change.basename}`);
  else setNext(report, `aief close --yes --change ${change.basename}`);
  return report;
}
