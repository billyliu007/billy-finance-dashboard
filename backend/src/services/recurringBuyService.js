import { ApiError } from '../lib/ApiError.js';
import { parseRecurringBuyInput, recurringBuyCashDelta } from '../lib/recurringBuy.js';
import { getRecurringPlanById, listRecurringPlans } from '../repositories/exchangeRepository.js';
import { updateRecurringBuy } from '../repositories/portfolioRepository.js';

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

/** Factory so tests can inject fakes. */
export function createRecurringBuyService({
  listPlans = listRecurringPlans,
  getPlan = getRecurringPlanById,
  updatePlan = updateRecurringBuy,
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

    try {
      await updatePlan({ userId, transactionId: id, buy });
    } catch (error) {
      const message = error?.message || 'Could not update the recurring buy.';
      if (/not found/i.test(message) && !/cash/i.test(message)) {
        throw new ApiError(message, 404, { code: 'recurring_not_found' });
      }
      throw new ApiError(message, 400, { code: 'update_rejected' });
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
      before,
      after,
      cashAccountId: buy.cashId,
      // Negative = money left the cash account. Only applied when cashAccountId is set.
      cashDelta: buy.cashId ? recurringBuyCashDelta(current.invested, buy.totalInvested) : 0,
    };
  }

  return { list, setTotals };
}
