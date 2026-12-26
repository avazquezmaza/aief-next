// Corpus comparison for Change 0174: what AIEF derives from every Change of one or more projects.
//
//   node corpus-check.mjs snapshot <cli/src dir> <out.json> <project dir>...
//   node corpus-check.mjs compare <before.json> <after.json>
//
// Read-only on the projects. The output holds only digests and positions, never names, paths or text,
// so a snapshot of someone else's project reveals nothing about it. `compare` prints totals and the
// field that differs. Changes created after the snapshot are ignored: the list is keyed by content.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const sha = (value) => crypto.createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value) ?? "undefined").digest("hex").slice(0, 16);

async function snapshot(srcDir, outFile, projects) {
  const load = (file) => import(pathToFileURL(path.resolve(srcDir, file)));
  const change = await load("core/domain/change.js");
  const definition = await load("core/domain/definition-enrichment.js");
  const sections = await load("core/domain/evidence-sections.js");
  const verifier = await load("core/services/change-verifier.js");
  const result = {};
  for (const project of projects) {
    const root = path.join(project, "changes");
    for (const name of fs.readdirSync(root).sort()) {
      const dir = path.join(root, name);
      if (!/^\d+-/.test(name) || !fs.existsSync(path.join(dir, "change.md"))) continue;
      const loaded = change.loadChange(dir);
      const md = loaded.files;
      // Two Changes with the same name and content in related projects must stay apart: key by path digest.
      const key = `${sha(dir)}:${sha(md)}`;
      result[key] = {
        status: sha(change.parseChangeStatus(md["change.md"])),
        type: sha(loaded.typeInfo),
        dependsOn: sha(loaded.dependsOn),
        openTasks: loaded.openTasksCount,
        taskApprovals: sha(change.parseApprovalLines(md["tasks.md"])),
        specApprovals: sha(change.parseSpecApprovalLines(md["spec.md"])),
        definition: sha(definition.analyzeDefinitionSections(md["change.md"])),
        definitionOutcome: sha(verifier.definitionDecisionOutcomeProblem({ ...loaded, type: "definition" })),
        evidenceState: loaded.evidenceState,
        evidenceCapture: sha(["Verification", "Summary"].map((h) => sections.replaceOrAppendEvidenceSection(md["evidence.md"], h, "Captured from `", "Captured from `x`"))),
        strict: sha(verifier.checkStrictCompleteness(loaded)),
        strictCount: verifier.checkStrictCompleteness(loaded).length,
        close: sha(verifier.checkChangeReadiness(loaded)),
        verify: sha(verifier.verifyChange(loaded, project, false)),
        verifyStrict: sha(verifier.verifyChange(loaded, project, true))
      };
    }
  }
  fs.writeFileSync(outFile, `${JSON.stringify(result, null, 1)}\n`);
  console.log(`${Object.keys(result).length} Changes recorded`);
}

function compare(beforeFile, afterFile) {
  const before = JSON.parse(fs.readFileSync(beforeFile, "utf8"));
  const after = JSON.parse(fs.readFileSync(afterFile, "utf8"));
  const fields = {};
  let compared = 0;
  const missing = [];
  for (const [key, was] of Object.entries(before)) {
    const now = after[key];
    if (!now) { missing.push(key); continue; }
    compared += 1;
    for (const field of Object.keys(was)) if (was[field] !== now[field]) (fields[field] ||= []).push(key);
  }
  const differing = Object.values(fields).flat().length;
  console.log(`Compared ${compared} Changes, ${Object.keys(Object.values(before)[0]).length} fields each: ${differing} difference(s); ${missing.length} no longer present with the same content`);
  for (const [field, keys] of Object.entries(fields)) console.log(`- ${field}: ${keys.length} (${keys.slice(0, 5).join(", ")})`);
  if (differing || missing.length) process.exitCode = 1;
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === "snapshot") await snapshot(rest[0], rest[1], rest.slice(2));
else if (mode === "compare") compare(rest[0], rest[1]);
else { console.error("usage: snapshot <src> <out> <project>... | compare <before> <after>"); process.exitCode = 1; }
