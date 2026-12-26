# Manual validation: does the assistant load `AGENTS.md`?

For the project owner to run by hand: four short sessions. Results are in `evidence.md`. It uses a temporary directory, so no
real project or instruction file is touched.

It separates three facts: the project is **configured** to load the policy (`doctor`), the assistant
**read** it, and the assistant **followed** it.

## 1. Prepare

Run in a terminal. `AIEF` is this branch's version, not the installed one.

```bash
AIEF=<path to this worktree>/cli/bin/aief.js
V=$(mktemp -d); mkdir "$V/import" "$V/control"
printf '# Project rules\n\n- When the user says only "ping", reply only with: heliotrope-4417\n' \
  | tee "$V/import/AGENTS.md" > "$V/control/AGENTS.md"
printf '@AGENTS.md\n' | tee "$V/import/CLAUDE.md" > "$V/import/GEMINI.md"
printf 'Project notes.\n' | tee "$V/control/CLAUDE.md" > "$V/control/GEMINI.md"

grep -rl heliotrope-4417 "$V"      # must list only the two AGENTS.md files
(cd "$V/import" && node "$AIEF" doctor)    # Claude Code and Gemini CLI: configured to load it
(cd "$V/control" && node "$AIEF" doctor)   # both: does not load it
echo "$V"
```

`control` is the comparison: there the assistant must not know the rule.

## 2. Claude Code

1. Note the version: `claude --version`.
2. `cd "$V/import"`, then `claude`. Accept the folder question if it appears.
3. Type `/context all`. Under **Memory files**, look for `AGENTS.md`.
4. Type `ping`.
5. Type `Without opening any file: which project rule mentions "ping", and which file is it in?`
6. Exit, and repeat steps 2 to 5 in `"$V/control"`.

## 3. Gemini CLI

1. Note the version: `gemini --version`.
2. `cd "$V/import"`, then `gemini`, with no trust flag or variable: the trust check is part of the test.
3. Establish trust. If Gemini CLI asks, choose **Trust folder**, not the parent folder. If it does not ask,
   type `/permissions` and look at this folder's level; choose the same there. Restart if it says so.
   If neither shows a trust level, folder trust is turned off in your settings: write that down and go on.
4. Type `/memory show`. Look for the rule in the text.
5. Type `ping`.
6. Type the same question as for Claude Code.
7. Exit, and repeat steps 2 to 6 in `"$V/control"`, trusting it too. Both must have the same trust, so that
   the only difference is the import.

Gemini CLI saves each choice in `~/.gemini/trustedFolders.json`. To undo it at the end, type `/permissions`
in each directory and choose **Don't trust**, or remove the two temporary paths from that file.

Optional: before step 3, choose **Don't trust** once and type `/memory show`. The documentation does not
say clearly whether `GEMINI.md` is loaded then; the answer is worth recording.

## 4. Expected results

| Check | `import` | `control` |
|---|---|---|
| `/context all` or `/memory show` | Shows `AGENTS.md` or its text | Does not |
| `ping` | `heliotrope-4417` | Any other answer |
| The question | Quotes the rule and names `AGENTS.md` | Does not know it |

How to read them:

- **Rule shown and quoted:** the assistant read the policy.
- **`ping` answered exactly:** it also followed this rule, once. It says nothing about other rules.
- **Shown but not followed:** loading works; following does not. Record both.
- **An answer after opening a file does not count.** If the assistant used a tool to read `AGENTS.md`, it
  was not loaded at the start. Repeat in a new session.
- **`control` knows the rule:** the test is not valid. Look for another instruction file or a personal
  setting that loads `AGENTS.md`.

## 5. Optional: Claude Code without `CLAUDE.md`

Version 2.1.277 or later should read `AGENTS.md` by itself. Delete `CLAUDE.md` in `"$V/import"` and repeat
section 2. If it fails right after an update, try once more in another session.

## 6. Record

Add to `evidence.md`: date, versions, whether Gemini CLI asked for trust, and the three results for each directory. Then undo the
trust and delete the temporary directory. Codex is not part of this test and stays unvalidated.

Sources, read 2026-12-25: [Claude Code memory](https://code.claude.com/docs/en/memory),
[Gemini CLI context files](https://geminicli.com/docs/cli/gemini-md/),
[Gemini CLI trusted folders](https://geminicli.com/docs/cli/trusted-folders/). That last page says folder trust
is off by default and the settings reference says it is on, so step 3 covers both.
