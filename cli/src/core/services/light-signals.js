// Signs that a Light Change may be too small for its work (Change 0185): the
// branch touches dependencies, migrations or CI, or many files. AIEF cannot
// tell whether work is simple, and one branch can hold several Changes, so
// every caller shows these as notices, never as a block. Read-only git; never
// fetches. Outside a git repository there is nothing to say.
import fs from "node:fs";
import path from "node:path";
import { run } from "../../process-utils.js";
import { PROTECTED_BRANCHES } from "./git-branch.js";

const MANY_FILES = 10;
const AREAS = [
  ["dependencies", /(?:^|\/)(?:package\.json|package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|requirements[^/]*\.txt|pyproject\.toml|poetry\.lock|uv\.lock|Pipfile(?:\.lock)?|pom\.xml|build\.gradle(?:\.kts)?|go\.(?:mod|sum)|Cargo\.(?:toml|lock)|Gemfile(?:\.lock)?|composer\.(?:json|lock)|[^/]+\.csproj)$/],
  ["database migrations", /(?:^|\/)migrations?\/|\.sql$/i],
  ["CI configuration", /^\.github\/workflows\/|^\.circleci\/|(?:^|\/)(?:\.gitlab-ci\.yml|Jenkinsfile|azure-pipelines\.yml|bitbucket-pipelines\.yml|\.travis\.yml)$/]
];

// The commit where this branch left main/dev/master: the closest one when
// several exist. HEAD itself on those branches, so only uncommitted work counts.
function branchPoint(cwd) {
  let best = null;
  for (const name of [...PROTECTED_BRANCHES, "master"]) {
    for (const ref of [`refs/heads/${name}`, `refs/remotes/origin/${name}`]) {
      const base = run("git", ["merge-base", "HEAD", ref], { cwd });
      if (base.status !== 0) continue;
      const commit = base.stdout.trim();
      const distance = Number(run("git", ["rev-list", "--count", `${commit}..HEAD`], { cwd }).stdout);
      if (!best || distance < best.distance) best = { commit, distance };
    }
  }
  return best?.commit || "HEAD";
}

// Files changed since the branch point, committed or not, without the Change's own.
function changedFiles(changeDir) {
  const toplevel = run("git", ["rev-parse", "--show-toplevel"], { cwd: changeDir });
  if (toplevel.status !== 0) return [];
  const cwd = toplevel.stdout.trim();
  const own = `${path.relative(fs.realpathSync(cwd), fs.realpathSync(changeDir)).split(path.sep).join("/")}/`;
  const changed = run("git", ["diff", "--name-only", "-z", branchPoint(cwd)], { cwd }).stdout;
  const untracked = run("git", ["ls-files", "--others", "--exclude-standard", "-z"], { cwd }).stdout;
  return [...new Set(`${changed}\0${untracked}`.split("\0"))].filter((file) => file && !file.startsWith(own));
}

// lightSignals(change) -> string[], empty unless the Change is Light and open.
export function lightSignals(change) {
  if (!change.light || change.closed) return [];
  const files = changedFiles(change.dir);
  const signals = AREAS.flatMap(([area, pattern]) => {
    const found = files.filter((file) => pattern.test(file));
    return found.length ? [`this branch changes ${area}: ${found.slice(0, 3).join(", ")}${found.length > 3 ? ` and ${found.length - 3} more` : ""}`] : [];
  });
  if (files.length > MANY_FILES) signals.push(`this branch changes ${files.length} files`);
  return signals.map((signal) => `${signal} — if that is part of this Change, run aief grow`);
}
