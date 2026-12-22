# PlateStack project guide

[Projektikartta ja tiedostojen tehtävät](RAKENNE.md)

## What needs to work

PlateStack has two separate Expo apps. Both support Finnish and English.
Users should be able to log meals and workouts offline without an account,
subscription or hosted server.

- [Food diary](../client/) stores food entries, goals and favorites locally.
- [Training](../training/) stores workout plans and session history locally.
  Users can create a plan, import a PDF for review and log supersets.

Start each app from its own directory. See the [local setup instructions](../README.md#run-locally).
Each device or browser profile keeps its own data.
Use synthetic records until recovery from a backup has been tested.

## Meal calculation

Run `npm test` in `client/`. The calculation runs locally without a database.
Each weighed portion needs values per 100 g for the food as weighed.
For a label expressed per 100 ml, use only a measured volume in ml or dl.
Never convert between volume and mass without a known conversion.
Use cooked values for a cooked weight. Keep the energy value
from the source. Round only when displaying the result.

| Case | Expected result |
| --- | --- |
| 150 g at 120 kcal and 20 g of protein per 100 g | 180 kcal and 30 g of protein. |
| A missing nutrient or a single macro above 100 g per 100 g | Reject the meal instead of showing an incorrect total. |
| Split one serving into ten equal portions | The totals stay the same. Language and storage tests still pass. |

## Diary checks

- Add 150 g of test food at 120 kcal per 100 g. Expect 180 kcal. Edit
  the portion to 200 g, reload and check for 240 kcal on the same day.
- Check yesterday, return to today and switch languages. Only the labels
  should change. Delete the entry and check that the day stays empty.
- Try an empty field and a failed write. Keep the previous data until
  storage confirms the change. A failed read must not open an empty diary.
- Open the same day in two tabs and save a meal in the first one.
  The second tab should warn before it can replace the newer entries.

## Food search checks

- Search for `kana 200 g`. Choose raw breast #11565 and expect 218 kcal.
  Switch to fried breast #7530 and expect 312 kcal. Star it and reload.
  The favorite should be there in both languages. Oven-baked #7549
  should show 288 kcal and 60.6 g protein. Neither fried nor raw entries
  should silently change. A missing preparation should have no button.
- Try two different weights in one search. The app must not choose one.
  A failed favorites write must keep the previous list.
- Add a food manually and change the date. Earlier entries and goals must
  remain unchanged.
- Search for `200 g kypsää kanaa`, change the portion to 150 g and switch
  to another food. Keep 150 g unless the new search gives a new weight.
- Try `kanamuna`, `kanan muna` and `2 kananmunaa`. Whole eggs should come
  first. Two boiled eggs should use the 110 g default. Check that `banaami`
  shows a spelling suggestion and `naudan jauheliha 10 %` never offers a
  pork mixture or changes the requested percentage. A package is identified by its barcode.
  Verify personal overrides, unknown codes and lookup without a connection.

## Calendar, trends and voice checks

- Log 150 g of test food at 120 kcal per 100 g today and 200 g yesterday.
  Leave the other five days empty. Calendar should show 180 and 240 kcal.
  Trends should show two days logged and a 210 kcal average.
- Log 100 g of that food exactly seven days before today. Return to today.
  The previous week's average should be 120 kcal and the change +90 kcal.
  Switch to 30 days and expect three days logged and a 180 kcal average.
- Select protein, open yesterday's row, then return to today in Calendar.
  Check both languages and the month and year arrows. Future dates accept plans only.
  Check multiple dates, existing entries, undo and an edit in another tab.
- On a device with a local speech model, go offline and try the examples
  in [Voice search](../README.md#voice-search). A result should fill the
  search box and leave the diary unchanged until you choose a food and save.
- Cancel listening, type while listening and deny microphone permission.
  No late result should overwrite typed text. On a device without the
  model, check that manual search and saving still work.

## How to ship a change

1. **Plan one outcome.** Check the working tree and start from the latest
   `main`. Keep one active branch. In the [PR template](../.github/pull_request_template.md),
   describe the task, exclusions and how to try it. Before coding, write the
   expected result for normal use, a failure and an existing feature at risk.
2. **Test the biggest risk first.** For offline use, try F5 early. Keep code,
   tests, configuration and instructions for the same outcome together.
   Add a dependency or directory only when the change needs it.
3. **Verify the result.** Test affected screens in both languages on each
   affected platform. Record the version, action and actual outcome. If a
   check fails, describe the impact, reproduce it, fix the cause and rerun
   the failed and related checks. Add a regression test when practical.
4. **Review the actual diff.** Check the branch on GitHub against its target.
   Verify the setup instructions and rollback. Use `git check-ignore` to check
   that local data and keys stay out of Git and source files stay visible.
   Check the staged files too. A fix tried only in a test copy is still pending.
5. **Finish before moving on.** Keep the PR in draft while a required check
   is missing or failing. Record the blocker and next action. Use N/A only
   for an unrelated check and explain why. After review and merge, repeat
   the key check on `main`. Delete a branch only after confirming its commits
   are included and no open PR depends on it.

## When to revisit a decision

Keep this workflow through the first usable version, then review what caused
rework and which checks caught problems. A question alone leaves a decision
in place. Reopen it for a changed requirement, new evidence or a proven defect.

Compare the options on user benefit, offline behavior, cost, privacy, existing
data and maintenance. Get agreement before changing scope or constraints.
Record a changed decision below before implementation. Reference the old
entry and explain the trade-off, verification and rollback. Keep new ideas
in the backlog. Routine fixes can use the current process.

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
| D06 · 2026-12-18 | Keep D01–D03. Store personal labels and recipes independently from meals. Use a user-controlled file for transfer. Disable automatic cloud backup. | Exports contain personal data in plain JSON. Verify restore with synthetic data before using real entries. Preserve original meal values on later edits. |
| D07 · 2026-12-18 | Retain both Home routes and all mandatory nutrient fields. Scanning is an optional shortcut to a local EAN match. | No online lookup, API credits or account. Test camera denial, cancel and unknown codes with a standalone build. Fall back to typed codes. F5 remains pending. |
| D08 · 2026-12-18 | Keep D01–D03 and D06. Link matching preparation IDs and rank the most recent matching choice from 90 days of local history. | Distinct nutrients for each preparation. Check both languages and old entries. Revert this branch to roll back the catalog and controls without deleting diary data. |
| D09 · 2026-12-18 | Use both 100 g Fineli 21.2 exports for offline search. Keep release 20 measures where applicable and retired foods for old favorites. | Compare both exports by ID, protect saved entries and check 200 g of 10% beef, raw (334 kcal) and fried without added fat (472 kcal). |
| D10 · 2026-12-19 | Keep personal labels separate from the ODbL catalog. Check the user's own EAN first, then the offline copy. | No online lookup. Confirm the label before saving. To roll back, restore the previous catalog without changing diary rows. |
| D11 · 2026-12-19 | Calendar copies originally used empty targets (extended in D13) and a single transaction. Future meals are plans until confirmed. Backups preserve plans and meal names. | Check old exports and partial confirmation. Export before downgrading. Older clients cannot restore v2 or interpret extra meal IDs. |
| D12 · 2026-12-19 | Let users set their language, theme, meals and preferred preparation in Settings. Keep the latest portions and favorites inside search. | Explicit preparation terms take priority. Hidden meals remain editable on past days. Check both languages, night mode and the smallest keyboard viewport. |
| D13 · 2026-12-19 | Use Food diary in both navigation and the page heading. Offer meal-specific recent portions. Preview existing entries and require an explicit add or replace choice for occupied dates. | Test multiple destinations and undo. Never overwrite newer edits on clear, copy or undo. Confirm the Android build separately before release. |
| D14 · 2026-12-19 | Bundle the Finland Open Food Facts snapshot in the APK. Normalize UPC-A at input. Keep uncertain labels out of name search until the user checks them. | Test exact lookup, missing units, manual values and local corrections. The QA package uses a separate identity and has no internet permission. |
| D15 · 2026-12-19 | Extend D07, D10 and D14. The owner permits free online barcode lookup without an account, API key, metered plan or hosted backend. Retain the offline diary, Fineli and personal labels. Add separate CC0 ready meals, searchable partial labels and Android on-device label recognition. | Expect a new ready meal offline, an explicit choice on conflicting values and no change to earlier meals. A failed request or unreadable image must leave manual entry available. Check a saved correction before any external request. Roll back by disabling external lookup or restoring the previous client while keeping the diary. |
