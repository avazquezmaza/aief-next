// Change 0195: the current documents describe the CLI that exists. Checks links,
// commands and options, and follows the first steps of Getting Started as written.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeProject, aief } from "./helpers/cli-runner.js";
import { KNOWN_FLAGS } from "../src/commands/shared.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const DOCS = ["README.md", "cli/README.md", "AGENTS.md", "changes/README.md", "docs/history/README.md",
  ...fs.readdirSync(path.join(ROOT, "docs")).filter((f) => f.endsWith(".md")).map((f) => `docs/${f}`)];
const withoutFences = (md) => md.replace(/^```[\s\S]*?^```/gm, "");
// GitHub's rule: lower case, punctuation removed, each space becomes a hyphen.
const anchors = (md) => withoutFences(md).split("\n").filter((l) => /^#{1,6} /.test(l))
  .map((l) => l.replace(/^#+ /, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-"));

test("every local link points to a file and a heading that exist", () => {
  const broken = [];
  for (const file of DOCS) {
    for (const [, target] of withoutFences(read(file)).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:/.test(target)) continue;
      const [to, anchor] = target.split("#");
      const full = to ? path.join(ROOT, path.dirname(file), to) : path.join(ROOT, file);
      if (!fs.existsSync(full)) broken.push(`${file}: ${target}`);
      else if (anchor && full.endsWith(".md") && !anchors(fs.readFileSync(full, "utf8")).includes(anchor)) broken.push(`${file}: ${target}`);
    }
  }
  assert.deepEqual(broken, []);
});

test("every `aief` command and option in the documents exists", () => {
  // Without options of their own in KNOWN_FLAGS.
  const commands = new Set([...Object.keys(KNOWN_FLAGS), "help", "explain", "release"]);
  // Named only to say that they were replaced or removed.
  const retired = { "use-profile": ["docs/cli.md"], "--skill": ["docs/cli.md"] };
  const wrong = [];
  const files = [...DOCS.filter((f) => !/^changes|history/.test(f)), ...fs.readdirSync(path.join(ROOT, "cli/templates/standards")).map((f) => `cli/templates/standards/${f}`)];
  for (const file of files) {
    const md = read(file);
    const fenced = [...md.matchAll(/^```(?:bash|text)?\n([\s\S]*?)^```/gm)].flatMap(([, body]) => body.split("\n").filter((l) => /^aief /.test(l)).map((l) => l.replace(/\s#.*/, "")));
    const inline = [...withoutFences(md).matchAll(/`(aief [^`]+)`/g)].map(([, c]) => c.replace(/\s+/g, " "));
    for (const line of [...fenced, ...inline]) {
      const command = line.split(/\s+/)[1].replace(/[^a-z-].*$/, "");
      if (!command) continue; // `aief <command>`, `aief --version`
      const allowed = (name) => retired[name]?.includes(file);
      if (command.startsWith("--")) continue;
      if (!commands.has(command)) { if (!allowed(command)) wrong.push(`${file}: ${line}`); continue; }
      for (const [option, name] of line.matchAll(/--([a-z][a-z-]*)/g)) if (!KNOWN_FLAGS[command]?.[name] && !allowed(option)) wrong.push(`${file}: ${line}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test("following Getting Started, a new user closes a Light Change", () => {
  const guide = read("docs/getting-started.md");
  const section = guide.slice(guide.indexOf("## Your first Change"));
  const commands = [...section.slice(0, section.indexOf("**For a usual feature")).matchAll(/^aief (.*?)(?:\s+#.*)?$/gm)].map(([, c]) => c.split(" "));
  assert.deepEqual(commands.map((c) => c[0]), ["new-change", "close", "close"]);
  const [create, check, close] = commands;
  const finished = section.match(/^```markdown\n([\s\S]*?)^```/m)[1];
  const dir = makeProject({ "README.md": "install\n" });
  aief(dir, ["bootstrap"]);
  assert.equal(aief(dir, create).status, 0);
  const id = fs.readdirSync(path.join(dir, "changes")).find((d) => d.endsWith("fix-readme-typo"));
  const file = path.join(dir, "changes", id, "change.md");
  // The finished example has every heading of the file that the command creates.
  const headings = (md) => md.split("\n").filter((l) => l.startsWith("#"));
  assert.deepEqual(headings(finished), headings(fs.readFileSync(file, "utf8")));
  assert.equal(aief(dir, close).status, 1, "not before it is filled in");
  fs.writeFileSync(file, finished);
  assert.match(aief(dir, check).out, /All readiness checks passed/);
  const closed = aief(dir, close);
  assert.equal(closed.status, 0, closed.out);
});
