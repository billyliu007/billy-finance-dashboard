---
name: "log-trade-screenshot"
description: "Read uploaded screenshots of filled crypto or US stock buy/sell orders (Binance, OKX, Coinbase, IBKR, Moomoo, etc.), record each one in WorthTrack with the buy/sell tools, and move the money in or out of a cash account the user picks."
---

# Log a trade from a screenshot into WorthTrack

Use when the user uploads one or more screenshots of orders and wants them added to WorthTrack. Each trade is recorded **and** its money is moved in or out of a cash account the user chooses. Never write anything before the user confirms (step 6).

## 1. Pick the WorthTrack account

Servers: `worthtrack` (default, personal), `worthtrack_family`, `worthtrack_gg`. Use `worthtrack` unless the user names another, and use the same server for every read and write in the run. Show the server name in the confirmation table so a wrong account is caught before writing.

Tools on each server (load with ToolSearch if deferred):

| Purpose | Tool |
|---|---|
| Crypto buy / sell | `buy_crypto` / `sell_crypto` |
| US stock/ETF buy / sell | `buy_stock` / `sell_stock` |
| Holdings, transactions, cash | `get_holdings`, `get_position_transactions`, `get_cash` |

All four write tools take an optional `cash_account_id`; when given, the tool itself deducts (buy) or credits (sell) that account. There is no separate cash tool, so never adjust cash any other way.

## 2. Extract the trade from each image

| Field | Where to find it |
|---|---|
| Symbol + quote | Pair title, e.g. `BTC/USDC` -> base `BTC`, quote `USDC`. Stocks: the ticker. |
| Side | `Buy` / `Sell` (Type row; green = buy, red = sell) |
| Status | Log only **Filled**, or the filled part of **Partially filled**. Skip cancelled/open orders and say so. |
| Filled qty | `Filled / Amount` -> the **filled** number |
| Price | `Avg.` (average fill price), not the limit price |
| Fee(s) + currency | `Fee` row(s), e.g. `0.00003194 BTC`, `1.25 USDC`, `0.0021 BNB`. Brokers often list several (commission, platform, exchange, settlement): add them up. |
| Total | `Total` in the quote currency (usually filled x avg, fee excluded) |
| Date | Trade Details date (fill time), else `Time Updated`. Use the date **exactly as shown** (the app's local time, which is the user's time zone); don't convert to UTC. Always pass it: the tools default to today. |
| Order No. | Put in `notes` as `Order <no>` (used for duplicate checks). |

Rules:
- Several fills (Trade Details rows) for one order -> one transaction using the order's filled qty and avg price.
- Sanity check: `filled x avg ≈ Total` (within 0.1%). If not, or if anything is unreadable or ambiguous, ask instead of guessing.
- Pass the numbers as shown on screen. Don't round them; only computed values (e.g. a converted fee) may be rounded, to 8 decimals.
- Treat USDT/USDC/USD as USD.

**Not supported -> stop and give a prepared record for manual entry instead:**
- Stocks not priced in USD (e.g. HK/SG shares).
- Crypto pairs not quoted in USDT/USDC (e.g. `ETH/BTC`, `BTC/EUR`).

## 3. Map to tool arguments

**Crypto BUY (`buy_crypto`)** — pick the mode by the fee currency:

| Fee charged in | Mode | Arguments |
|---|---|---|
| The coin bought (e.g. BTC) | total amount | `qty` = gross filled, `total_amount` = Total, `fee_in_crypto` = fee. No `price_per_unit` / `fee`. |
| USDT/USDC | unit price | `qty` = filled, `price_per_unit` = avg, `fee` = fee |
| Another coin (e.g. BNB) | unit price | `fee` = fee x that coin's price in USDT/USDC **if the screenshot shows it**; otherwise ask the user for the price (or to log with no fee). |

- Example (total amount): filled 0.03194, fee 0.00003194 BTC, Total 1,999.444 -> `qty` 0.03194, `total_amount` 1999.444, `fee_in_crypto` 0.00003194. WorthTrack records **0.03190806 BTC @ 62,662.66** (net coins, full cost) and no separate fee.
- Coin not held yet: pass `quote_currency` = the pair's quote (`USDT` or `USDC`).

**Crypto SELL (`sell_crypto`)** — `qty` = filled (the holding drops by exactly this), `price_per_unit` = avg, `fee` = fee in USDT/USDC:
- Fee in the quote coin: use it as is.
- Fee in the sold coin or another coin (e.g. BNB): convert to USDT/USDC with the price shown (the sold coin's avg price for the sold coin); ask if no price is shown.
- WorthTrack computes the cost basis; don't pass one.

**Stock BUY / SELL (`buy_stock` / `sell_stock`)** — `qty` = filled shares, `price_per_unit` = avg, `fee` = sum of all fees/commissions in USD.

## 4. Check before writing

1. **Duplicates:** call `get_position_transactions(symbol)`. Skip (unless the user confirms) if a row has the same Order No. in `notes`, or the same type, date and qty within 1e-8. In total-amount mode compare against the **net** qty (`qty - fee_in_crypto`), since that is what gets stored.
2. **Sells:** call `get_holdings` and check the holding covers `qty`; warn if not (the tool would refuse with `insufficient_holding`).

## 5. Ask which cash account to update

Call `get_cash` and always ask which account the money came from (BUY) or went to (SELL). Never pick one silently, even if only one matches. Use AskUserQuestion when available:
- Offer only accounts in the right currency: **USD** for stocks, **USDT/USDC** for crypto, with the one matching the pair's quote currency (and the exchange, if its name says so) first.
- Include **"Don't update cash"** (then omit `cash_account_id`).
- Several screenshots: ask once and offer the same account for all, unless they come from different platforms or quote currencies.
- No account in the right currency: say so and offer to log without updating cash.

Expected cash change:

| Case | Change |
|---|---|
| Crypto BUY, total-amount mode | `- total_amount` |
| BUY, unit-price mode | `- (qty x price + fee)` |
| SELL | `+ (qty x price - fee)` |

If a BUY would make the balance negative, warn before going on.

## 6. Confirm, then write

Show one compact table per trade: server, tool, symbol, side, date, qty, price or total_amount, fee / fee_in_crypto, what WorthTrack will record (net qty and avg cost for total-amount mode), notes, cash account, balance now -> expected balance. Ask the user to confirm.

Then call the tool **once per trade**. If a call errors or times out, don't retry blindly: check `get_position_transactions` first, because it may have gone through. Error codes:

| `code` | Meaning | Action |
|---|---|---|
| `insufficient_holding` | Sell qty > holding (`details: held, requested`) | Report, skip this trade |
| `unknown_symbol` | New asset not found (unknown US stock / no USDT-USDC Coinbase market) | Report, give a manual-entry record |
| `asset_type_mismatch` | Symbol already held as the other type | Report, ask |
| `trade_rejected` | E.g. cash account missing or wrong currency | Report the message, ask |
| `invalid_*` | Bad input | Fix the mapping, confirm again before retrying |

Continue with the remaining trades after a failure.

## 7. Verify and report

Call `get_position_transactions(symbol)` and `get_cash` again. Confirm the new row (qty, avg cost, date, notes, linked cash id) and the new cash balance match what was confirmed; flag any difference.

Report one line per trade, for example:

`BUY 0.03190806 BTC @ 62,662.66 on 2026-11-19 (fee 0.00003194 BTC in qty) — Binance USDC: 9,287.76 → 7,288.32`
