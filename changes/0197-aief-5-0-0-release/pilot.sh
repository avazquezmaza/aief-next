#!/usr/bin/env bash
# Tries AIEF 5.0 on a COPY of a project. The original is only read.
#   bash pilot.sh <project> <new folder for the copy>
# The copy has no git remotes, no node_modules and no .env files. Nothing is sent anywhere.
set -euo pipefail
[ $# = 2 ] || { echo "Usage: bash pilot.sh <project> <new folder for the copy>"; exit 1; }
aief5=$(cd "$(dirname "$0")/../.." && pwd)/cli/bin/aief.js
from=$(cd "$1" && pwd -P)
to=$(realpath -m "$2")
[ -d "$from/changes" ] || { echo "$from has no changes/ folder: choose a project that uses AIEF."; exit 1; }
[ ! -e "$to" ] && [ ! -e "$to-aief" ] || { echo "$to (or $to-aief) already exists: choose a new folder."; exit 1; }
case "$to/" in "$from"/*) echo "The copy cannot be inside the project."; exit 1;; esac

mkdir -p "$to" "$to-aief"
skip=(--exclude=node_modules --exclude='.env' --exclude='.env.*')
# In a git worktree, .git is a file that points at the original repository.
[ -f "$from/.git" ] && skip+=(--exclude=./.git)
tar -C "$from" "${skip[@]}" -cf - . | tar -C "$to" -xf -

# A link that leads out of the copy could change the original.
links=0
while IFS= read -r -d '' link; do
  case "$(realpath -m "$link")/" in "$to"/*) ;; *) rm "$link"; links=$((links + 1));; esac
done < <(find "$to" -path "$to/.git" -prune -o -type l -print0)

cd "$to"
if [ -d .git ]; then
  git config --unset-all core.worktree || true
  for remote in $(git remote); do git remote remove "$remote"; done
else
  git init -q .
fi

printf '#!/bin/sh\nexec node "%s" "$@"\n' "$aief5" > "$to-aief/aief"
chmod +x "$to-aief/aief"

result() { grep '^Result:' "$1" || echo "Result: none"; }
if command -v aief > /dev/null; then aief verify > "$to-aief/1-verify-before.txt" 2>&1 || true; fi
"$to-aief/aief" verify > "$to-aief/2-verify-5.0.txt" 2>&1 || true
"$to-aief/aief" update > "$to-aief/3-update.txt" 2>&1 || true
"$to-aief/aief" doctor > "$to-aief/4-doctor.txt" 2>&1 || true
"$to-aief/aief" verify > "$to-aief/5-verify-updated.txt" 2>&1 || true

echo "Copy:     $to"
echo "Reports:  $to-aief"
[ "$links" = 0 ] || echo "Links that led out of the copy, removed from it: $links"
[ -f "$to-aief/1-verify-before.txt" ] && echo "Before:   $(aief --version), $(result "$to-aief/1-verify-before.txt")"
echo "With 5.0: $("$to-aief/aief" --version), $(result "$to-aief/2-verify-5.0.txt")"
echo "Updated:  $(result "$to-aief/5-verify-updated.txt")"
echo
echo "To work in the copy with 5.0, in this terminal:"
echo "  cd \"$to\" && export PATH=\"$to-aief:\$PATH\""
echo "  aief --version"
