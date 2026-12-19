# Intent: Max drawdown on the Net Worth page

Status: draft, awaiting Billy's review
Date: 2026-12-19
Spec: [../specs/max-drawdown.md](../specs/max-drawdown.md)

## Why

The Net Worth page shows the all-time high and all-time low, but not how deep
the worst fall from a peak was. Max drawdown answers "what is the worst hit my
net worth has taken so far?", which says more about risk than the low alone.

## Who

Any signed-in user with net worth history, looking at the Net Worth page.

## What

Max drawdown is the largest percentage fall from any earlier peak to a later
low, across the user's net worth history. It is not a single period's change.

Example: 100 → 120 → 90 → 130 → 110 gives a max drawdown of 120 → 90 = −25%.

## Product decisions

- **Window:** the whole history, regardless of any date range on screen.
- **Series:** raw net worth snapshots in the user's display base currency.
  Deposits, withdrawals and spending are not adjusted for, so they can show
  up as drawdown. The user is told so on the page.
- **Privacy:** the percentage, dates and recovery status stay visible when
  values are hidden, since they reveal no amounts. Money amounts on the tile
  (the peak and trough values, #7) are hidden like the other tiles' amounts.

## Success looks like

The user sees their worst peak-to-trough fall and when it happened, without
leaving the Net Worth page, and the number matches a hand calculation.

## Out of scope

- Adjusting for deposits and withdrawals (time-weighted drawdown).
- Drawdown for the date range on screen, or per holding.
- Charting the drawdown series.
- Exposing it in the `/api/v1` external API or the MCP server.
