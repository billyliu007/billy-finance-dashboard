import { normalizeCurrencyCode } from '../lib/number.js';
import { findCashById, transferCashBetweenAccounts } from '../repositories/financeRepository.js';
import { getLiveFxRates } from './marketDataService.js';

/** Live cross rate: multiply an amount in `fromCurrency` by this to get `toCurrency`. */
export async function getCrossFxRate(fromCurrency, toCurrency) {
  const from = normalizeCurrencyCode(fromCurrency);
  const to = normalizeCurrencyCode(toCurrency);
  const rate = from === to ? 1 : crossRate(await getLiveFxRates([from, to]), from, to);
  return { rate, from, to };
}

/** @param {Record<string, number>} usdPerUnit USD per 1 unit of each currency */
export function crossRate(usdPerUnit, from, to) {
  const rate = usdPerUnit[from] / usdPerUnit[to];
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

function roundMoney(n, decimals = 8) {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

/**
 * @param {string} userId
 * @param {{ fromCashId: string, toCashId: string, amount: number, fxRateOverride?: number | null }} input
 */
export async function runCashTransfer(userId, { fromCashId, toCashId, amount, fxRateOverride }) {
  const fromAcct = await findCashById(userId, fromCashId);
  const toAcct = await findCashById(userId, toCashId);
  if (!fromAcct) {
    throw new Error('Source cash account not found.');
  }
  if (!toAcct) {
    throw new Error('Destination cash account not found.');
  }
  if (String(fromAcct.id) === String(toAcct.id)) {
    throw new Error('Cannot transfer to the same account.');
  }

  const amountFrom = Number(amount);
  if (!Number.isFinite(amountFrom) || amountFrom <= 0) {
    throw new Error('Transfer amount must be a positive number.');
  }

  let rate = fxRateOverride == null ? null : Number(fxRateOverride);
  if (rate != null && (!Number.isFinite(rate) || rate <= 0)) {
    throw new Error('Exchange rate override must be a positive number.');
  }

  if (rate == null) {
    const { rate: live } = await getCrossFxRate(fromAcct.currency, toAcct.currency);
    if (live == null || !Number.isFinite(live) || live <= 0) {
      throw new Error(
        'Could not load a live exchange rate for this currency pair. Enter a manual rate below.',
      );
    }
    rate = live;
  }

  const amountTo = roundMoney(amountFrom * rate, 8);

  await transferCashBetweenAccounts(userId, String(fromAcct.id), String(toAcct.id), amountFrom, amountTo);

  return {
    appliedRate: rate,
    amountDebited: amountFrom,
    amountCredited: amountTo,
    fromCurrency: String(fromAcct.currency || '').toUpperCase(),
    toCurrency: String(toAcct.currency || '').toUpperCase(),
  };
}
