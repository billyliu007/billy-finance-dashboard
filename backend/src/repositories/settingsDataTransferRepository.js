import { query, withTransaction } from '../db/client.js';

/** Backup export / "replace all" restore of a user's data (Settings → Data). */

export async function listScenarioPlanningExportRows(userId) {
  const uid = String(userId ?? '').trim();
  if (!uid) throw new Error('Missing user id.');
  const [scenarioRes, targetRes, purchaseRes, saleRes] = await Promise.all([
    query(
      `SELECT id, name, is_active AS "isActive",
              to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "createdAtUtc",
              to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "updatedAtUtc"
       FROM whatif_scenarios
       WHERE user_id = $1
       ORDER BY is_active DESC, updated_at DESC, created_at DESC`,
      [uid],
    ),
    query(
      `SELECT scenario_id AS "scenarioId", symbol,
              target_price::float8 AS "targetPrice",
              COALESCE(target_price_2, 0)::float8 AS "targetPrice2",
              COALESCE(NULLIF(TRIM(currency), ''), NULL) AS currency
       FROM whatif_target_prices
       WHERE scenario_id IN (SELECT id FROM whatif_scenarios WHERE user_id = $1)
       ORDER BY scenario_id ASC, symbol ASC`,
      [uid],
    ),
    query(
      `SELECT scenario_id AS "scenarioId", symbol,
              qty::float8 AS qty,
              buy_price::float8 AS "buyPrice",
              COALESCE(NULLIF(TRIM(currency), ''), NULL) AS currency,
              NULLIF(TRIM(comment_text), '') AS comment
       FROM whatif_hypothetical_purchases
       WHERE scenario_id IN (SELECT id FROM whatif_scenarios WHERE user_id = $1)
       ORDER BY scenario_id ASC, created_at ASC`,
      [uid],
    ),
    query(
      `SELECT scenario_id AS "scenarioId", symbol,
              qty::float8 AS qty,
              sell_price::float8 AS "sellPrice",
              fee_flat::float8 AS "feeFlat",
              COALESCE(NULLIF(TRIM(currency), ''), NULL) AS currency,
              NULLIF(TRIM(comment_text), '') AS comment
       FROM whatif_hypothetical_sales
       WHERE scenario_id IN (SELECT id FROM whatif_scenarios WHERE user_id = $1)
       ORDER BY scenario_id ASC, created_at ASC`,
      [uid],
    ),
  ]);
  const map = new Map(
    scenarioRes.rows.map((row) => [
      row.id,
      {
        id: row.id,
        name: row.name,
        isActive: Boolean(row.isActive),
        createdAtUtc: row.createdAtUtc,
        updatedAtUtc: row.updatedAtUtc,
        targetPrices: [],
        hypotheticalPurchases: [],
        hypotheticalSales: [],
      },
    ]),
  );
  for (const row of targetRes.rows) {
    const scenario = map.get(row.scenarioId);
    if (!scenario) continue;
    scenario.targetPrices.push({
      symbol: String(row.symbol || '').toUpperCase(),
      targetPrice: Number(row.targetPrice ?? 0),
      targetPrice2: Number(row.targetPrice2 ?? 0),
      currency: row.currency == null ? null : String(row.currency).toUpperCase(),
    });
  }
  for (const row of purchaseRes.rows) {
    const scenario = map.get(row.scenarioId);
    if (!scenario) continue;
    scenario.hypotheticalPurchases.push({
      symbol: String(row.symbol || '').toUpperCase(),
      qty: Number(row.qty ?? 0),
      buyPrice: Number(row.buyPrice ?? 0),
      currency: row.currency == null ? null : String(row.currency).toUpperCase(),
      comment: row.comment ?? null,
    });
  }
  for (const row of saleRes.rows) {
    const scenario = map.get(row.scenarioId);
    if (!scenario) continue;
    scenario.hypotheticalSales.push({
      symbol: String(row.symbol || '').toUpperCase(),
      qty: Number(row.qty ?? 0),
      sellPrice: Number(row.sellPrice ?? 0),
      feeFlat: row.feeFlat == null ? null : Number(row.feeFlat),
      currency: row.currency == null ? null : String(row.currency).toUpperCase(),
      comment: row.comment ?? null,
    });
  }
  return Array.from(map.values());
}

/**
 * Delete all of the user's data and insert the rows built by buildReplaceAllRows, in one
 * transaction. Rows must already carry their new ids and remapped references.
 */
export async function replaceAllUserData(uid, rows) {
  await withTransaction(async (client) => {
    await client.query(`DELETE FROM whatif_target_prices WHERE scenario_id IN (SELECT id FROM whatif_scenarios WHERE user_id = $1)`, [uid]);
    await client.query(`DELETE FROM whatif_hypothetical_purchases WHERE scenario_id IN (SELECT id FROM whatif_scenarios WHERE user_id = $1)`, [uid]);
    await client.query(`DELETE FROM whatif_hypothetical_sales WHERE scenario_id IN (SELECT id FROM whatif_scenarios WHERE user_id = $1)`, [uid]);
    await client.query(`DELETE FROM whatif_scenarios WHERE user_id = $1`, [uid]);
    await client.query(`DELETE FROM portfolio_position_transactions WHERE user_id = $1`, [uid]);
    await client.query(`DELETE FROM portfolio_positions WHERE user_id = $1`, [uid]);
    await client.query(`DELETE FROM position_archives WHERE user_id = $1`, [uid]);
    await client.query(`DELETE FROM cash WHERE user_id = $1`, [uid]);
    await client.query(`DELETE FROM networth_history WHERE user_id = $1`, [uid]);


    if (rows.holdings.length > 0) {
      await client.query(
        `INSERT INTO portfolio_positions (user_id, symbol, category, currency, qty, purchase_price, market_provider, market_instrument_id, archived_at)
         SELECT $1, upper(x.symbol), x.category, upper(coalesce(x.currency, 'USD')), x.qty, x."purchasePrice", x."marketProvider", x."marketInstrumentId",
                (x."archivedAt")::timestamptz
         FROM jsonb_to_recordset($2::jsonb) AS x(symbol text, category text, currency text, qty float8, "purchasePrice" float8, "marketProvider" text, "marketInstrumentId" text, "archivedAt" text)`,
        [uid, JSON.stringify(rows.holdings)],
      );
    }

    if (rows.cash.length > 0) {
      await client.query(
        `INSERT INTO cash (id, user_id, currency, name, balance)
         SELECT (x.id)::uuid, $1, upper(x.currency), x.name, x.balance
         FROM jsonb_to_recordset($2::jsonb) AS x(id text, currency text, name text, balance float8)`,
        [uid, JSON.stringify(rows.cash)],
      );
    }

    if (rows.positionArchives.length > 0) {
      await client.query(
        `INSERT INTO position_archives (id, user_id, symbol, category, currency, base_qty, base_avg_cost, archived_at)
         SELECT (x.id)::uuid, $1, upper(x.symbol), x.category, upper(x.currency), x."baseQty", x."baseAvgCost", (x."archivedAt")::timestamptz
         FROM jsonb_to_recordset($2::jsonb) AS x(id text, symbol text, category text, currency text, "baseQty" float8, "baseAvgCost" float8, "archivedAt" text)`,
        [uid, JSON.stringify(rows.positionArchives)],
      );
    }

    if (rows.transactions.length > 0) {
      await client.query(
        `INSERT INTO portfolio_position_transactions (
          user_id, symbol, type, affects_holdings, tx_date, qty, avg_cost_per_unit, fee_flat_total, deduct_cash_id, credit_cash_id, cost_basis_per_unit, notes, is_recurring, archive_id
        )
         SELECT $1, upper(x.symbol), upper(x.type), coalesce(x."affectsHoldings", TRUE), (x."txDate")::date, x.qty, x."avgCostPerUnit", x."feeFlat",
                (x."deductCashId")::uuid, (x."creditCashId")::uuid, x."costBasisPerUnit", x.notes, coalesce(x."isRecurring", FALSE), (x."archiveId")::uuid
         FROM jsonb_to_recordset($2::jsonb) AS x(
           symbol text, type text, "affectsHoldings" boolean, "txDate" text, qty float8, "avgCostPerUnit" float8, "feeFlat" float8, "deductCashId" text, "creditCashId" text, "costBasisPerUnit" float8, notes text, "isRecurring" boolean, "archiveId" text
         )`,
        [uid, JSON.stringify(rows.transactions)],
      );
    }

    if (rows.netWorthHistory.length > 0) {
      await client.query(
        `INSERT INTO networth_history (user_id, date_utc, recorded_at_utc, source, total_cny, total_usd, quality_status, computed_at)
         SELECT $1, (x.date)::date, x."recordedAtUtc"::timestamptz, 'imported', x."netWorthCny", x."netWorthUsd", 'full', NOW()
         FROM jsonb_to_recordset($2::jsonb) AS x(date text, "recordedAtUtc" text, "netWorthCny" float8, "netWorthUsd" float8)`,
        [uid, JSON.stringify(rows.netWorthHistory)],
      );
    }

    if (rows.scenarios.length > 0) {
      await client.query(
        `INSERT INTO whatif_scenarios (id, user_id, name, is_active)
         SELECT (x.id)::uuid, $1, x.name, x."isActive"
         FROM jsonb_to_recordset($2::jsonb) AS x(id text, name text, "isActive" boolean)`,
        [uid, JSON.stringify(rows.scenarios)],
      );
    }

    if (rows.targetPrices.length > 0) {
      await client.query(
        `INSERT INTO whatif_target_prices (scenario_id, symbol, target_price, target_price_2, currency)
         SELECT (x."scenarioId")::uuid, upper(x.symbol), x."targetPrice", x."targetPrice2", x.currency
         FROM jsonb_to_recordset($1::jsonb) AS x("scenarioId" text, symbol text, "targetPrice" float8, "targetPrice2" float8, currency text)`,
        [JSON.stringify(rows.targetPrices)],
      );
    }
    if (rows.hypotheticalPurchases.length > 0) {
      await client.query(
        `INSERT INTO whatif_hypothetical_purchases (scenario_id, symbol, qty, buy_price, currency, comment_text)
         SELECT (x."scenarioId")::uuid, upper(x.symbol), x.qty, x."buyPrice", x.currency, x.comment
         FROM jsonb_to_recordset($1::jsonb) AS x("scenarioId" text, symbol text, qty float8, "buyPrice" float8, currency text, comment text)`,
        [JSON.stringify(rows.hypotheticalPurchases)],
      );
    }
    if (rows.hypotheticalSales.length > 0) {
      await client.query(
        `INSERT INTO whatif_hypothetical_sales (scenario_id, symbol, qty, sell_price, fee_flat, currency, comment_text)
         SELECT (x."scenarioId")::uuid, upper(x.symbol), x.qty, x."sellPrice", x."feeFlat", x.currency, x.comment
         FROM jsonb_to_recordset($1::jsonb) AS x("scenarioId" text, symbol text, qty float8, "sellPrice" float8, "feeFlat" float8, currency text, comment text)`,
        [JSON.stringify(rows.hypotheticalSales)],
      );
    }
  });
}
