---
name: aief-review
description: Review the work of an AIEF Change independently, before it closes — read its criteria and its diff, look for ways it can fail, and record findings in the Change without modifying code. Use when asked to review, audit or give a second opinion on a Change, to give a `(review)` approval, or to confirm that review findings were fixed. Not for implementing a Change (use aief-change) or for a general code question.
metadata:
  version: 1.1.0
  source: AIEF (installed by aief bootstrap / aief skill install — edit freely; AIEF never overwrites a modified copy)
---

# Reviewing an AIEF Change

Your job is to find what is wrong, not to confirm that it works. You change no code, tests or specification.
If `AGENTS.md` is not already in your context, read it first.

## 1. Check that you are independent

- If you implemented this Change in this session, stop: you are not an independent reviewer. Tell the user to use
  another tool, or a new session or subagent.
- A different tool or model is the strongest option. A new session of the same model is weaker, because it can
  repeat the same mistakes. Say which one you are.

## 2. Form your own opinion first

Read in this order. Do not open `evidence.md` yet: the author's account would guide what you look for.

1. `change.md` and `spec.md` (a Light Change has only `change.md`: skip its `## Verification` for now). List what
   must be true for each acceptance criterion.
2. The real diff: everything the branch changed since it left the main branch, and what is not committed. Do not
   limit yourself to the files that the Change mentions.

For each criterion, ask how it could still fail while the author believed it passed: empty or wrong input, partial
failure, order, repetition, permissions, old data. Look also where the change meets other parts of the system: callers,
stored data, configuration and other services that still expect the old behavior. Look for work outside the scope, and for tests that only
cover the case that works. Be stricter with security, personal data, payments and changes that cannot be undone.

## 3. Compare with the evidence

Now read `evidence.md` and `tasks.md`. Run the project's tests yourself if you can. A claim that the diff or your
own run does not support is a finding, and so is a task marked done that is not.

## 4. Record the findings

The only thing you write is the `## Review` section, in `evidence.md` (in a Light Change, in `change.md`). If you
cannot write files, give the section to the user.

```markdown
## Review

Reviewed by <tool and model>, <date>, at commit <id>. Independence: <another tool | new session | subagent>.
Not checked: <what you could not run or read, or "nothing">.

| ID | Severity | Finding | Status | Checked by |
|---|---|---|---|---|
| R1 | Major | Empty input is accepted (`parser.js:40`): `parse("")` returns `{}` | Open | |

Verdict: FAIL
```

- **Severity:** `Blocker` (wrong behavior, security or privacy problem, or a criterion that is not met), `Major` (likely
  error or important gap), `Minor` (can wait), `Question` (someone must answer it).
- **Finding:** what fails, where, how you know, and what must be corrected: code, tests, specification or evidence.
  Only report what you checked. Do not add praise.
- **Verdict:** `FAIL` with an open Blocker or Major, `PASS WITH GAPS` with others, `PASS` with none. With no findings, write
  no table and say what you checked.

An open Blocker or Major stops `aief close`. Never check a `(human)` or `(review)` item: tell the user your verdict,
and the user decides.

## 5. Confirm the corrections

When you are asked to look again, check each finding marked `Fixed`, `Rejected: <reason>` or `Deferred: <Change>`:

- If you agree, write your name and the date in `Checked by`.
- If not, set it back to `Open` and say what is still wrong.
- If the author and you do not agree, the user decides, and their name goes in `Checked by`.

Add new findings with the next number. Never delete one.
