// Command handler: bootstrap (modularization, fourth slice). Self-contained
// relative to every other command group — only imports `analyze`/`newChange`
// (already-extracted handlers, for --interactive's guided next step) plus
// the shared kernel and a handful of core modules already used elsewhere.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { detectProject, recommendSkills, loadCatalog } from "../detect.js";
import { cwd, exists, writeFile, section, parseArgs, getChangeDirs, nextChangeId, genericChangeFiles } from "./shared.js";
import { analyze } from "./analyze.js";
import { newChange } from "./new-change.js";
import { configuredAssistant, installSkills } from "./skill.js";
import { offerApprovalGuard } from "./guard-offer.js";
import { ASSISTANTS } from "../core/domain/assistants.js";
import { inspectPolicyLoading } from "../core/domain/policy-loading.js";

// One extra ".." vs. cli.js's own original version of these paths: this
// file lives one directory deeper (cli/src/commands/, not cli/src/) — same
// lesson as commands/misc.js's printVersion() fix in the second slice.
const STANDARDS_TEMPLATES_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "templates", "standards");
// The canonical AGENTS.md. Adoption previously wrote a 14-line inline string that
// carried 7 of ~40 rules and none of the (human)/(review) gates, so adopted
// projects never received the governance AIEF documents for itself (Change 0040).
const AGENTS_TEMPLATE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "templates", "agents", "AGENTS.md");
const BASE_STANDARDS = ["base-standards.md", "documentation-standards.md", "testing-standards.md", "security-standards.md"];

// Explicit baseline tech ids for frontend/backend-standards.md — kept for
// ids that trigger these standards WITHOUT being a `when` trigger of any
// catalog Skill that names the file (e.g. "react"/"tailwind" alone recommend
// no Skill at all yet still need frontend guidance; "postgres" is only
// mentioned in a Skill's prose, never in a `when` array). Everything else is
// derived from the catalog itself (see idsRequiringStandard() below) —
// Change 0106 previously hand-extended this same list one detector at a
// time (aws/django/flask/fastapi/stripe/docker/kubernetes) to catch up with
// Changes 0098/0100's new detectors/Skills, and immediately fell behind
// again for "nextjs"/"multitenant" (deliberately left out of Change 0106's
// scope for lack of a confirmed reproduction). Deriving from the catalog
// closes that whole class of gap: any future Skill naming
// frontend-standards.md/backend-standards.md in its `standardsToRead` is
// picked up automatically, with no third hand-edit of this file required.
const EXPLICIT_FRONTEND_IDS = ["nextjs", "react", "tailwind"];
const EXPLICIT_BACKEND_IDS = ["nestjs", "postgres", "cognito", "n8n", "java"];

// idsRequiringStandard(standardFile, catalog) -> Set<techId>
// Every detector id that is a `when` trigger of a Skill whose own
// `standardsToRead` names `standardFile` — the same "does this stack need
// this standards file" question the catalog itself already answers via each
// Skill's declared metadata, read here instead of re-encoded by hand.
function idsRequiringStandard(standardFile, catalog) {
  const ids = new Set();
  for (const skill of catalog.skills) {
    if ((skill.standardsToRead || []).includes(standardFile)) {
      for (const id of skill.when || []) ids.add(id);
    }
  }
  return ids;
}

function standardsForProject(project, catalog = loadCatalog()) {
  const files = [...BASE_STANDARDS];
  const frontendIds = new Set([...EXPLICIT_FRONTEND_IDS, ...idsRequiringStandard("frontend-standards.md", catalog)]);
  const backendIds = new Set([...EXPLICIT_BACKEND_IDS, ...idsRequiringStandard("backend-standards.md", catalog)]);
  if ([...frontendIds].some((id) => project.tech[id])) files.push("frontend-standards.md");
  if ([...backendIds].some((id) => project.tech[id])) files.push("backend-standards.md");
  return files;
}
function createStandards(project) {
  const created = [];
  for (const file of standardsForProject(project)) {
    const template = path.join(STANDARDS_TEMPLATES_DIR, file);
    if (!fs.existsSync(template)) continue;
    if (writeFile(cwd("knowledge", "standards", file), fs.readFileSync(template, "utf8"))) created.push(file);
  }
  return created;
}
// Visible Skills: the recommended Skills become a readable artifact in the
// adopted project. The catalog stays the technical source; this file is the
// user-facing view. Skills are context, never commands.
function skillsDoc(project, skills) {
  const sections = skills.map((s) => {
    const lines = [`## ${s.name || s.id} (\`${s.id}\`)`, "", `- **Why recommended:** ${s.because.join("; ")}`];
    if (s.whenToUse) lines.push(`- **When to use:** ${s.whenToUse}`);
    if ((s.standardsToRead || []).length) lines.push(`- **Related standards:** ${s.standardsToRead.map((f) => `knowledge/standards/${f}`).join(", ")}`);
    lines.push(`- **Prompt context:** ${s.promptContext || "No operational content yet."}`);
    if ((s.commonRisks || []).length) lines.push(`- **Common risks:** ${s.commonRisks.join("; ")}`);
    if (s.evidenceExpectations) lines.push(`- **Evidence expectations:** ${s.evidenceExpectations}`);
    return lines.join("\n");
  }).join("\n\n");
  return `# Project Skills\n\n> Generated by AIEF during adoption. Skills are contextual knowledge for AI assistants working on this project — they are not commands and are never executed. The AIEF skills catalog remains the technical source; edit this file to add project-specific notes.\n\n${sections}\n`;
}
// Self-evidence: adopt documents what it actually did, so the adoption Change
// never sits with placeholder evidence. Humans still verify and close it.
function adoptionEvidence(project, skills, artifacts) {
  const today = new Date().toISOString().slice(0, 10);
  const signals = project.signals.length
    ? project.signals.map((s) => `- ${s.id} (${s.signal}): ${s.reasons.join("; ")}`).join("\n")
    : "- No strong signals detected.";
  const skillLines = skills.map((s) => `- ${s.id}: ${s.because.join("; ")}`).join("\n");
  const artifactLines = artifacts.map((a) => `- ${a}`).join("\n");
  return `# Evidence

> Generated by AIEF during adoption.

## Summary

AIEF was adopted in this project on ${today}. Only AIEF workflow structure was created.

## Activities Performed

${artifactLines}

## Verification

Guarantees respected during adoption:

- No functional code changed.
- No existing files overwritten.
- Only AIEF structure created.

Confirm the structure with \`aief verify\`.

## Findings

Detected signals:

${signals}

Recommended Skills:

${skillLines}

## Risks

- Weak signals are keyword heuristics; confirm or discard them during analysis.

## Recommendations

- Edit knowledge/standards/ so the "(adapt)" lines match this project.
- Run \`aief analyze\` to create a seeded Analysis Change.

## Artifacts Produced

${artifactLines}

## Lessons Learned

- None recorded at adoption time; add observations here if adoption surfaced anything.

## Next Change

Run \`aief analyze\` to create the analysis Change.
`;
}
// Creates the file the chosen assistant needs to load AGENTS.md (today only
// GEMINI.md, Change 0175), and only when the project does not already load it
// some other way. "wx" refuses to write over anything already there. Returns
// the created path, or null.
function createStarterFile(assistant, projectDir = process.cwd()) {
  const starter = ASSISTANTS[assistant]?.starterFile;
  if (!starter) return null;
  const policy = inspectPolicyLoading(projectDir, assistant);
  if (policy.state === "loads") return null;
  if (policy.missingFile === starter.path) {
    try {
      fs.writeFileSync(path.join(projectDir, starter.path), starter.content, { encoding: "utf8", flag: "wx" });
      console.log(`✓ Created ${starter.path} (loads AGENTS.md)`);
      return starter.path;
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
    }
  }
  const finding = policy.state === "unknown" ? `Cannot tell whether ${policy.name} loads AGENTS.md` : `${policy.name} does not load AGENTS.md yet`;
  console.log(`! ${finding}: ${policy.detail}. Existing files are never changed — ${policy.fix}`);
  return null;
}
// Shared by bootstrap: creates only visible AIEF structure (AGENTS.md,
// changes/, knowledge/) — never a hidden .aief/ directory
// (ADR-009: no hidden state) and never application code. Returns the list of
// newly created artifacts (empty when everything already existed).
function runAdoption(assistant = null) {
  const project = detectProject();
  const skills = recommendSkills(project);
  const artifacts = [];
  const signalIds = project.signals.map((s) => s.id);
  console.log(`\nDetected: ${signalIds.length ? signalIds.join(", ") : "no strong signals"} (details: aief doctor, knowledge/skills.md)`);
  if (!exists("AGENTS.md")) {
    writeFile(cwd("AGENTS.md"), fs.readFileSync(AGENTS_TEMPLATE, "utf8")); console.log("✓ Created AGENTS.md"); artifacts.push("AGENTS.md");
  } else console.log("✓ AGENTS.md already exists");
  fs.mkdirSync(cwd("changes"), { recursive: true }); fs.mkdirSync(cwd("knowledge"), { recursive: true });
  if (writeFile(cwd("knowledge", "README.md"), "# Knowledge\n\nCapture decisions, lessons learned, constraints and project context here.\n")) artifacts.push("knowledge/README.md");
  const createdStandards = createStandards(project);
  for (const file of createdStandards) { console.log(`✓ Created knowledge/standards/${file}`); artifacts.push(`knowledge/standards/${file}`); }
  if (!createdStandards.length) console.log("✓ knowledge/standards/ already present (nothing overwritten)");
  if (writeFile(cwd("knowledge", "skills.md"), skillsDoc(project, skills))) { console.log("Skills documented: knowledge/skills.md"); artifacts.push("knowledge/skills.md"); }
  else console.log("Skills documentation already exists: knowledge/skills.md");
  // No CI config is generated: it is host-specific (GitHub/GitLab/Bitbucket…) and
  // wiring `aief verify` into CI is the team's choice — docs/configuration.md "CI gate" (Change 0139).
  // ADR-039: the aief-change skill for the configured assistant, or for
  // every skill-capable assistant when none is configured.
  const starter = createStarterFile(assistant);
  if (starter) artifacts.push(starter);
  for (const result of installSkills(assistant)) if (result.status === "created" || result.status === "updated") artifacts.push(result.path);
  if (!getChangeDirs().some((dir) => path.basename(dir).includes("adopt-aief"))) {
    // Use the next free ID so adoption never collides with existing Changes.
    const id = nextChangeId();
    const dir = cwd("changes", `${id}-adopt-aief`);
    const files = genericChangeFiles(id, "adopt-aief", "Adopt AIEF workflow without changing application behavior.");
    artifacts.push(`changes/${id}-adopt-aief/ (this Change)`);
    // Everything here is already done by bootstrap, so this Change can close
    // under the same rules as any other (ADR-044, Change 0194).
    writeFile(path.join(dir, "change.md"), files["change.md"].replace("### In scope\n\n-", "### In scope\n\n- AGENTS.md, changes/, knowledge/ and the AIEF skills.").replace("### Out of scope\n\n-", "### Out of scope\n\n- Application code, and any file that already existed."));
    writeFile(path.join(dir, "spec.md"), "# Specification\n\n## Requirements\n\n- The project can be worked on with AIEF.\n\n## Acceptance Criteria\n\n- [x] AGENTS.md, changes/ and knowledge/ exist.\n- [x] No application code changed and no existing file was overwritten.\n");
    writeFile(path.join(dir, "tasks.md"), `# Tasks\n\n- [x] Create or preserve AGENTS.md.\n- [x] Create changes/ and knowledge/.\n- [x] Create knowledge/standards/ starter standards.\n- [x] Generate this Change's evidence automatically.\n- [ ] Edit knowledge/standards/ so the "(adapt)" lines match this project.\n- [ ] Run aief verify, then close this Change: aief close --yes --change adopt-aief\n\nNote: this Change can be closed before or after the Analysis Change. With more than one Change open, name the target explicitly: aief prompt --change <id> / aief close --yes --change <id>.\n`);
    writeFile(path.join(dir, "evidence.md"), adoptionEvidence(project, skills, artifacts));
    console.log(`✓ Created changes/${id}-adopt-aief (evidence generated automatically)`);
  } else console.log("✓ Adoption Change already exists");
  return artifacts;
}
function initProject(name, opts = {}) { if (!name) return bootstrapHere(opts); const projectPath = path.resolve(name); if (fs.existsSync(projectPath)) { console.error(`Project already exists: ${projectPath}\n\nChoose a different name, or cd into it and run aief bootstrap there.`); process.exitCode = 1; return; } writeFile(path.join(projectPath, "README.md"), `# ${name}\n\nThis project uses AIEF.\n`); writeFile(path.join(projectPath, "AGENTS.md"), fs.readFileSync(AGENTS_TEMPLATE, "utf8")); fs.mkdirSync(path.join(projectPath, "changes"), { recursive: true }); fs.mkdirSync(path.join(projectPath, "knowledge"), { recursive: true }); fs.mkdirSync(path.join(projectPath, "src"), { recursive: true }); fs.mkdirSync(path.join(projectPath, "tests"), { recursive: true }); console.log(`Created AIEF project: ${projectPath}`); createStarterFile(opts.assistant, projectPath); installSkills(opts.assistant ?? null, projectPath); offerApprovalGuard(opts.assistant ?? null, projectPath); }
// `aief bootstrap` (current directory) replaces `init`/`adopt` (Change
// 0052). It creates only visible structure via runAdoption() and ends with
// one recommended next command.
// True if `startDir` has an ancestor (strictly above it, never itself)
// whose own AGENTS.md and changes/ coexist — the same two markers
// bootstrap's own "Detected:" section already checks for this directory.
// Walks up to the filesystem root; returns null if none is found.
function findAncestorAiefProject(startDir) {
  let dir = path.dirname(startDir);
  while (true) {
    const changesDir = path.join(dir, "changes");
    if (fs.existsSync(path.join(dir, "AGENTS.md")) && fs.existsSync(changesDir) && fs.statSync(changesDir).isDirectory()) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null; // reached the filesystem root
    dir = parent;
  }
}
function bootstrapHere(opts = {}) {
  section("AIEF Bootstrap");
  console.log("Purpose: bootstrap the current directory to work with AIEF.\nCreates only visible AIEF structure; never modifies application code, never overwrites existing files.\n");
  // Ancestor-detection guard (Change 0078): nothing in AIEF walks upward to
  // find a project root (docs/getting-started.md — explicit over implicit,
  // by design), so a subdirectory of an already-bootstrapped project looks,
  // from here, exactly like a fresh location. That silence is dangerous
  // specifically for bootstrap, the one command that WRITES a governance
  // structure: unchecked, it creates a second, independent one nested
  // inside the real project with no warning. Only fires when this
  // directory isn't already bootstrapped itself — an ordinary idempotent
  // re-run (below) is untouched. Narrow and local to this one pre-flight
  // check; no other command's working-directory resolution changes.
  if (!(exists("AGENTS.md") && exists("changes")) && opts.force !== true) {
    const ancestor = findAncestorAiefProject(process.cwd());
    if (ancestor) {
      console.error(`An AIEF project already exists at ${ancestor} — bootstrapping here would create a second, independent structure nested inside it.\nRun aief commands from ${ancestor} instead, or pass --force to bootstrap here anyway.`);
      process.exitCode = 1;
      return;
    }
  }
  console.log("Detected:");
  console.log(exists("AGENTS.md") ? "✓ AGENTS.md" : "○ AGENTS.md: not present (will be created)");
  console.log(exists("changes") ? "✓ changes/" : "○ changes/: not present (will be created)");
  const artifacts = runAdoption(opts.assistant ?? null);
  console.log(`\n${"─".repeat(60)}`);
  console.log(artifacts.length
    ? `Bootstrap complete — created ${artifacts.length} new artifact(s) (see above).`
    : "Bootstrap complete — this directory was already bootstrapped, nothing new to create.");
  offerApprovalGuard(opts.assistant ?? null, process.cwd());
  const guided = opts.interactive === true && bootstrapInteractiveNextStep();
  if (guided) return;
  console.log("\nNext steps:");
  console.log("  1. Run: aief doctor");
  console.log("  2. Create your first AIEF change: aief new-change <name>");
}
// Line-buffered stdin reader for --interactive's (possibly multi-question)
// flow. Unlike promptSync() (a single blocking read for a real TTY, where
// exactly one line is ever needed), --interactive
// has no isTTY gate and may run over piped/automated stdin (Change 0068's own
// test suite) — where a single read() can return several newline-terminated
// answers at once. This buffers any bytes read past the first newline so a
// second question doesn't lose them.
function makeLineReader() {
  let buffered = "";
  return function readLine(question) {
    process.stdout.write(question);
    while (!buffered.includes("\n")) {
      const chunk = Buffer.alloc(2048);
      let bytesRead;
      try { bytesRead = fs.readSync(0, chunk, 0, chunk.length, null); } catch { bytesRead = 0; }
      if (bytesRead === 0) break; // EOF — return whatever was buffered, if anything.
      buffered += chunk.toString("utf8", 0, bytesRead);
    }
    const newlineIndex = buffered.indexOf("\n");
    let line;
    if (newlineIndex === -1) { line = buffered; buffered = ""; }
    else { line = buffered.slice(0, newlineIndex); buffered = buffered.slice(newlineIndex + 1); }
    return line.trim();
  };
}
// `--interactive` (Change 0068): merges the manual "read Next steps, then
// separately type aief analyze / aief new-change <name>" flow into one
// guided prompt, for users who opt in. Returns true if it handled the
// "what's next" step itself (so bootstrapHere() skips the static text);
// false if the caller should fall back to it.
function bootstrapInteractiveNextStep() {
  const readLine = makeLineReader();
  const answer = readLine(
    '\nCreate your first Change now?\n  [a] Analyze this existing project (aief analyze)\n  [n] Start a new feature Change (aief new-change)\n  [s] Skip — I\'ll run a command myself\nChoice [s]: '
  ).toLowerCase();
  if (answer === "a" || answer === "analyze") { analyze([]); return true; }
  if (answer === "n" || answer === "new-change") {
    const name = readLine("Change name: ");
    if (name) { newChange([name]); return true; }
    console.log("No name given — skipping.");
    return false;
  }
  return false;
}
export function bootstrap(args) {
  const parsed = parseArgs("bootstrap", args);
  if (!parsed) return;
  // A new project (`bootstrap <name>`) has no knowledge/assistant.json yet:
  // only an explicit --assistant applies there.
  const resolved = parsed._[0] && parsed.assistant === undefined ? { assistant: null } : configuredAssistant(parsed.assistant);
  if (resolved.error) { console.error(`--assistant: ${resolved.error}`); process.exitCode = 1; return; }
  initProject(parsed._[0], { interactive: parsed.interactive === true, force: parsed.force === true, assistant: resolved.assistant });
}
