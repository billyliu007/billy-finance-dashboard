# Intent: Max drawdown on the Net Worth page

Status: draft, awaiting Billy's review
Date: 2026-12-19

## Why

The Net Worth page shows the all-time high and all-time low, but not how deep
the worst fall from a peak was. Max drawdown answers "what is the worst hit my
net worth has taken so far?", which says more about risk than the low alone.

## What

Max drawdown is the largest percentage fall from any earlier peak to a later
low, across the user's net worth history. It is not a single period's change.

Example: 100 → 120 → 90 → 130 → 110 gives a max drawdown of 120 → 90 = −25%.

## Decisions

- **Window:** the whole history, regardless of any date range on screen.
- **Series:** raw net worth snapshots in the user's display base currency
  (the same `cashflowData` the chart uses). Deposits, withdrawals and spending
  are not adjusted for, so they can show up as drawdown. The tile says so.
- **Location:** computed in the backend (`netWorthService.js`) and returned in
  `performance.summary`; the frontend only displays it.

## Output contract

`performance.summary.maxDrawdown`:

```js
{
  pct: -25,               // percent, 0 or negative; 0 when there was never a fall
  peak:   { date, netWorth },   // the peak the fall started from
  trough: { date, netWorth },   // the lowest point before a new peak
  recovered: true | false,      // whether a later snapshot reached the peak again
}
```

`maxDrawdown` is `null` when history has fewer than 2 snapshots.

## Rules and edge cases

1. Empty history or one snapshot → `null`.
2. Flat or always rising → `pct: 0`, with peak and trough on the same snapshot.
3. If two falls tie, report the earlier one.
4. A peak with net worth ≤ 0 cannot be a percentage base; skip it as a peak.
5. `recovered` is true only if a snapshot after the trough is ≥ the peak.

## Done when

- [ ] Unit tests in `backend/tests/netWorthService.test.js`, written first,
      cover rules 1 to 5 plus the worked example, and pass.
- [ ] `buildNetWorthPayload` returns `performance.summary.maxDrawdown`.
- [ ] A new tile in `PerformanceKpis.jsx` shows the percent, with the peak and
      trough dates underneath, plus a short "not adjusted for deposits or
      withdrawals" note. The percent stays visible when values are hidden.
- [ ] English and Chinese strings added in `i18n/translations.js`.
- [ ] `npm test` and `npm run build` pass; `npm run lint --prefix frontend`
      shows no new errors.

## Out of scope

- Adjusting for deposits and withdrawals (time-weighted drawdown).
- Drawdown for the date range on screen, or per holding.
- Charting the drawdown series.
- Exposing it in the `/api/v1` external API or the MCP server.
