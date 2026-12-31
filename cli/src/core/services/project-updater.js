// `aief update` (Change 0160): refreshes every file AIEF ships into a
// project — AGENTS.md, any installed AIEF skill and the approval guard — when, and only
// when, it is an unmodified older AIEF version. Never creates a file that
// is missing (bootstrap, `aief skill install` and `aief guardrails install` do that) and never touches
// an edited one.
import fs from "node:fs";
import path from "node:path";
import { inspectAgents, agentsTemplate } from "../domain/agents-file.js";
import { distinctSkillAssistantIds, inspectSkill, skillTemplate, SKILL_NAMES } from "../domain/assistant-skill.js";
import { ASSISTANTS } from "../domain/assistants.js";
import { GUARDRAIL_ASSISTANTS, inspectHook, hookTemplate } from "../domain/guardrails.js";

const STATUS = { current: "up-to-date", "shipped-older": "updated", modified: "modified", missing: "missing" };

function refresh(projectDir, inspection, template) {
  if (inspection.state === "shipped-older") fs.writeFileSync(path.join(projectDir, inspection.path), template, "utf8");
  return { path: inspection.path, status: STATUS[inspection.state] };
}

// updateProject(projectDir) -> [{ path, status }]; skills and guards that are not
// installed are left out.
export function updateProject(projectDir) {
  const results = [refresh(projectDir, inspectAgents(projectDir), agentsTemplate())];
  for (const id of distinctSkillAssistantIds()) {
    for (const name of SKILL_NAMES) {
      const inspection = inspectSkill(projectDir, id, name);
      if (inspection.state !== "missing") results.push(refresh(projectDir, inspection, skillTemplate(name)));
    }
  }
  for (const id of GUARDRAIL_ASSISTANTS) {
    const { hook } = ASSISTANTS[id].guardrail;
    const state = inspectHook(projectDir, hook);
    if (state !== "missing") results.push(refresh(projectDir, { path: hook, state }, hookTemplate()));
  }
  return results;
}

export function describeUpdate(result) {
  return {
    updated: `✓ Updated ${result.path} (it was an unmodified older AIEF version)`,
    "up-to-date": `✓ ${result.path} is up to date`,
    modified: `! ${result.path} was edited — left as is`,
    missing: `○ ${result.path} is missing — run aief bootstrap to create it`
  }[result.status];
}
