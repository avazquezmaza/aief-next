# Evidence

## Summary

AIEF 4.4.0 is prepared: version, release notes and release index. The tag and the GitHub release wait for the owner.

## Activities Performed

- Checked that Changes 0171–0183 are closed and on `main`.
- Set 4.4.0 with `npm version` in both packages, without a tag.
- Wrote `releases/v4.4.0.md` and the 4.4.0 section of `changes/README.md`.
- Regenerated the diagrams. Every SVG is identical. `adoption-workflow.png` differs only by the local rasterizer, as in
  Change 0170, so the committed file is kept.

## Verification

- `npm test`: 1002 pass, 0 fail, 0 skipped. `npm run lint` clean. `npm audit`: 0 vulnerabilities.
- `node cli/bin/aief.js --version`: `aief 4.4.0`.
- Update from 4.3.0, with a project created by the 4.3.0 tag:
  - `aief doctor` reports three old skill copies, and `aief update` refreshes them.
  - `aief guardrails install --approval-hook` replaces the old guard.
  - `aief verify` passes, and `aief close` shows the new notices for a Change that is still the template.
- No current document names 4.3. `aief verify` and `git diff --check` clean.
- PR: https://github.com/avazquezmaza/aief-next/pull/135

## Findings

- `aief doctor` shows an approval guard from 4.3.0 as correct, and `aief update` does not refresh it. The release notes
  say to run `aief guardrails install --approval-hook` again. A correction belongs to the guard work of 5.0 (W8).

## Risks

- A user who skips the notes keeps the old guard, which does not refuse an approval added already checked.

## Recommendations

- After the merge: create the tag `v4.4.0` and the GitHub release at once, with the owner's confirmation.
- Use 4.4 in two or three real projects before 5.0, and note every notice that is wrong or unclear.

## Artifacts Produced

- `package.json`, `package-lock.json`, `cli/package.json`, `cli/package-lock.json`
- `releases/v4.4.0.md`, `changes/README.md`

## Lessons Learned

- Testing the update with the previous release found a step that the notes would have missed.

## Next Change

None created. Next in the plan: Stage 3 of AIEF 5.0.
