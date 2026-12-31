# Examples

## Todo App — a minimal executable example

[`examples/todo-app/`](../examples/todo-app/README.md) is a small real project with its own test
suite and its own `changes/0001-create-task/`, showing a complete cycle:
`Idea -> Spec -> Tasks -> Code -> Tests -> Evidence`. Run it yourself:

```bash
cd examples/todo-app
npm test
```

Read `changes/0001-create-task/change.md`, `spec.md`, `tasks.md`, and `evidence.md` in order to see
what a well-formed, closed Change looks like end to end.

## Adopting AIEF into an existing repository

Starting from a realistic existing project — nothing AIEF-related yet:

```text
my-service/
  src/
  test/
  package.json
  .github/workflows/
```

```bash
cd my-service
aief doctor      # inspects only — zero writes
aief bootstrap   # adds AIEF's visible structure
```

After `bootstrap`, `src/`, `test/`, `package.json`, and `.github/workflows/` are byte-for-byte
unchanged — `bootstrap` only adds new, visible top-level entries:

```text
my-service/
  src/                              # unchanged
  test/                             # unchanged
  package.json                      # unchanged
  .github/workflows/                # unchanged
  AGENTS.md                         # created (was missing)
  changes/
    0001-adopt-aief/
      change.md
      spec.md
      tasks.md
      evidence.md                   # generated automatically, not a placeholder
  knowledge/
    README.md
    skills.md
    standards/
      base-standards.md
      documentation-standards.md
      security-standards.md
      testing-standards.md
  .claude/, .kiro/, .agents/        # the AIEF skills, for the assistant that you use
```

```bash
aief verify      # confirms the structure — Result: PASS
aief analyze     # seeds an Analysis Change from what doctor detected
```

```text
changes/
  0001-adopt-aief/         # unchanged
  0002-analyze-current-architecture/
    change.md               # seeded with Detected Context: signals, Skills, Standards
    spec.md
    tasks.md
    evidence.md
```

Two Changes are now open — the Adoption Change and the Analysis Change — matching
[Getting Started — Adopting an existing project](getting-started.md#adopting-an-existing-project).
Neither one touched `src/`, `test/`, `package.json`, or `.github/workflows/`.

## A full worked walkthrough

Starting from an idea:

```bash
aief new-change add-rate-limiting
```
```text
Created Change: changes/0007-add-rate-limiting/
```

Edit `change.md` (objective and scope) and `spec.md` (requirements, acceptance
criteria), then:

```bash
aief prompt claude --change 0007-add-rate-limiting
```

This prints a ready-to-paste prompt that names the files of the Change, the standards that apply and
what it left out. Paste it into Claude; the assistant
implements only what `change.md`/`spec.md` scope, checks the tasks and criteria that are met, and completes `evidence.md`.

```bash
aief verify --change 0007-add-rate-limiting
```
```text
Result: PASS
```

```bash
aief close --yes --change 0007-add-rate-limiting
```
```text
✓ Closed changes/0007-add-rate-limiting.
```

## A worked example with a dependency

```bash
aief new-change add-rate-limit-dashboard --depends-on 0007
```
```text
Created Change: changes/0008-add-rate-limit-dashboard
```

`change.md` now carries:

```markdown
## Depends on

- 0007-add-rate-limiting
```

`aief status --graph` shows the edge `0008-add-rate-limit-dashboard -> 0007-add-rate-limiting`, and
`aief status --next` recommends `0007` first. Closing `0008` while `0007` is open prints
`! depends on 0007-add-rate-limiting, which is still open` and closes anyway.

## A worked example starting from a ticket

```bash
aief enrich manual TICKET-42
```
```text
Created Change: changes/0009-manual-ticket-42/
Source: manual:TICKET-42 (read-only; nothing was written back to manual).

This Change requires human review before any implementation.
```

Fill in `spec.md`'s Normalized Requirement and answer its Open Questions, check off the `(human)`
review tasks in `tasks.md` yourself, then continue with `aief propose --change 0009-manual-ticket-42` or
straight to `aief prompt`.
