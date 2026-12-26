// What AIEF knows about each assistant (Change 0175): the only place that lists
// them. Adding an assistant means adding one entry here, plus its policy rule
// in policy-loading.js. Data only: no I/O, no assistant is ever run.
//
//   name            how messages call it
//   instructionFile file `aief prompt <id>` adds to the reading list
//   detectedBy      file that says a project uses it, or directory when it ends in "/"
//   skill           where it looks for the aief-change skill, or null
//   guardrail       hook settings AIEF can register (ADR-042), or null
//   starterFile     file bootstrap creates, only when this assistant was chosen
//                   and the file is missing, so that AGENTS.md is loaded
//
// Codex never reads CODEX.md: that file is an AIEF convention that only
// `aief prompt codex` uses, so it says nothing about who works on a project.
// Kiro has no root instruction file; its own artifact is the skill (Change 0112).
// Gemini CLI shares Codex's skill path (Change 0163).
export const ASSISTANTS = Object.freeze({
  claude: {
    name: "Claude Code",
    instructionFile: "CLAUDE.md",
    detectedBy: "CLAUDE.md",
    skill: ".claude/skills/aief-change/SKILL.md",
    guardrail: { settings: ".claude/settings.json", localSettings: ".claude/settings.local.json", hook: ".claude/hooks/aief-approval-guard.mjs", event: "PreToolUse", matcher: "Edit|Write|MultiEdit" },
    starterFile: null
  },
  gemini: {
    name: "Gemini CLI",
    instructionFile: "GEMINI.md",
    detectedBy: "GEMINI.md",
    skill: ".agents/skills/aief-change/SKILL.md",
    guardrail: { settings: ".gemini/settings.json", localSettings: null, hook: ".gemini/hooks/aief-approval-guard.mjs", event: "BeforeTool", matcher: "write_file|replace" },
    starterFile: { path: "GEMINI.md", content: "@AGENTS.md\n" }
  },
  codex: {
    name: "Codex",
    instructionFile: "CODEX.md",
    detectedBy: ".codex/",
    skill: ".agents/skills/aief-change/SKILL.md",
    guardrail: null,
    starterFile: null
  },
  cursor: {
    name: "Cursor",
    instructionFile: "CURSOR.md",
    detectedBy: "CURSOR.md",
    skill: null,
    guardrail: null,
    starterFile: null
  },
  kiro: {
    name: "Kiro",
    instructionFile: ".kiro/skills/aief-change/SKILL.md",
    detectedBy: ".kiro/skills/aief-change/SKILL.md",
    skill: ".kiro/skills/aief-change/SKILL.md",
    guardrail: null,
    starterFile: null
  }
});

// The order skills are installed and listed in. Codex goes before Gemini, so
// the file they share is reported as Codex's, as it always was.
export const SKILL_ORDER = Object.freeze(["claude", "kiro", "codex", "gemini"]);
