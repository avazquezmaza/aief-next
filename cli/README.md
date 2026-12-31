# AIEF CLI

The code of the `aief` command. Node.js 22 or later, no runtime dependencies.

- **Install and first steps:** [Getting Started](../docs/getting-started.md)
- **Every command and option:** [CLI Reference](../docs/cli.md), or `aief help <command>`
- **How the code is organized:** [Architecture](../docs/architecture.md)
- **Contribute:** [Maintainer Guide](../docs/maintainer.md)

Run it without installing: `node cli/bin/aief.js <command>`. Run the tests: `npm test`.

| Folder | Contents |
|---|---|
| `bin/`, `src/commands/` | The command and one file for each subcommand |
| `src/core/` | Domain rules and services |
| `src/detect.js`, `src/skills-catalog.json` | Technology detection and the Skill Catalog, as data |
| `templates/` | What AIEF writes into a project: `AGENTS.md`, skills, standards and guardrails |
| `tests/` | The test suite |
