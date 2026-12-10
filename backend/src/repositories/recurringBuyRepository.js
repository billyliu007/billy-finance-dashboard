import { query, withTransaction } from '../db/client.js';
import { recurringBuyCashDelta } from '../lib/recurringBuy.js';

/** Recurring (DCA) buys: one BUY row holding a plan's running totals. */

async function applyRecurringBuyCash(client, { userId, symbol, positionCurrency, cashId, delta }) {
  if (!cashId || delta === 0) return;
  const cash = await client.query(
    `SELECT upper(currency) AS currency FROM cash WHERE user_id = $1 AND id = $2 FOR UPDATE`,
    [userId, cashId],
  );
  if (cash.rowCount === 0) throw new Error('Selected cash item not found.');
  const currency = cash.rows[0].currency;
  const isStable = (code) => code === 'USDT' || code === 'USDC';
  if (isStable(positionCurrency) ? !isStable(currency) : currency !== positionCurrency) {
    throw new Error(`Cash currency mismatch: expected ${isStable(positionCurrency) ? 'USDT or USDC' : positionCurrency} for ${symbol}.`);
  }
  await client.query(
    `UPDATE cash SET balance = balance + $3, updated_at = NOW() WHERE user_id = $1 AND id = $2`,
    [userId, cashId, delta],
  );
}

async function lockRecurringBuyPosition(client, userId, symbol, name, excludeId = null) {
  const position = await client.query(
    `SELECT upper(COALESCE(NULLIF(TRIM(currency), ''), 'USD')) AS currency, qty::float8 AS qty
     FROM portfolio_positions
     WHERE user_id = $1 AND upper(symbol) = $2
     FOR UPDATE`,
    [userId, symbol],
  );
  if (position.rowCount === 0) throw new Error('Position not found.');
  const duplicate = await client.query(
    `SELECT 1 FROM portfolio_position_transactions
     WHERE user_id = $1 AND upper(symbol) = $2 AND is_recurring = TRUE AND archive_id IS NULL
       AND lower(notes) = lower($3) AND ($4::uuid IS NULL OR id <> $4::uuid)`,
    [userId, symbol, name, excludeId],
  );
  if (duplicate.rowCount > 0) {
    throw new Error(`A recurring buy named "${name}" already exists for ${symbol}. Edit it instead.`);
  }
  return position.rows[0];
}

/**
 * Add a recurring buy. The row keeps no cash link: later edits may or may not move cash, so
 * deleting it must not refund the full cost.
 */
export async function createRecurringBuy({ userId, symbol, buy }) {
  const sym = String(symbol || '').trim().toUpperCase();
  if (!userId || !sym) throw new Error('User id and symbol are required.');
  return withTransaction(async (client) => {
    const position = await lockRecurringBuyPosition(client, userId, sym, buy.name);
    const inserted = await client.query(
      `INSERT INTO portfolio_position_transactions
         (user_id, symbol, type, tx_date, qty, avg_cost_per_unit, notes, is_recurring)
       VALUES ($1, $2, 'BUY', $3::date, $4, $5, $6, TRUE)
       RETURNING id`,
      [userId, sym, buy.txDate, buy.qty, buy.avgCostPerUnit, buy.name],
    );
    await applyRecurringBuyCash(client, {
      userId,
      symbol: sym,
      positionCurrency: position.currency,
      cashId: buy.cashId,
      delta: recurringBuyCashDelta(0, buy.totalInvested),
    });
    return { id: inserted.rows[0].id };
  });
}

/** Overwrite a recurring buy's totals; only the difference in invested money moves in cash. */
export async function updateRecurringBuy({ userId, transactionId, buy }) {
  if (!userId || !/^[0-9a-f-]{36}$/i.test(String(transactionId || ''))) throw new Error('Recurring buy not found.');
  return withTransaction(async (client) => {
    const found = await client.query(
      `SELECT upper(symbol) AS symbol FROM portfolio_position_transactions
       WHERE user_id = $1 AND id = $2 AND is_recurring = TRUE AND type = 'BUY' AND archive_id IS NULL`,
      [userId, transactionId],
    );
    if (found.rowCount === 0) throw new Error('Recurring buy not found.');
    const { symbol } = found.rows[0];
    const position = await lockRecurringBuyPosition(client, userId, symbol, buy.name, transactionId);
    // Read the totals after taking the lock so two edits can't move the same difference twice.
    const current = await client.query(
      `SELECT qty::float8 AS qty, round(qty * avg_cost_per_unit, 6)::float8 AS invested
       FROM portfolio_position_transactions
       WHERE user_id = $1 AND id = $2 AND is_recurring = TRUE
       FOR UPDATE`,
      [userId, transactionId],
    );
    if (current.rowCount === 0) throw new Error('Recurring buy not found.');
    const others = await client.query(
      `SELECT COALESCE(SUM(CASE WHEN type = 'BUY' THEN qty ELSE -qty END), 0)::float8 AS qty
       FROM portfolio_position_transactions
       WHERE user_id = $1 AND upper(symbol) = $2 AND affects_holdings = TRUE AND archive_id IS NULL AND id <> $3`,
      [userId, symbol, transactionId],
    );
    const remaining = Number(position.qty) + Number(others.rows[0].qty) + buy.qty;
    if (remaining < -1e-8) throw new Error(`This total is lower than the ${symbol} you have already sold.`);

    await client.query(
      `UPDATE portfolio_position_transactions
       SET tx_date = $3::date, qty = $4, avg_cost_per_unit = $5, notes = $6, updated_at = NOW()
       WHERE user_id = $1 AND id = $2`,
      [userId, transactionId, buy.txDate, buy.qty, buy.avgCostPerUnit, buy.name],
    );
    await applyRecurringBuyCash(client, {
      userId,
      symbol,
      positionCurrency: position.currency,
      cashId: buy.cashId,
      delta: recurringBuyCashDelta(current.rows[0].invested, buy.totalInvested),
    });
    return { id: transactionId };
  });
}

// --- Archived rounds ---------------------------------------------------------------------------
