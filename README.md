# AIEF — Assistant-Agnostic AI Engineering Framework

[![CI](https://github.com/avazquezmaza/aief-next/actions/workflows/ci.yml/badge.svg)](https://github.com/avazquezmaza/aief-next/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**AIEF is the contract between a person and their AI assistant: what is in scope, when to stop, what was
proven, and what a human decided.** It works the same with Claude Code, Gemini CLI, Codex, Cursor, Kiro and others.

## Why

Requirements live in chat histories, decisions are lost when a session ends, and "done" has no proof. Assistants are
good at implementing, and remember nothing between sessions.

AIEF keeps that record in your repository, as Markdown files that any assistant can read. It is a command, `aief`, and a few
visible conventions: `AGENTS.md`, `changes/` and `knowledge/`. It does not write code, run your tests or use the network. There is no
server, database or hidden state.

## How it works

Every piece of work is a **Change**: a folder with its scope, requirements, tasks and evidence.

![AIEF product workflow: a requirement becomes an AIEF Change, AIEF composes a context-complete prompt, an AI assistant implements it, evidence and verification follow, the Change is closed, and status --next recommends the following Change without executing it](docs/images/product-workflow.svg)

You document as much as the work needs:

| | Use it for | You write |
|---|---|---|
| **Light** | Small, clear, reversible work | One file |
| **Normal** | Usual features and changes | Four files |
| **Full** | Architecture, high risk, hard to undo | Four files and a design, with approvals |

Three things only a person can do: check a `(human)` item, accept a failed check, and decide to close. `aief close` refuses while
something is missing.

## Quick start

Requires Node.js 22 or later.

```bash
git clone https://github.com/avazquezmaza/aief-next.git
cd aief-next && npm install && npm link   # installs the global `aief` command
```

In your project:

```bash
aief doctor                  # inspects, and writes nothing
aief bootstrap               # adds AGENTS.md, changes/ and knowledge/; never changes your code
aief new-change add-login    # creates a Change
aief prompt claude           # prints a prompt for your assistant
aief verify                  # checks the structure
aief close --yes             # closes the Change when nothing is missing
```

Next: [Getting Started](docs/getting-started.md), about 15 minutes. It also covers
[an existing project](docs/getting-started.md#adopting-an-existing-project) and
[a project with no code yet](docs/getting-started.md#starting-from-a-prd-no-code-yet).

## Assistants

| Assistant | Rules (`AGENTS.md`) | Procedure | Approval guard |
|---|---|---|---|
| Claude Code | Yes | Skill | Yes |
| Gemini CLI | Yes, imported by `GEMINI.md` | Skill, in a trusted folder | Yes, in a trusted folder |
| Codex | Yes | Skill | No |
| Kiro | Yes | Skill | No |
| Cursor | Yes | In the prompt | No |
| Others | In the prompt | In the prompt | No |

Codex and Cursor are configured from their documentation and are not tested by AIEF. Details:
[Assistants](docs/cli.md#assistants) and [Working with an assistant](docs/assistant-workflow.md).

## Documentation

| I want to... | Go to |
|---|---|
| Finish a first Change | [Getting Started](docs/getting-started.md) |
| Learn the vocabulary | [Concepts](docs/concepts.md), or the one-page [Cheat Sheet](docs/cheat-sheet.md) |
| Follow a Change from idea to closed | [Workflow](docs/workflow.md) and [Examples](docs/examples.md) |
| Pass work between assistants, or ask for a review | [Working with an assistant](docs/assistant-workflow.md) |
| Look up a command | [CLI Reference](docs/cli.md) |
| Look up a file that AIEF reads | [Configuration](docs/configuration.md) |
| Know what AIEF protects, and what it does not | [Security Model](docs/security-model.md) |
| Understand or extend AIEF | [Architecture](docs/architecture.md), [Maintainer Guide](docs/maintainer.md), [decisions](knowledge/decisions.md) |
| See past versions and studies | [releases/](releases/), [docs/history/](docs/history/README.md) |

## Contributing

This repository uses AIEF on itself: each unit of work is a Change in [changes/](changes/). Open an issue before a major change
([CONTRIBUTING.md](CONTRIBUTING.md)) and read the [Maintainer Guide](docs/maintainer.md).

## License

MIT. See [LICENSE](LICENSE).
