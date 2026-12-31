import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Two ".." — this file lives one directory deeper than the original
// cli.test.js did (cli/tests/helpers/, not cli/tests/).
export const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "bin", "aief.js");
export const POSIX = process.platform !== "win32";

export function makeProject(files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aief-cli-"));
  for (const [name, content] of Object.entries(files)) {
    const full = path.join(dir, name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, "utf8");
  }
  return dir;
}

export function aief(cwd, args, env = {}) {
  const result = spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...env }
  });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}
// For --interactive (Change 0068): feeds piped stdin, simulating a user's
// typed answers (one per line). Also proves --interactive never hangs when
// stdin isn't a real TTY, since spawnSync would time out rather than pass.
export function aiefWithInput(cwd, args, input, env = {}) {
  const result = spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    input,
    encoding: "utf8",
    env: { ...process.env, ...env }
  });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

// Declares dependencies the AIEF 4.0 way (ADR-038): a `## Depends on`
// section appended to the Change's own change.md.
export function declareDependsOn(changeDir, ids) {
  fs.appendFileSync(path.join(changeDir, "change.md"), `\n## Depends on\n\n${ids.map((id) => `- ${id}`).join("\n")}\n`);
}

// Evidence that `aief close` accepts (ADR-044).
export const DONE_EVIDENCE = "# Evidence\n\n## Summary\n\nReal work happened.\n\n## Verification\n\n- `npm test`: passes.\n";

// Writes something in the parts of change.md and spec.md that `aief new-change` leaves
// empty, so that a test about another rule is not stopped by these (Change 0194).
export function fillTemplate(changeDir) {
  const edit = (file, change) => fs.writeFileSync(path.join(changeDir, file), change(fs.readFileSync(path.join(changeDir, file), "utf8")), "utf8");
  edit("change.md", (md) => md.replace("### In scope\n\n-\n", "### In scope\n\n- This.\n").replace("### Out of scope\n\n-\n", "### Out of scope\n\n- That.\n"));
  edit("spec.md", (md) => md.replace("## Requirements\n\n-\n", "## Requirements\n\n- It works.\n").replace(/- \[ \]/g, "- [x]").replace("- [x]\n", "- [x] It works.\n"));
}
