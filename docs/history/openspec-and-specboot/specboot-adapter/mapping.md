# AIEF to SpecBoot Mapping

| AIEF | SpecBoot-style equivalent | Notes |
|---|---|---|
| `AGENTS.md` | Universal agent rules | Source of truth. |
| `CLAUDE.md` | Claude-specific instructions | Only differences from `AGENTS.md`. |
| `GEMINI.md` | Gemini-specific instructions | Only differences from `AGENTS.md`. |
| `CODEX.md` | Codex-specific instructions | Only differences from `AGENTS.md`. |
| `CURSOR.md` | Cursor-specific instructions | Only differences from `AGENTS.md`. |
| `changes/` | Work context | Active implementation boundary. |

## Recommended hierarchy

```text
AGENTS.md
  -> assistant-specific file
  -> active Change
```

Example prompt:

```text
Follow AGENTS.md.
Work only on changes/0001-create-task.
```
