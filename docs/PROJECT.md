# PlateStack project guide

This file is the source of truth for scope, decisions and release checks. Start with
`main` once this guide has landed. Until then use `docs/project-process`.
The README covers setup. Pull requests hold the evidence for each change.
Earlier prototypes and planning notes are background material.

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

## When to change a decision

Keep this workflow through the first usable version. At that point, hold a short
retrospective on what caused rework, what caught faults and what to keep.
A review can conclude that the current approach is sufficient.

- Answer questions and park ideas in the backlog. Reopen a decision only for a
  changed requirement, a demonstrated defect or new evidence. If the current
  approach still meets the need, explain why and keep it. Fix routine bugs
  within the existing workflow.
- Compare the current approach and the proposal against the same criteria.
  Check user benefit, ease of use on a phone, offline reliability, free use,
  privacy, data recovery, effort, maintenance and likely extensions. Prefer the
  simplest option that works on both targets and can be rolled back.
- For a changed decision, record the evidence, trade-off, verification and
  rollback before implementation. Append a dated row referencing the earlier
  decision. Get owner agreement for changes to scope or constraints.

## One active development branch

Start from current `main` after checking the branch and local changes. Finish
and verify the active goal before starting another. A blocked goal stays in
draft with its blocker and next action recorded. Use as many commits as the
goal needs. Keep related code, tests, configuration and usage notes together.
Split work only when it can be reviewed and reverted independently.

**Existing drafts.** Review #3 independently. Use the code in #5 for the first
standalone Android check (F5). Finish #2, #4 and #5 in order.
After each parent lands, retarget its child to `main`, check the diff and
retest the affected behavior. Do not start another branch on this stack.

### Before coding

Use the [PR checklist](../.github/pull_request_template.md) for a single plan.
Describe the outcome, exclusions, one learning goal and the shortest demo.
Identify affected screens, languages, storage, generated files, dependencies
and documentation. Check what could break or be lost. Add folders and
dependencies only for a concrete need.

Write the starting state, action and expected result for the main case, a
failure and a regression. Test the biggest uncertainty as early as possible.
For example, prove offline startup on a phone before building diary features.

### Implement and verify

- Run the planned checks on each affected target. Exercise the user journey
  in Finnish and English. Record the version, target and actual result.
  For changes to generated or private files, check `.gitignore` with example
  paths that must be excluded and source files that must stay visible.
- On failure, pause the affected work. Report the expected result, actual
  result and impact. Reproduce the issue, fix its cause and repeat the failing
  and related checks. Add a regression test when practical.
- A required check without evidence is **pending** and keeps the PR in draft.
  Use **N/A** only for an unrelated check and give a reason. Only direct device
  observations count for device checks. Require F1–F5 before diary work.

### Review and finish

Review the diff, scope, private files, dependencies, setup instructions and
rollback. Walk through the result together before merging. The developer
explains one decision in their own words. Keep personal notes outside Git.
Merge only reviewed changes with all applicable checks passing. Repeat the
key check on `main` and remove only branches known to be included. End each
session with one observable result and one next action.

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
| D05 · 2026-12-16 | Extend D04 with one active branch and tests planned up front. Four drafts were open while offline startup was still untested. | Work proceeds sequentially. Check F5 early and review rework after the first usable version. |
