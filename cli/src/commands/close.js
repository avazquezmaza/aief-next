// Command handler: close (modularization, sixth slice). Self-contained —
// confirmed independent of verify.js. Readiness is checkChangeReadiness()
// for every Change (ADR-038).
import fs from "node:fs";
import path from "node:path";
import { loadChange, isClosedContent, markClosedContent, parseApprovalLines, parseSpecApprovalLines } from "../core/domain/change.js";
import { checkChangeReadiness, closingProblems } from "../core/services/change-verifier.js";
import { lightSignals } from "../core/services/light-signals.js";
import { parseJUnitReport, renderCapturedVerification } from "../core/domain/junit-report.js";
import { buildProvenance } from "../core/domain/evidence-provenance.js";
import { replaceOrAppendEvidenceSection } from "../core/domain/evidence-sections.js";
import { read, writeFile, section, parseArgs, resolveExplicitChange, resolveImplicitChange, printNext, buildProjectGraph, isClosed, getChangeDirs } from "./shared.js";

// ADR-038 (Q2 in Change 0156): an open dependency is a notice, never a
// block — the human decides whether closing out of order is fine.
function printOpenDependencies(changeId) {
  const graph = buildProjectGraph();
  const dirs = new Map(getChangeDirs().map((dir) => [path.basename(dir), dir]));
  for (const edge of graph.edges.filter((e) => e.from === changeId)) {
    const dir = dirs.get(edge.to);
    if (dir && !isClosed(dir)) console.log(`! depends on ${edge.to}, which is still open`);
  }
}

// Change 0150 (Analysis 0149): AIEF cannot verify who checked an approval,
// so it shows the human exactly which checked approvals a close relies on.
// Change 0155: spec.md Acceptance Criteria approvals are listed too, marked
// with their file so the human sees where each one was checked.
function printApprovalsReliedOn(tasksMd, specMd) {
  const approvals = [
    ...parseApprovalLines(tasksMd).filter((line) => line.state === "checked").map((line) => `(${line.label}) ${line.text}`),
    ...parseSpecApprovalLines(specMd).filter((line) => line.state === "checked").map((line) => `(${line.label}) ${line.text} [spec.md]`)
  ];
  if (!approvals.length) { console.log("Approvals relied on: none"); return; }
  console.log("Approvals relied on:");
  for (const line of approvals) console.log(`  - ${line}`);
}

function markClosed(changeDir) {
  const file = path.join(changeDir, "change.md");
  const original = read(file);
  // Change 0171: the rewrite is the domain's (`markClosedContent`, the exact
  // inverse of parseChangeStatus), and the candidate it returns is verified
  // before it is written — a rewrite that would not read back as closed
  // writes nothing at all. Verification is against change.md content, not
  // isClosed(): close() only ever writes change.md, and the manifest-aware
  // isClosed() answers a different question (Change 0043 finding B1).
  const candidate = markClosedContent(original, new Date().toISOString().slice(0, 10));
  if (!isClosedContent(candidate)) return false;
  if (candidate !== original) writeFile(file, candidate, true);
  return true;
}
export function close(args) {
  const parsed = parseArgs("close", args);
  if (!parsed) return;
  section("AIEF Close");
  console.log("Purpose: check that the active Change is ready and, with --yes, mark it Closed in change.md.\n");
  // Closing is the most destructive workflow command: with multiple open
  // Changes it never picks one implicitly — selection must be explicit.
  const changeDir = typeof parsed.change === "string"
    ? resolveExplicitChange(parsed.change)
    : resolveImplicitChange("aief close --yes");
  if (!changeDir) { printNext("aief status (list open Changes)", "aief new-change <name>"); return; }
  const name = path.relative(process.cwd(), changeDir);
  let change = loadChange(changeDir);
  if (change.closed) { console.log(`${name} is already closed.`); return; }
  // --evidence-from <path> (Change 0071): AIEF never executes a test, a
  // command, or reaches the network (ADR-021) — this only reads a report
  // file the user's own test runner/CI already produced, and fills in
  // evidence.md's ## Verification section (change.md's, when Light) with it. Runs before the
  // readiness check below, so a freshly-captured report is reflected in it.
  if (typeof parsed["evidence-from"] === "string") {
    const reportPath = parsed["evidence-from"];
    const resolvedPath = path.resolve(process.cwd(), reportPath);
    if (!fs.existsSync(resolvedPath)) { console.error(`--evidence-from: no such file: ${reportPath}`); process.exitCode = 1; return; }
    let reportContent;
    try { reportContent = fs.readFileSync(resolvedPath, "utf8"); } catch (err) { console.error(`--evidence-from: could not read ${reportPath}: ${err.message}`); process.exitCode = 1; return; }
    const report = parseJUnitReport(reportContent);
    if (!report) { console.error(`--evidence-from: no <testsuite> element found in ${reportPath}. Supported format: JUnit XML.`); process.exitCode = 1; return; }
    // Change 0129: provenance is computed from the exact bytes just read
    // above (reportContent), never a re-read — avoids a TOCTOU gap between
    // what AIEF hashed and what it actually parsed.
    const provenance = buildProvenance(reportPath, reportContent, "aief close --evidence-from", "junit-xml", process.cwd());
    const verificationBody = renderCapturedVerification(reportPath, report, provenance);
    const evidenceFile = change.light ? "change.md" : "evidence.md";
    const evidencePath = path.join(changeDir, evidenceFile);
    const currentEvidence = read(evidencePath);
    const updatedEvidence = replaceOrAppendEvidenceSection(currentEvidence, "Verification", "Captured from `", verificationBody);
    if (updatedEvidence !== currentEvidence) {
      writeFile(evidencePath, updatedEvidence, true);
      console.log(`Captured ${report.tests} test(s) (${report.failures} failed, ${report.errors} error(s)) from ${reportPath} into ${name}/${evidenceFile}'s Verification section.\n`);
      change = loadChange(changeDir); // re-read: evidenceState may have changed
    }
  }
  // Same rules aief verify uses (core/services/change-verifier.js), never a
  // second, diverging implementation of "is this Change ready".
  const problems = checkChangeReadiness(change);
  const blocked = problems.length > 0;
  console.log(`Change: ${name}\n`);
  if (!blocked) {
    console.log("✓ All readiness checks passed.");
    printApprovalsReliedOn(change.files["tasks.md"], change.files["spec.md"]);
  }
  else for (const problem of problems) console.log(`○ ${problem}`);
  // ADR-044: notices in 4.4, so that a project can adapt before 5.0 blocks.
  for (const problem of closingProblems(change).filter((p) => !problems.includes(p))) console.log(`! AIEF 5.0 will not close this: ${problem}`);
  for (const signal of lightSignals(change)) console.log(`! Light may not fit: ${signal}`);
  printOpenDependencies(change.basename);
  if (!parsed.yes) { printNext(blocked ? "resolve the items above, then: aief close --yes" : "aief close --yes"); return; }
  if (blocked) { console.error("\nNot closed: resolve the items above first."); process.exitCode = 1; return; }
  if (!markClosed(changeDir)) { console.error(`\nCould not mark ${name} as Closed — check the Status section in change.md.`); process.exitCode = 1; return; }
  console.log(`\n✓ Closed ${name}.`);
  printNext("git status", "aief status");
}
