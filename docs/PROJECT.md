# PlateStack project guide

This file is the source of truth for scope, decisions and release checks. Read it on
`main` when starting work. Until the first merge, use the proposed guide on
`docs/project-process`. The README covers setup. Pull requests hold the evidence
for each change. Earlier prototypes and planning notes are background material.

## Product boundaries

PlateStack is a personal, phone-first app with one home screen and two independent
areas for nutrition and training. It also runs in a desktop browser. Every user-facing
change ships in Finnish and English. Core phone tasks must work with the laptop off
and no network. No required accounts, paid services, trials, usage credits or hosted
server. Use synthetic data for tests. Keep personal records, local databases, credentials
and signing keys out of Git.

**Current scope** — A shared launch path, a responsive Home, navigation into each
area and back, and a language choice that survives restart on the same device.
Only that preference needs storage now. Both areas have intentional empty states.

**Backlog** — Define the first useful food entry after the foundation passes.
Plan workouts separately with the user later. Leave food datasets, speech input,
device sync and backups for their own decisions. Require a recovery test before
using real diary data. A new idea enters the backlog until explicitly promoted.

## How to decide

1. **Classify the input.** Answer questions. Record ideas. Reproduce suspected
   bugs. For a requested change, state whose task improves and what success
   looks like. A question alone leaves the current decision intact.
2. **Check the boundaries.** Reject incompatible options and explain why.
   Defer unrelated work. Prefer the simplest option with a clear owner, test
   and rollback. Add a directory or dependency only for a concrete use.
3. **Control change.** Revisit a decision only for new evidence, a demonstrated
   defect or a changed requirement. Describe impact on existing data, offline
   use, both platforms, cost, effort and rollback. Get the owner's agreement for
   changed scope or constraints. Routine fixes within scope can proceed.
4. **Record the decision.** Add a dated row here before changing the affected
   behavior. Keep the old row and reference it from the replacement. Capture the
   reason, trade-off and a way to verify the result.

## One reviewable goal at a time

**Ready to start**

- State one outcome, exclusions, a learning goal and the shortest way to try it.
- Write a repeatable starting state, action and expected result, including one
  failure case. Identify existing behavior at risk and data that could be lost.
- Check the current branch and uncommitted changes. Start from current `main`.
  If a change depends on an open PR, base a draft on its exact head, record
  the dependency and review in order. Retarget and retest after the parent lands.

**During work**

- Keep related code, tests and usage notes together. Split work that can be
  reviewed or reverted independently. Avoid empty folders and speculative tables.
- If a check fails, pause the affected change. Report expected vs actual behavior
  and impact. Reproduce, fix the smallest cause, rerun the failing check and
  adjacent checks. Add a regression test when practical.
- End each session with something observable, one explanation in the developer's
  own words and a single next action. Keep personal coaching notes outside Git.

**Done and safe to merge**

- Review the diff for scope, private data and accidental files. Run the relevant
  checks below, including prior working behavior. Record actual results and errors
  in the [PR checklist](../.github/pull_request_template.md).
- Test changed user flows in both languages on the affected targets. Only a
  direct observation passes a device check. Mark missing evidence as pending.
- Resolve failures, update this guide if a decision changed and confirm rollback.
  Keep incomplete PRs in draft. Merge reviewed changes in order, verify the result
  on `main` and remove only branches known to be included.

## Foundation checks

| ID | Starting point and action | Passing observation |
| --- | --- | --- |
| F1 | Install from the lockfile and export web and Android. Open the builds on desktop and a phone. | Both targets launch without errors. A bundle alone verifies only the export. |
| F2 | Use a narrow phone and wide browser. Open each area from Home and return. Try Android Back and keyboard navigation on web. | Exactly two choices. All labels fit, focus is visible, and both routes return to Home. |
| F3 | Switch FI to EN and back on each screen. Reload or reopen after each saved choice. | All visible labels change together. The same device remembers its last successful choice. |
| F4 | Deny local storage or simulate a failed write, then retry. | The UI remains usable, reports an unsaved preference and allows recovery. No false success. |
| F5 | Install a standalone Android build. Turn off the computer and all phone networking. Relaunch and switch languages. | Navigation and the saved language work after restart. A development preview cannot pass this check. |

## Decision log

| ID and date | Decision and reason | Trade-off and verification |
| --- | --- | --- |
| D01 · 2026-12-15 | Share a single Expo client across Android and web to keep navigation and translations consistent. | Test both form factors and the standalone build, F1–F5. |
| D02 · 2026-12-15 | Keep nutrition and training independent. Build the shared foundation first to avoid designing unconfirmed features. | Neither area records data yet. Verify the two routes in F2. |
| D03 · 2026-12-15 | Store the language locally with SQLite on Android and IndexedDB on web. Keep storage behind one interface so the UI stays shared. | Device and browser profiles are independent. Clearing site data or uninstalling can reset preferences. Verify F3–F5. |
| D04 · 2026-12-15 | Keep this guide and the PR checklist in the repository so reviewers can trace changes. | Retire conflicting implementation orders in older planning notes. Confirm one goal and evidence in each PR. |
