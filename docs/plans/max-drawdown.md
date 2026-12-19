# Plan: Max drawdown

Status: draft, awaiting Billy's review
Date: 2026-12-19
Intent: [../intents/max-drawdown.md](../intents/max-drawdown.md) ·
Spec: [../specs/max-drawdown.md](../specs/max-drawdown.md)

## What I found in the code

- `buildNetWorthPayload` (`backend/src/services/netWorthService.js`) turns
  history rows into `cashflowData` via `parseCashflowRows`, then builds
  `performance.summary` in `summarizeCashflow`. Max drawdown slots in there.
- `cashflowData` is already oldest first: the repository orders by
  `recorded_at_utc ASC` (`netWorthHistoryRepository.js:18`). The new function
  will not re-sort; it trusts that order, like the chart does.
- Gotcha for tests: a history row's plain `netWorth` field is read as **CNY**
  (legacy). Test rows must use `netWorthUsd` with base `USD`, or the values
  get converted through FX and the expected numbers break.
- `PerformanceKpis.jsx` renders 4 `miniKpi` tiles in `.kpiRow`, which is
  4 columns. A ready-made `.kpiRow--items-5` modifier exists in `kpi.css`
  (already used on the Profitability page).
- `KpiIcon.jsx` has no drawdown icon; reuse an existing one (`atl`) rather
  than drawing a new one.

## Steps

Each step ends in a state where the tests run.

1. **Red: write the tests first.** In `backend/tests/netWorthService.test.js`,
   add a small helper `historyOf([100, 120, 90])` that makes rows with
   `date` and `netWorthUsd`, then one test per acceptance case A1–A8, all
   calling `buildNetWorthPayload` and asserting on
   `performance.summary.maxDrawdown`. Run them and confirm they **fail** for
   the right reason (`maxDrawdown` is undefined), not a typo.
2. **Green: implement.** Add `computeMaxDrawdown(cashflowData)` in
   `netWorthService.js`, a single pass that tracks the running peak (skipping
   non-positive values), the deepest fall so far (strictly deeper replaces it,
   so ties keep the earlier one), and then scans after the trough for
   recovery. Call it from `summarizeCashflow` and add `maxDrawdown` to both
   its return paths (`null` for the empty path). Run the tests until all pass.
3. **Refactor.** Tidy names and comments with the tests green. Keep the
   function private (not exported) and tested through `buildNetWorthPayload`,
   matching how the rest of the file is tested.
4. **Strings.** Add `netWorth.maxDrawdown` and `netWorth.drawdownNotAdjusted`
   in `frontend/src/i18n/translations.js`, en and zh.
5. **UI.** In `PerformanceKpis.jsx`, add a fifth tile after the low: percent
   via `formatPercent` with `neg` class when below 0, subtitle with the peak
   and trough dates via `formatLocalDateTime`, then the "not adjusted" note.
   Show "-" when `maxDrawdown` is null. Not wrapped in `formatMaybeHidden`.
   Switch the row to `kpiRow kpiRow--items-5`.
6. **Verify.** `npm test`, `npm run build`, `npm run lint --prefix frontend`.
   Check the spec's verification list and tick the intent's success line.
7. **Open a PR** from this branch with the docs and code together.

## Risks

- **Narrow screens:** 5 columns may be tight on phones. Check how
  `kpiRow--items-5` behaves on small widths in `kpi.css`; if it doesn't
  wrap, add a media query rather than drop the tile.
- **No frontend tests:** the UI step is checked by build, lint and a look at
  the page, not by automated tests. That's a known gap in this repo.
- **Daily snapshots only:** drawdown is measured between snapshots, so a dip
  and recovery inside one day is invisible. Acceptable for this feature.

## Not touching

External API, MCP server, snapshot cron, database schema.
