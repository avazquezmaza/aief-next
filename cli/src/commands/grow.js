// Command handler: grow (Change 0185, ADR-046). Turns a Light Change into one
// with four files. It only adds the missing files: the author moves the text,
// so nothing written is ever lost, and an interrupted run can be repeated.
import path from "node:path";
import { loadChange, CHANGE_FILES } from "../core/domain/change.js";
import { sectionsToMove } from "../core/services/change-verifier.js";
import { section, parseArgs, resolveExplicitChange, resolveImplicitChange, printNext, writeFile, genericChangeFiles } from "./shared.js";

export function grow(args) {
  const parsed = parseArgs("grow", args);
  if (!parsed) return;
  section("AIEF Grow");
  console.log("Purpose: add spec.md, tasks.md and evidence.md to a Light Change. Never changes an existing file.\n");
  const selector = parsed.change ?? parsed._[0];
  const changeDir = selector ? resolveExplicitChange(selector) : resolveImplicitChange("aief grow");
  if (!changeDir) return;
  const name = path.relative(process.cwd(), changeDir);
  const before = loadChange(changeDir);
  const fail = (reason) => { console.error(`${name} ${reason} Nothing was written.`); process.exitCode = 1; };
  if (before.closed) return fail("is closed.");
  if (before.missing.includes("change.md")) return fail("has no change.md.");
  const files = genericChangeFiles();
  const created = CHANGE_FILES.filter((file) => file !== "change.md" && writeFile(path.join(changeDir, file), files[file]));
  if (!created.length) { console.log(`${name} already has the four files.`); return; }
  for (const file of created) console.log(`✓ Created ${name}/${file}`);
  for (const step of sectionsToMove(loadChange(changeDir))) console.log(`○ ${step}`);
  printNext(`edit ${name}/spec.md and tasks.md`, `aief verify --change ${before.basename}`);
}
