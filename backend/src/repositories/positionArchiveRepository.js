import { query, withTransaction } from '../db/client.js';

/** Archiving a position and restoring it later. */

/**
 * Seal an asset's current round: its initial holding and every non-archived purchase and sale move
 * into a new archive; the asset row is emptied and hidden. Cash and realized P/L are unchanged
 * (no transaction is deleted or modified apart from its archive link).
 */
export async function archivePosition(userId, symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  if (!userId || !sym) throw new Error('User id and symbol are required.');
  return withTransaction(async (client) => {
    const pos = await client.query(
      `SELECT symbol, category, upper(COALESCE(NULLIF(TRIM(currency), ''), 'USD')) AS currency,
              qty::float8 AS qty, purchase_price::float8 AS "purchasePrice", archived_at AS "archivedAt"
       FROM portfolio_positions
       WHERE user_id = $1 AND symbol = $2
       FOR UPDATE`,
      [userId, sym],
    );
    if (pos.rowCount === 0) throw new Error(`Position not found for ${sym}.`);
    const p = pos.rows[0];
    if (p.archivedAt) throw new Error(`${sym} is already archived.`);
    const active = await client.query(
      `SELECT COUNT(*)::int AS n FROM portfolio_position_transactions
       WHERE user_id = $1 AND upper(symbol) = $2 AND archive_id IS NULL`,
      [userId, sym],
    );
    if (active.rows[0].n === 0 && !(Number(p.qty) > 0)) {
      // Nothing to seal (no initial holding, purchases or sales): delete it instead.
      throw new Error(`${sym} has no initial holding, purchases or sales to archive. Delete it instead.`);
    }
    const archive = await client.query(
      `INSERT INTO position_archives (user_id, symbol, category, currency, base_qty, base_avg_cost)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, to_char(archived_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "archivedAt"`,
      [userId, sym, p.category, p.currency, p.qty, p.purchasePrice],
    );
    const archiveId = archive.rows[0].id;
    const moved = await client.query(
      `UPDATE portfolio_position_transactions
       SET archive_id = $3
       WHERE user_id = $1 AND upper(symbol) = $2 AND archive_id IS NULL`,
      [userId, sym, archiveId],
    );
    await client.query(
      `UPDATE portfolio_positions
       SET qty = 0, purchase_price = 0, archived_at = NOW(), updated_at = NOW()
       WHERE user_id = $1 AND symbol = $2`,
      [userId, sym],
    );
    return { id: archiveId, symbol: sym, archivedAt: archive.rows[0].archivedAt, transactions: moved.rowCount };
  });
}

/** Archived rounds, newest first, each with its sealed purchases and sales. */
export async function listPositionArchives(userId) {
  const archives = await query(
    `SELECT id, upper(symbol) AS symbol, category, currency, base_qty::float8 AS "baseQty",
            base_avg_cost::float8 AS "baseAvgCost",
            to_char(archived_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "archivedAt"
     FROM position_archives
     WHERE user_id = $1
     ORDER BY archived_at DESC`,
    [userId],
  );
  if (archives.rowCount === 0) return [];
  const txs = await query(
    `SELECT id, archive_id AS "archiveId", upper(type) AS type, affects_holdings AS "affectsHoldings",
            to_char(tx_date, 'YYYY-MM-DD') AS "txDate", qty::float8 AS qty, avg_cost_per_unit::float8 AS "pricePerUnit",
            COALESCE(fee_flat_total::float8, (COALESCE(fee_per_unit, 0)::float8 * qty::float8)) AS "feeFlat",
            cost_basis_per_unit::float8 AS "costBasisPerUnit", notes, is_recurring AS "isRecurring"
     FROM portfolio_position_transactions
     WHERE user_id = $1 AND archive_id IS NOT NULL
     ORDER BY tx_date ASC, created_at ASC`,
    [userId],
  );
  const byArchive = new Map();
  for (const t of txs.rows) {
    if (!byArchive.has(t.archiveId)) byArchive.set(t.archiveId, []);
    byArchive.get(t.archiveId).push(t);
  }
  return archives.rows.map((a) => ({ ...a, transactions: byArchive.get(a.id) || [] }));
}

/**
 * Undo an archive. Only the most recent round of an asset that has had no new activity since
 * (still hidden) can be restored; everything goes back exactly as it was.
 */
export async function restorePositionArchive(userId, archiveId) {
  if (!userId || !/^[0-9a-f-]{36}$/i.test(String(archiveId || ''))) throw new Error('Archive not found.');
  return withTransaction(async (client) => {
    const found = await client.query(
      `SELECT id, upper(symbol) AS symbol, base_qty::float8 AS "baseQty", base_avg_cost::float8 AS "baseAvgCost"
       FROM position_archives WHERE user_id = $1 AND id = $2 FOR UPDATE`,
      [userId, archiveId],
    );
    if (found.rowCount === 0) throw new Error('Archive not found.');
    const a = found.rows[0];
    // Compare in SQL: JS Dates drop microseconds, which made a round look newer than itself.
    const newer = await client.query(
      `SELECT 1 FROM position_archives o
       WHERE o.user_id = $1 AND upper(o.symbol) = $2 AND o.id <> $3
         AND o.archived_at > (SELECT archived_at FROM position_archives WHERE id = $3)
       LIMIT 1`,
      [userId, a.symbol, archiveId],
    );
    if (newer.rowCount > 0) throw new Error(`Only the latest archived ${a.symbol} round can be restored.`);
    const pos = await client.query(
      `SELECT archived_at AS "archivedAt" FROM portfolio_positions WHERE user_id = $1 AND upper(symbol) = $2 FOR UPDATE`,
      [userId, a.symbol],
    );
    if (pos.rowCount === 0 || !pos.rows[0].archivedAt) {
      throw new Error(`${a.symbol} has new activity since it was archived, so this round stays archived.`);
    }
    await client.query(
      `UPDATE portfolio_position_transactions SET archive_id = NULL WHERE user_id = $1 AND archive_id = $2`,
      [userId, archiveId],
    );
    await client.query(
      `UPDATE portfolio_positions
       SET qty = $3, purchase_price = $4, archived_at = NULL, updated_at = NOW()
       WHERE user_id = $1 AND upper(symbol) = $2`,
      [userId, a.symbol, a.baseQty, a.baseAvgCost],
    );
    await client.query(`DELETE FROM position_archives WHERE user_id = $1 AND id = $2`, [userId, archiveId]);
    return { ok: true, symbol: a.symbol };
  });
}
