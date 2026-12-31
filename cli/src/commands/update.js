// Command handler: update (Change 0160). Refreshes AGENTS.md and installed
// skills, and the approval guard, when they are unmodified older AIEF versions.
import { updateProject, describeUpdate } from "../core/services/project-updater.js";
import { skillAssistantIds, inspectSkill, REVIEW_SKILL } from "../core/domain/assistant-skill.js";
import { section, parseArgs, printNext } from "./shared.js";

export function update(args = []) {
  const parsed = parseArgs("update", args);
  if (!parsed) return;
  section("AIEF Update");
  console.log("Purpose: refresh AGENTS.md, the installed AIEF skills and the approval guard when nobody edited them. Never overwrites an edited file.\n");
  const results = updateProject(process.cwd());
  for (const result of results) console.log(describeUpdate(result));
  // AGENTS.md delegates the Change procedure to the aief-change skill
  // (ADR-039): say which skill-capable assistants do not have it yet.
  const notInstalled = skillAssistantIds().filter((id) => inspectSkill(process.cwd(), id).state === "missing");
  if (notInstalled.length) console.log(`\n○ aief-change skill not installed for: ${notInstalled.join(", ")} — run aief skill install <assistant> for the ones you use (others get the procedure from aief prompt)`);
  // aief-review came later (Change 0186): a project that has the first one may lack it.
  const noReview = skillAssistantIds().filter((id) => !notInstalled.includes(id) && inspectSkill(process.cwd(), id, REVIEW_SKILL).state === "missing");
  if (noReview.length) console.log(`\n○ aief-review skill not installed for: ${noReview.join(", ")} — run aief skill install <assistant> to add it`);
  if (results.some((r) => r.status === "updated")) console.log("\nReview the changes with git diff before committing.");
  printNext("git diff", "aief doctor");
}
