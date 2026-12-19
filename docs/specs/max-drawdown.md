# Spec: Max drawdown

Status: draft, awaiting Billy's review
Date: 2026-12-19
Intent: [../intents/max-drawdown.md](../intents/max-drawdown.md)

## Changelog

- Rev 3 (2026-12-19): peak and trough amounts in the base currency, hidden with values. Issue #7.
- Rev 2 (2026-12-19): date-only subtitle, recovery status, note moved to tooltip. Issues #2, #3, #4.
- Rev 1 (2026-12-19): first version, PR #1. Rules 6–7 added during the build.

## Where it lives

- Computed in the backend, in `backend/src/services/netWorthService.js`, from
  the same `cashflowData` series the Net Worth chart uses (display base
  currency, sorted oldest first).
- Returned by `buildNetWorthPayload` as `performance.summary.maxDrawdown`,
  so it reaches the page through the existing `GET /api/dashboard` payload.
  No new endpoint.
- Displayed by `frontend/src/components/networth/PerformanceKpis.jsx`.

## Output contract

```js
performance.summary.maxDrawdown = {
  pct: -25,                     // percent, 0 or negative; 0 when there was never a fall
  peak:   { date, netWorth },   // the peak the fall started from
  trough: { date, netWorth },   // the lowest point before a new peak
  recovered: true | false,      // whether a later snapshot reached the peak again
}
```

`maxDrawdown` is `null` when history has fewer than 2 snapshots.
`pct = (trough.netWorth - peak.netWorth) / peak.netWorth * 100`.

## Rules and edge cases

1. Empty history or one snapshot → `null`.
2. Flat or always rising → `pct: 0`, with peak and trough on the same snapshot.
3. If two falls tie, report the earlier one.
4. A peak with net worth ≤ 0 cannot be a percentage base; skip it as a peak.
5. `recovered` is true only if a snapshot after the trough is ≥ the peak.
6. When `pct` is 0 there was nothing to recover from, so `recovered` is
   `true`. (Added during the build: rule 5 alone left this case undefined.)
7. If no value is positive, there is no valid peak: `pct` is 0 on the first
   snapshot. (Added during the build.)

## Acceptance criteria

Each line below becomes at least one unit test in
`backend/tests/netWorthService.test.js`, written before the code.

| # | History (net worth) | Expected |
|---|---------------------|----------|
| A1 | `[]` | `null` |
| A2 | `[100]` | `null` |
| A3 | `[100, 100, 100]` | `pct 0` |
| A4 | `[100, 110, 120]` | `pct 0` |
| A5 | `[100, 120, 90, 130, 110]` | `pct -25`, peak 120, trough 90, `recovered true` |
| A6 | `[100, 50, 60]` | `pct -50`, peak 100, trough 50, `recovered false` |
| A7 | `[100, 80, 100, 80]` | `pct -20`, the first fall (earlier dates) |
| A8 | `[0, -10, 50, 25]` | `pct -50`, peak 50 (non-positive peaks skipped) |
| A9 | `[100, 110, 120]` | `recovered true` (rule 6) |
| A10 | `[-10, -20]` | `pct 0`, peak and trough on the first snapshot (rule 7) |

## UI

- A tile in the existing KPI row: label "Max Drawdown" / "最大回撤".
- Value: the percent, styled `neg` when below 0.
- Subtitle line 1: peak date → trough date, **date only, no time**. The date
  is the snapshot's calendar date as stored, the same in every time zone.
- Subtitle line 2 (only when `pct < 0`): peak amount → trough amount in the
  user's display base currency (the `netWorth` values, already in that
  currency). When values are hidden, show "Hidden" instead of the amounts.
- Subtitle line 3 (only when `pct < 0`): "Recovered" / "已恢复" styled `pos`,
  or "Not yet recovered" / "尚未恢复" styled `neg`, from `recovered`.
- The "Not adjusted for deposits or withdrawals" / "未扣除存取款影响" note moves
  from the subtitle into a hover tooltip on the tile label, to keep it short.
- With fewer than 2 snapshots, show "-" and no subtitle lines.
- Strings go in `frontend/src/i18n/translations.js` (en and zh).

### Date display acceptance

| # | Input | Locale / time zone | Expected |
|---|-------|--------------------|----------|
| D1 | `2024-02-01` | en-US, Asia/Singapore | `02/01/2024` |
| D2 | `2024-02-01` | en-US, America/New_York | `02/01/2024` (not 01/31) |
| D3 | `2024-02-01` | en-GB, any | `01/02/2024` |
| D4 | empty or invalid | any | `-` |

### Amount display acceptance

The subtitle's text lines come from one pure helper, so they can be unit
tested without a browser. Dates in these cases are `2024-02-01` → `2024-03-01`,
locale en-US.

| # | maxDrawdown | Base / hidden | Expected amounts line |
|---|-------------|---------------|-----------------------|
| E1 | pct −25, peak 120000, trough 90000 | SGD, shown | `S$120,000 -> S$90,000` |
| E2 | same | USD, shown | `$120,000.00 -> $90,000.00` |
| E3 | same | SGD, hidden | `Hidden` (dates and status unchanged) |
| E4 | pct 0 | any | no subtitle lines |
| E5 | `null` | any | no subtitle lines |

## Verification

- `npm test` passes (includes the new tests).
- `npm run test:unit --prefix frontend` passes (date display, D1–D4).
- `npm run build` passes.
- `npm run lint --prefix frontend` shows no new errors.
