import { ApiError } from '../lib/ApiError.js';
import { parseRecurringBuyInput, recurringBuyCashDelta } from '../lib/recurringBuy.js';
import { getRecurringPlanById, listRecurringPlans } from '../repositories/exchangeRepository.js';
import { deletePosition, getPositionHolding } from '../repositories/positionRepository.js';
import { createRecurringBuy, updateRecurringBuy } from '../repositories/recurringBuyRepository.js';
import { createTradeService } from './tradeService.js';

/**
 * Recurring buys for the external API: a plan is one BUY row holding the plan's running totals
 * (total quantity and total invested). Setting new totals overwrites the row; with a cash account,
 * only the difference in invested money moves in cash.
 */

function toApiPlan(row) {
  const totalQty = Number(row.qty);
  const totalInvested = Number(row.invested);
  return {
    id: row.id,
    symbol: row.symbol,
    name: row.name,
    startDate: row.txDate,
    totalQty,
    totalInvested,
    avgCostPerUnit: totalQty > 0 ? totalInvested / totalQty : 0,
  };
}

function hasValue(v) {
  return v !== undefined && v !== null && v !== '';
}

function isDryRun(body) {
  return body?.dryRun === true || body?.dryRun === 'true';
}

function todayUtc(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/** Factory so tests can inject fakes. */
export function createRecurringBuyService({
  listPlans = listRecurringPlans,
  getPlan = getRecurringPlanById,
  updatePlan = updateRecurringBuy,
  createPlan = createRecurringBuy,
  getHolding = getPositionHolding,
  removePosition = deletePosition,
  tradeService = createTradeService(),
} = {}) {
  async function list(userId, { symbol } = {}) {
    const sym = hasValue(symbol) ? String(symbol).trim().toUpperCase() : null;
    const rows = await listPlans(userId, sym);
    return { recurringBuys: rows.map(toApiPlan) };
  }

  /**
   * body: { totalQty, totalInvested, startDate?, name?, cashAccountId? }. Name and start date keep
   * their current values when left out.
   */
  async function setTotals(userId, id, body = {}) {
    const current = await getPlan(userId, id);
    if (!current) throw new ApiError('Recurring buy not found.', 404, { code: 'recurring_not_found' });
    if (!hasValue(body.totalQty) || !hasValue(body.totalInvested)) {
      throw new ApiError('totalQty and totalInvested are required.', 400, { code: 'invalid_input' });
    }

    let buy;
    try {
      buy = parseRecurringBuyInput({
        name: hasValue(body.name) ? body.name : current.name,
        txDate: hasValue(body.startDate) ? body.startDate : current.txDate,
        totalQty: body.totalQty,
        totalInvested: body.totalInvested,
        cashId: body.cashAccountId || null,
      });
    } catch (error) {
      throw new ApiError(error.message, 400, { code: 'invalid_input' });
    }

    const dryRun = isDryRun(body);
    if (!dryRun) {
      try {
        await updatePlan({ userId, transactionId: id, buy });
      } catch (error) {
        throwUpdateError(error);
      }
    }

    const before = toApiPlan(current);
    const after = toApiPlan({
      ...current,
      name: buy.name,
      txDate: buy.txDate,
      qty: buy.qty,
      invested: buy.totalInvested,
    });
    return {
      ok: true,
      dryRun,
      changed: before.name !== after.name || before.startDate !== after.startDate
        || Math.abs(before.totalQty - after.totalQty) > 1e-9 || Math.abs(before.totalInvested - after.totalInvested) > 1e-6,
      before,
      after,
      cashAccountId: buy.cashId,
      // Negative = money left the cash account. Only applied when cashAccountId is set.
      cashDelta: buy.cashId ? recurringBuyCashDelta(current.invested, buy.totalInvested) : 0,
    };
  }

  function throwUpdateError(error) {
    const message = error?.message || 'Could not update the recurring buy.';
    if (/not found/i.test(message) && !/cash/i.test(message)) {
      throw new ApiError(message, 404, { code: 'recurring_not_found' });
    }
    throw new ApiError(message, 400, { code: 'update_rejected' });
  }

  /**
   * Create a plan. body: { assetType: 'crypto'|'stock', symbol, name, totalQty, totalInvested,
   * startDate?, cashAccountId?, quoteCurrency?, dryRun? }. A new asset is added with a 0 holding.
   * With cashAccountId the full total invested is deducted.
   */
  async function create(userId, body = {}, { now = new Date() } = {}) {
    const assetType = String(body.assetType || '').trim().toLowerCase();
    if (assetType !== 'stock' && assetType !== 'crypto') {
      throw new ApiError('assetType must be "stock" or "crypto".', 400, { code: 'invalid_input' });
    }
    const symbol = String(body.symbol || '').trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9.\-]{0,19}$/.test(symbol)) {
      throw new ApiError('symbol is required (e.g. "BTC" or "QQQM").', 400, { code: 'invalid_input' });
    }
    if (!hasValue(body.totalQty) || !hasValue(body.totalInvested)) {
      throw new ApiError('totalQty and totalInvested are required.', 400, { code: 'invalid_input' });
    }
    const quoteCurrency = hasValue(body.quoteCurrency) ? String(body.quoteCurrency).trim().toUpperCase() : null;
    if (quoteCurrency && (assetType !== 'crypto' || !['USDT', 'USDC'].includes(quoteCurrency))) {
      throw new ApiError('quoteCurrency must be USDT or USDC (crypto only).', 400, { code: 'invalid_input' });
    }
    let buy;
    try {
      buy = parseRecurringBuyInput({
        name: body.name,
        txDate: hasValue(body.startDate) ? body.startDate : todayUtc(now),
        totalQty: body.totalQty,
        totalInvested: body.totalInvested,
        cashId: body.cashAccountId || null,
      });
    } catch (error) {
      throw new ApiError(error.message, 400, { code: 'invalid_input' });
    }
    if (Date.parse(`${buy.txDate}T00:00:00Z`) > now.getTime() + 24 * 3600 * 1000) {
      throw new ApiError('startDate cannot be in the future.', 400, { code: 'invalid_input' });
    }

    const holding = await getHolding(userId, symbol);
    if (holding && /crypto/i.test(String(holding.category || '')) !== (assetType === 'crypto')) {
      throw new ApiError(`${symbol} is held as ${assetType === 'crypto' ? 'a stock' : 'crypto'}, not ${assetType}.`, 400, { code: 'asset_type_mismatch' });
    }
    const existing = (holding ? await listPlans(userId, symbol) : [])
      .find((p) => String(p.name || '').trim().toLowerCase() === buy.name.toLowerCase());
    if (existing) {
      throw new ApiError(`A recurring buy named "${existing.name}" already exists for ${symbol}. Update it instead.`, 409, {
        code: 'recurring_exists',
        details: { id: existing.id },
      });
    }

    const plan = toApiPlan({ id: null, symbol, name: buy.name, txDate: buy.txDate, qty: buy.qty, invested: buy.totalInvested });
    const result = {
      ok: true,
      dryRun: isDryRun(body),
      assetCreated: false,
      plan,
      cashAccountId: buy.cashId,
      cashDelta: buy.cashId ? recurringBuyCashDelta(0, buy.totalInvested) : 0,
    };
    if (result.dryRun) {
      result.assetCreated = !holding; // would be created
      return result;
    }

    result.assetCreated = await tradeService.ensureAsset(userId, { assetType, symbol, quoteCurrency });
    try {
      const created = await createPlan({ userId, symbol, buy });
      plan.id = created.id;
    } catch (error) {
      if (result.assetCreated) await removePosition(userId, symbol).catch(() => {});
      throw new ApiError(error?.message || 'Could not create the recurring buy.', 400, { code: 'create_rejected' });
    }
    return result;
  }

  return { list, setTotals, create };
}
