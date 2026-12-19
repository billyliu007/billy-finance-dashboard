# Plan: Max drawdown, revision 2 (tile feedback)

Status: draft, awaiting Billy's review
Date: 2026-12-19
Spec: [../specs/max-drawdown.md](../specs/max-drawdown.md) (UI, revision 2) ·
Intent: unchanged

## Feedback and triage

| Feedback | Type | Change |
|----------|------|--------|
| Subtitle too long; show date only | UI change | Date-only format; note moves to tooltip |
| Doesn't show if it recovered | UI change (data already there) | Show `recovered` as a status line |
| Found while triaging: wrong day west of UTC, fake "08:00" in SGT | Bug | Fixed by the same date-only formatter |

No backend change: `maxDrawdown.recovered` and the dates are already in the
payload. The intent is unchanged; only the spec's UI section changes.

## What I found in the code

- `formatLocalDateTime` does `new Date("2024-02-01")`, which is UTC midnight,
  then formats it in local time with hours and minutes. That causes both the
  length and the day shift.
- `formatters.js` has no imports, so a new helper there can be unit tested with
  plain `node --test`, no browser or test framework needed.
- The frontend has no test script (its `test` runs the backend's), and CI runs
  only backend tests.

## Steps

1. **Red.** Add `formatDateOnly(value, locale)` as a stub, and
   `frontend/src/utils/formatters.test.js` with cases D1–D4 (setting
   `process.env.TZ` per case). Add a `test:unit` script to
   `frontend/package.json`. Confirm D1–D3 fail.
2. **Green.** Implement: parse `YYYY-MM-DD` into parts and format with
   `Intl.DateTimeFormat(locale, { year, month, day, timeZone: 'UTC' })` on
   `Date.UTC(...)`, so the calendar date never shifts. `-` on bad input.
3. **Strings.** Add `netWorth.recovered` and `netWorth.notRecovered` (en, zh).
4. **UI.** In `PerformanceKpis.jsx`: subtitle line 1 uses `formatDateOnly`;
   line 2 is the recovery status with `pos` / `neg`; the "not adjusted" note
   becomes the `title` tooltip on the label.
5. **CI.** Add one step to `.github/workflows/ci.yml` running
   `npm run test:unit --prefix frontend`, so the new tests guard future PRs.
6. **Verify.** Backend tests, frontend unit tests, build, lint, and a
   screenshot of the tile in both states (recovered, not recovered).
7. **PR**, linking this plan.

## Decisions I made (check these)

- The "not adjusted" note moves into a tooltip. It shortens the subtitle, but
  it's less visible, and that note was the only warning about withdrawals.
- Adding frontend unit tests and a CI step goes slightly beyond the tile, but
  without them the date fix has no automated guard.

## Not touching

Backend, other tiles (the ATH/ATL tiles use full timestamps and keep their
times), external API, MCP server.
