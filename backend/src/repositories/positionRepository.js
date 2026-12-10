import { query, withTransaction } from '../db/client.js';
import { findCoinbaseProduct, findCoinbaseQuoteCurrenciesByIds } from './marketReferenceRepository.js';

/** Portfolio positions (one row per held symbol). */

/**
 * List portfolio positions for a user (symbol as name).
 * @param {string} userId
 * @returns {Promise<object[]>}
 */
export async function listPortfolioPositions(userId) {
  const result = await query(
    `SELECT symbol,
            symbol AS name,
            category,
            COALESCE(NULLIF(TRIM(currency), ''), 'USD') AS currency,
            qty::float8 AS qty,
            purchase_price::float8 AS "purchasePrice",
            market_provider AS "marketProvider",
            market_instrument_id AS "marketInstrumentId",
            archived_at AS "archivedAt"
     FROM portfolio_positions
     WHERE user_id = $1
     ORDER BY symbol ASC`,
    [userId],
  );
  return result.rows;
}

export async function replacePortfolioPositions(userId, positions) {
  const cryptoInstrumentIds = [
    ...new Set(
      (positions || [])
        .filter((item) => /crypto/i.test(String(item.category || '')) && item.marketInstrumentId)
        .map((item) => String(item.marketInstrumentId).trim().toUpperCase()),
    ),
  ];
  const quoteCurrencyByProductId = await findCoinbaseQuoteCurrenciesByIds(cryptoInstrumentIds);

  await withTransaction(async (client) => {
    await client.query(`DELETE FROM portfolio_positions WHERE user_id = $1`, [userId]);
    for (const item of positions) {
      let currency = item.currency && String(item.currency).trim() ? String(item.currency).trim().toUpperCase() : null;
      if (!currency) {
        const cat = String(item.category || '').trim();
        if (cat === 'US Stock Assets' || /stock/i.test(cat)) {
          currency = 'USD';
        } else if (/crypto/i.test(cat) && item.marketInstrumentId) {
          const productId = String(item.marketInstrumentId).trim().toUpperCase();
          currency = quoteCurrencyByProductId.get(productId) || 'USD';
        } else {
          currency = 'USD';
        }
      }
      await client.query(
        `INSERT INTO portfolio_positions (user_id, symbol, category, currency, qty, purchase_price, market_provider, market_instrument_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          userId,
          String(item.symbol || '').toUpperCase(),
          item.category || 'US Stock Assets',
          currency,
          Number(item.qty || 0),
          Number(item.purchasePrice || 0),
          item.marketProvider || null,
          item.marketInstrumentId || null,
        ],
      );
    }
  });
}

export async function createCryptoPositionFromCoinbaseProduct({ userId, productId, qty, avgCostPerUnit }) {
  const resolvedUserId = String(userId || '').trim();
  const resolvedQty = Number(qty);
  const resolvedCost = Number(avgCostPerUnit);
  if (!resolvedUserId) {
    throw new Error('Missing user id.');
  }
  if (!Number.isFinite(resolvedQty) || resolvedQty <= 0) {
    if (resolvedQty === 0) {
      // Allow placeholder positions with 0 initial quantity (e.g. for importing realized history).
    } else {
      throw new Error('Quantity must be 0 or greater.');
    }
  }
  if (!Number.isFinite(resolvedCost) || resolvedCost < 0) {
    throw new Error('Average cost per unit must be 0 or greater.');
  }

  const product = await findCoinbaseProduct(productId);
  if (!product) {
    throw new Error('Selected Coinbase product was not found.');
  }
  if (product.quoteCurrency !== 'USDC' && product.quoteCurrency !== 'USDT') {
    throw new Error('Selected Coinbase product must be quoted in USDC or USDT.');
  }

  const symbol = String(product.baseCurrency || '').trim().toUpperCase();
  if (!symbol) {
    throw new Error('Selected Coinbase product is missing base currency.');
  }

  await withTransaction(async (client) => {
    const existing = await client.query(
      `SELECT archived_at AS "archivedAt"
       FROM portfolio_positions
       WHERE user_id = $1 AND symbol = $2`,
      [resolvedUserId, symbol],
    );
    if (existing.rowCount > 0) {
      if (!existing.rows[0].archivedAt) throw new Error(`Position already exists for ${symbol}.`);
      // Archived asset: start a fresh holding on the same row (its archived rounds stay sealed).
      await client.query(
        `UPDATE portfolio_positions
         SET category = 'Crypto Assets', currency = $3, qty = $4, purchase_price = $5, market_provider = 'coinbase',
             market_instrument_id = $6, archived_at = NULL, updated_at = NOW()
         WHERE user_id = $1 AND symbol = $2`,
        [resolvedUserId, symbol, (product.quoteCurrency || 'USD').toUpperCase(), resolvedQty, resolvedCost, product.productId],
      );
      return;
    }

    await client.query(
      `INSERT INTO portfolio_positions (
        user_id,
        symbol,
        category,
        currency,
        qty,
        purchase_price,
        market_provider,
        market_instrument_id
      )
      VALUES ($1, $2, 'Crypto Assets', $3, $4, $5, 'coinbase', $6)`,
      [resolvedUserId, symbol, (product.quoteCurrency || 'USD').toUpperCase(), resolvedQty, resolvedCost, product.productId],
    );
  });

  return { symbol, product };
}

export async function createStockPositionFromSymbol({ userId, symbol, qty, avgCostPerUnit }) {
  const resolvedUserId = String(userId || '').trim();
  const normalizedSymbol = String(symbol || '').trim().toUpperCase();
  const resolvedQty = Number(qty);
  const resolvedCost = Number(avgCostPerUnit);

  if (!resolvedUserId) {
    throw new Error('Missing user id.');
  }
  if (!normalizedSymbol) {
    throw new Error('Stock symbol is required.');
  }
  if (!Number.isFinite(resolvedQty) || resolvedQty <= 0) {
    if (resolvedQty === 0) {
      // Allow placeholder positions with 0 initial quantity (e.g. for importing realized history).
    } else {
      throw new Error('Quantity must be 0 or greater.');
    }
  }
  if (!Number.isFinite(resolvedCost) || resolvedCost < 0) {
    throw new Error('Average cost per unit must be 0 or greater.');
  }

  await withTransaction(async (client) => {
    const existing = await client.query(
      `SELECT archived_at AS "archivedAt"
       FROM portfolio_positions
       WHERE user_id = $1 AND symbol = $2`,
      [resolvedUserId, normalizedSymbol],
    );
    if (existing.rowCount > 0) {
      if (!existing.rows[0].archivedAt) throw new Error(`Position already exists for ${normalizedSymbol}.`);
      // Archived asset: start a fresh holding on the same row (its archived rounds stay sealed).
      await client.query(
        `UPDATE portfolio_positions
         SET qty = $3, purchase_price = $4, archived_at = NULL, updated_at = NOW()
         WHERE user_id = $1 AND symbol = $2`,
        [resolvedUserId, normalizedSymbol, resolvedQty, resolvedCost],
      );
      return;
    }

    await client.query(
      `INSERT INTO portfolio_positions (
        user_id,
        symbol,
        category,
        currency,
        qty,
        purchase_price,
        market_provider,
        market_instrument_id
      )
      VALUES ($1, $2, 'US Stock Assets', 'USD', $3, $4, NULL, NULL)`,
      [resolvedUserId, normalizedSymbol, resolvedQty, resolvedCost],
    );
  });

  return { symbol: normalizedSymbol };
}

export async function updatePosition({ userId, symbol, qty, avgCostPerUnit }) {
  const resolvedUserId = String(userId || '').trim();
  const normalizedSymbol = String(symbol || '').trim().toUpperCase();
  const resolvedQty = Number(qty);
  const resolvedCost = Number(avgCostPerUnit);

  if (!resolvedUserId || !normalizedSymbol) {
    throw new Error('User id and symbol are required.');
  }
  if (!Number.isFinite(resolvedQty) || resolvedQty <= 0) {
    if (resolvedQty === 0) {
      // Allow placeholder positions with 0 initial quantity (e.g. for importing realized history).
    } else {
      throw new Error('Quantity must be 0 or greater.');
    }
  }
  if (!Number.isFinite(resolvedCost) || resolvedCost < 0) {
    throw new Error('Average cost per unit must be 0 or greater.');
  }

  const result = await query(
    `UPDATE portfolio_positions
     SET qty = $3, purchase_price = $4, updated_at = NOW()
     WHERE user_id = $1 AND symbol = $2
     RETURNING symbol`,
    [resolvedUserId, normalizedSymbol, resolvedQty, resolvedCost],
  );
  if (result.rowCount === 0) {
    throw new Error(`Position not found for ${normalizedSymbol}.`);
  }
  return { symbol: normalizedSymbol };
}

export async function deletePosition(userId, symbol) {
  const resolvedUserId = String(userId || '').trim();
  const normalizedSymbol = String(symbol || '').trim().toUpperCase();
  if (!resolvedUserId || !normalizedSymbol) {
    throw new Error('User id and symbol are required.');
  }

  return withTransaction(async (client) => {
    const deletedTx = await client.query(
      `DELETE FROM portfolio_position_transactions
       WHERE user_id = $1 AND upper(symbol) = $2 AND archive_id IS NULL
       RETURNING id`,
      [resolvedUserId, normalizedSymbol],
    );

    // Archived rounds survive deleting the current holding: keep the row hidden so their realized
    // P/L still counts.
    const archives = await client.query(
      `SELECT 1 FROM position_archives WHERE user_id = $1 AND upper(symbol) = $2 LIMIT 1`,
      [resolvedUserId, normalizedSymbol],
    );
    if (archives.rowCount > 0) {
      const hidden = await client.query(
        `UPDATE portfolio_positions
         SET qty = 0, purchase_price = 0, archived_at = COALESCE(archived_at, NOW()), updated_at = NOW()
         WHERE user_id = $1 AND symbol = $2
         RETURNING symbol`,
        [resolvedUserId, normalizedSymbol],
      );
      if (hidden.rowCount === 0) throw new Error(`Position not found for ${normalizedSymbol}.`);
      return { symbol: normalizedSymbol, deletedTransactions: deletedTx.rowCount, keptArchives: true };
    }

    const deletedPos = await client.query(
      `DELETE FROM portfolio_positions
       WHERE user_id = $1 AND symbol = $2
       RETURNING symbol`,
      [resolvedUserId, normalizedSymbol],
    );

    if (deletedPos.rowCount === 0) {
      throw new Error(`Position not found for ${normalizedSymbol}.`);
    }

    return { symbol: normalizedSymbol, deletedTransactions: deletedTx.rowCount };
  });
}

/**
 * Current holding for one position (base qty plus BUY minus SELL transactions that affect
 * holdings), using the same math as createPositionTransaction. Null if the position doesn't exist.
 * @returns {Promise<{ symbol: string, category: string, currency: string, qty: number, avgCost: number } | null>}
 */
export async function getPositionHolding(userId, symbol) {
  const resolvedUserId = String(userId || '').trim();
  const sym = String(symbol || '').trim().toUpperCase();
  if (!resolvedUserId || !sym) return null;
  const result = await query(
    `SELECT p.symbol,
            p.category,
            upper(p.currency) AS currency,
            p.qty::float8 AS "baseQty",
            p.purchase_price::float8 AS "baseAvg",
            COALESCE(t."buyQty", 0) AS "buyQty",
            COALESCE(t."buyCost", 0) AS "buyCost",
            COALESCE(t."sellQty", 0) AS "sellQty",
            COALESCE(t."sellCost", 0) AS "sellCost"
     FROM portfolio_positions p
     LEFT JOIN LATERAL (
       SELECT
         SUM(CASE WHEN affects_holdings = TRUE AND archive_id IS NULL AND type = 'BUY' THEN qty ELSE 0 END)::float8 AS "buyQty",
         SUM(CASE WHEN affects_holdings = TRUE AND archive_id IS NULL AND type = 'BUY' THEN qty * avg_cost_per_unit ELSE 0 END)::float8 AS "buyCost",
         SUM(CASE WHEN affects_holdings = TRUE AND archive_id IS NULL AND type = 'SELL' THEN qty ELSE 0 END)::float8 AS "sellQty",
         SUM(CASE WHEN affects_holdings = TRUE AND archive_id IS NULL AND type = 'SELL' THEN qty * cost_basis_per_unit ELSE 0 END)::float8 AS "sellCost"
       FROM portfolio_position_transactions
       WHERE user_id = p.user_id AND upper(symbol) = upper(p.symbol)
     ) t ON TRUE
     WHERE p.user_id = $1 AND upper(p.symbol) = $2`,
    [resolvedUserId, sym],
  );
  const row = result.rows[0];
  if (!row) return null;
  const baseQty = Number(row.baseQty) || 0;
  const qty = baseQty + Number(row.buyQty) - Number(row.sellQty);
  const cost = baseQty * (Number(row.baseAvg) || 0) + Number(row.buyCost) - Number(row.sellCost);
  return {
    symbol: String(row.symbol).toUpperCase(),
    category: row.category,
    currency: row.currency,
    qty,
    avgCost: qty > 0 ? cost / qty : 0,
  };
}
