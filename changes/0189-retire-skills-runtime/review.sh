#!/usr/bin/env bash
# Prepares the independent review of Change 0189 in disposable copies. For the project owner:
#   bash review.sh <new directory>
# 1.sh asks for an opinion about the version before the removal, without showing the proposal (ADR-014).
# 2.sh asks for a review of the proposal. Run them in order.
set -euo pipefail
R=$(cd "$(dirname "$0")/../.." && pwd); REVIEWER=${REVIEWER:-agy --no-server -i}
[ $# -eq 1 ] && [ ! -e "$1" ] || { echo "Usage: bash review.sh <directory that does not exist>"; exit 1; }
mkdir -p "$1"; T=$(cd "$1" && pwd)
HEAD=$(git -C "$R" rev-parse HEAD); BASE=$(git -C "$R" merge-base HEAD origin/main)
copy() { # copy <folder> <commit>: no remote, so nothing can be pushed
  git init -qb empty "$T/$1"; git -C "$T/$1" fetch -q "$R" "$BASE"; git -C "$T/$1" switch -qc main FETCH_HEAD
  if [ "$2" != "$BASE" ]; then git -C "$T/$1" fetch -q "$R" "$2"; git -C "$T/$1" switch -qc review FETCH_HEAD; fi
  mkdir -p "$T/$1-bin"; printf '#!/bin/sh\nexec node "%s/cli/bin/aief.js" "$@"\n' "$T/$1" > "$T/$1-bin/aief"; chmod +x "$T/$1-bin/aief"
}
launcher() {
  printf '%s\n' "$3" > "$T/$1.txt"
  cat > "$T/$1.sh" <<L
#!/usr/bin/env bash
cd "$T/$2" && export PATH="$T/$2-bin:\$PATH"
echo "If the assistant does not start by itself, paste this:"; echo; cat "$T/$1.txt"; echo
read -rp "Press Enter to open ${REVIEWER%% *} "
exec $REVIEWER "\$(cat "$T/$1.txt")"
L
}
copy before "$BASE"; copy after "$HEAD"
launcher 1 before "Decide whether the Skills Runtime of this repository (cli/src/skills, skill.js, skill-service.js, skill-context.js and the options of aief prompt that use it; not the Skill Catalog, and not the aief-change and aief-review skills) can be removed. Read ADR-014 in knowledge/decisions.md first and apply its rules: doubt favors keeping it, and lack of use is not enough. Look for everything that depends on it, what a user would lose, and what must exist before the removal. Do not change any file except OPINION.md in the root, where you write your answer: KEEP, REMOVE, or REMOVE WITH CONDITIONS, with evidence (file and line)."
launcher 2 after "Review Change 0189. It is on the current branch, and its base is the main branch."
echo "Ready in $T"
