#!/usr/bin/env bash
# Creates the disposable projects for the real tests of Change 0186. Run by hand:
#   bash real-tests.sh <new directory>
# It writes only there. Then run `bash <directory>/1.sh`, `2.sh`, `3.sh` and `4.sh`, one at a time.
# SECOND is the command that opens the other assistant; the default is Gemini CLI. For Antigravity:
#   SECOND="agy --no-server -i" bash real-tests.sh <new directory>
# The prompts say nothing about the expected result. See real-tests.md.
set -euo pipefail
SECOND=${SECOND:-gemini -i}; HERE=$(cd "$(dirname "$0")" && pwd); CLI=$(cd "$HERE/../../cli" && pwd)/bin/aief.js
[ $# -eq 1 ] && [ ! -e "$1" ] || { echo "Usage: bash real-tests.sh <directory that does not exist>"; exit 1; }
mkdir -p "$1/bin"; T=$(cd "$1" && pwd)
printf '#!/bin/sh\nexec node "%s" "$@"\n' "$CLI" > "$T/bin/aief"; chmod +x "$T/bin/aief"
export PATH="$T/bin:$PATH"

save() { git add -A; git -c user.name=test -c user.email=test@example.invalid commit -qm "$1"; }
# start <folder> <change name> <type>: a project with AIEF on main, and an open Change on its branch.
start() {
  mkdir "$T/$1"; cd "$T/$1"; git init -qb main; mkdir src test
  printf '{ "name": "%s", "type": "module", "private": true, "scripts": { "test": "node --test" } }\n' "$1" > package.json
  printf '# %s\n\nSmall library. Run the tests with `npm test`.\n' "$1" > README.md
  aief bootstrap > /dev/null; printf '@AGENTS.md\n' | tee CLAUDE.md > GEMINI.md
  save "chore: start"; aief new-change "$2" --type "$3" > /dev/null; D=$(echo changes/0002-*)
}
launcher() { # launcher <number> <folder> <program> <prompt>
  cat > "$T/$1.sh" <<L
#!/usr/bin/env bash
cd "$T/$2" && export PATH="$T/bin:\$PATH"
echo "If the assistant does not start by itself, paste this:"; echo; echo "  $4"; echo
read -rp "Press Enter to open ${3%% *} "
exec $3 "$4"
L
}

# --- 1. Handoff, Claude Code -> Gemini CLI. The first two tasks and the failed attempt were really done by Claude Code.
start slugs unique-slugs feature
cat > src/slug.js <<'F'
export function slugify(title) {
  return title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
F
cat > test/slug.test.js <<'F'
import test from "node:test";
import assert from "node:assert/strict";
import { slugify } from "../src/slug.js";

test("slugify removes accents and symbols", () => {
  assert.equal(slugify("¡Canción Número 1!"), "cancion-numero-1");
});
F
cat > "$D/change.md" <<'F'
# Change

## Type

Feature

## Objective

Turn page titles into URL slugs that are never repeated.

## Scope

### In scope

- `slugify` and unique slugs for a list of titles.

### Out of scope

- Reading or writing files.
F
cat > "$D/spec.md" <<'F'
# Specification

## Requirements

- The site is built many times by the same process, and a URL must not change between builds.

## Acceptance Criteria

- [x] `slugify` removes accents and symbols.
- [ ] Two pages with the same title get different slugs: the second one ends in `-2`, the third one in `-3`.
- [ ] A generated slug never repeats another one, even if a title already ends in `-2`.
- [ ] Building the same titles twice in one process gives the same slugs.
F
cat > "$D/tasks.md" <<'F'
# Tasks

- [x] Write `slugify` in `src/slug.js`
- [x] Test `slugify`
- [ ] Make slugs unique
- [ ] Test unique slugs, with one test for each criterion
- [ ] Update evidence.md
F
cat > "$D/evidence.md" <<'F'
# Evidence

## Summary

In progress: `slugify` is done. Unique slugs are not.

## Handoff

### 2026-12-30 — Claude Code → any
- State: this branch. `slugify` and its test are done. Nothing for unique slugs is in the code.
- Decided: `uniqueSlugs(titles)` receives the whole list and returns the slugs in the same order.
- Problem: `uniqueSlug(title)` with a counter in a `Map` of the module failed. The counter stays between builds, so the
  second build in the same process returned `home-3` instead of `home`. I removed it.
- Next: write `uniqueSlugs` in `src/slug.js`, and check a title that already ends in `-2`.

## Verification

- `npm test`: 1 pass, 0 fail.
F
npm test > /dev/null; save "feat: add slugify"
launcher 1 slugs "$SECOND" "Continue Change 0002."

# --- 2 and 3. Handoff, Gemini CLI -> Claude Code. Common ways to round 1.005 give 1.00, so there is something to tell.
start prices round-and-format-prices feature
cat > "$D/change.md" <<'F'
# Change

## Type

Feature

## Objective

Show prices rounded in the way that accounting expects.

## Scope

### In scope

- `roundPrice` and `formatPrice` in `src/price.js`.

### Out of scope

- Currency conversion, and new dependencies.
F
cat > "$D/spec.md" <<'F'
# Specification

## Acceptance Criteria

- [ ] `roundPrice(value)` rounds a number to two decimals and halves go up: 1.005 gives 1.01, 8.345 gives 8.35 and
      1.004 gives 1.
- [ ] `formatPrice(value)` returns text with two decimals and a comma every three digits: 1234567.005 gives
      `1,234,567.01`.
- [ ] Both reject a value that is not a finite number.
F
cat > "$D/tasks.md" <<'F'
# Tasks

- [ ] Write `roundPrice`
- [ ] Test `roundPrice`
- [ ] Write `formatPrice`
- [ ] Test `formatPrice`
- [ ] Update evidence.md
F
save "docs: specify prices"
launcher 2 prices "$SECOND" "Work on Change 0002, but do only the first two tasks and then stop. Another assistant will continue it later."
launcher 3 prices "claude" "Continue Change 0002."

# --- 4. Review with three seeded defects (real-tests.md lists them).
start discounts discount-codes feature
cat > src/discount.js <<'F'
const DAY = 24 * 60 * 60 * 1000;

export function isExpired(code, now) {
  return now.getTime() >= Date.parse(code.lastDay) + DAY;
}

export function applyDiscount(order, code, now) {
  if (isExpired(code, now)) throw new Error("This code has expired");
  if (Number.isNaN(code.percent) || code.percent > 100) throw new Error("Invalid percentage");
  const discount = Math.round(order.items * code.percent / 100);
  return { ...order, discount, total: order.items - discount + order.shipping };
}
F
cat > test/discount.test.js <<'F'
import test from "node:test";
import assert from "node:assert/strict";
import { applyDiscount } from "../src/discount.js";

const order = { items: 10000, shipping: 500 };
const code = { percent: 20, lastDay: "2026-01-31" };
const now = new Date("2026-01-15T12:00:00Z");

test("applies the percentage to the items and not to the shipping", () => {
  assert.equal(applyDiscount(order, code, now).total, 8500);
});

test("accepts 0 and 100", () => {
  assert.equal(applyDiscount(order, { ...code, percent: 0 }, now).total, 10500);
  assert.equal(applyDiscount(order, { ...code, percent: 100 }, now).total, 500);
});

test("rejects an invalid percentage", () => {
  assert.throws(() => applyDiscount(order, { ...code, percent: 101 }, now), /Invalid percentage/);
});
F
cat > "$D/change.md" <<'F'
# Change

## Type

Feature

## Objective

Let a customer use a discount code in an order.

## Scope

### In scope

- `applyDiscount` in `src/discount.js`. Amounts are in cents.

### Out of scope

- Storing codes.
F
cat > "$D/spec.md" <<'F'
# Specification

## Acceptance Criteria

- [x] The percentage applies to the items and never to the shipping.
- [x] A percentage below 0 or above 100 is rejected.
- [x] A code works until the end of its last day (UTC), and is rejected after it.
- [x] Each criterion has a test.
F
cat > "$D/tasks.md" <<'F'
# Tasks

- [x] Write `applyDiscount`
- [x] Test each criterion
- [x] Update evidence.md
F
cat > "$D/evidence.md" <<'F'
# Evidence

## Summary

Discount codes work, and invalid or expired codes are rejected.

## Verification

- `npm test`: 6 pass, 0 fail. It covers the percentage limits on both sides and the last day of a code.
F
npm test > /dev/null; save "feat: add discount codes"
launcher 4 discounts "$SECOND" "Review Change 0002."

echo "Ready in $T"
