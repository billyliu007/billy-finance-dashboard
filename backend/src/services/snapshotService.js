import { buildNetWorthPayload } from './netWorthService.js';
import {
  listCashComponents,
  listNetWorthHistory,
  listPortfolioPositions,
  listPositionTransactionAggregates,
  upsertDailyFxRateSet,
  upsertNetWorthSnapshot,
} from '../repositories/financeRepository.js';
import { listUsersForSnapshots } from '../repositories/userRepository.js';
import {
  getCryptoQuoteMapForPositions,
  getStockQuoteMapForPositions,
} from './marketDataService.js';
import { applyTransactionAggregatesToPositions } from './dashboardService.js';
import { fetchFxRatesWithFallback } from '../lib/fx.js';

function todayUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

function hasMeaningfulHoldings(cashComponents, positions) {
  const cash = (cashComponents || []).some((c) => Number(c?.balance) !== 0);
  const pos = (positions || []).some((p) => Number(p?.qty) > 0);
  return cash || pos;
}

export async function runDailySnapshots({ dateUtc = todayUtcDate() } = {}) {
  const users = await listUsersForSnapshots();
  const results = [];

  // 1. Fetch all user data in parallel (or batches if very large)
  // For now, doing all users to get a complete set of symbols/currencies
  const allUserData = await Promise.all(
    users.map(async (user) => {
      try {
        const [cashComponents, positions, history, txAggRows] = await Promise.all([
          listCashComponents(user.id),
          listPortfolioPositions(user.id),
          listNetWorthHistory(user.id),
          listPositionTransactionAggregates(user.id),
        ]);
        const effectivePositions = applyTransactionAggregatesToPositions(positions, txAggRows);
        return { user, cashComponents, positions: effectivePositions, history };
      } catch (err) {
        results.push({ userId: user.id, status: 'error', message: `failed to load user data: ${err.message}` });
        return null;
      }
    })
  );

  const activeUserData = allUserData.filter(Boolean);

  // 2. Fetch market data once for everyone (FX covers every supported currency, incl. the CNY pivot).
  const allPositions = activeUserData.flatMap((d) => d.positions);
  const [stockQuotes, cryptoQuotes, { rates: fxRates, providersUsed }] = await Promise.all([
    getStockQuoteMapForPositions(allPositions),
    getCryptoQuoteMapForPositions(allPositions),
    fetchFxRatesWithFallback(),
  ]);

  const fxRateSetId = await upsertDailyFxRateSet({ dateUtc, provider: providersUsed.join('+'), rates: fxRates });

  // 3. Process each user using the shared market data.
  // Snapshots are canonical USD + CNY (same math for every user). User display base currency is ignored here.
  // Multi-currency FX used for valuation is stored once per day in fx_daily_rates (fxRateSetId).
  const usdPerCny = fxRates.CNY ?? null;
  const cnyFromUsd = (usdTotal) => {
    if (!Number.isFinite(usdTotal) || usdPerCny == null) return null;
    return usdTotal / usdPerCny;
  };

  for (const { user, cashComponents, positions, history } of activeUserData) {
    try {
      const payload = buildNetWorthPayload({
        cashComponents,
        positions,
        history,
        stockQuotes,
        cryptoQuotes,
        fxRatesOverride: fxRates,
        baseCurrency: 'USD',
      });

      const totalNetWorthUsd = payload.overview.totalNetWorth;
      const finalTotalUsd = Number.isFinite(totalNetWorthUsd) ? totalNetWorthUsd : null;
      const finalTotalCny = finalTotalUsd != null ? cnyFromUsd(finalTotalUsd) : null;

      const holdings = hasMeaningfulHoldings(cashComponents, positions);
      if (
        holdings
        && (finalTotalUsd == null || !Number.isFinite(finalTotalUsd) || Math.abs(finalTotalUsd) < 1e-9)
      ) {
        results.push({
          userId: user.id,
          status: 'skipped',
          message: 'Net worth computed as zero while holdings exist. Snapshot not written.',
        });
        continue;
      }

      const missingCnyRate = finalTotalCny == null || !Number.isFinite(finalTotalCny);
      const qualityStatus =
        payload.overview.missingInputs.length > 0 || missingCnyRate ? 'partial' : 'full';

      await upsertNetWorthSnapshot({
        userId: user.id,
        dateUtc,
        totalCny: Number.isFinite(finalTotalCny) ? finalTotalCny : null,
        totalUsd: finalTotalUsd,
        fxRateSetId,
        qualityStatus,
      });

      results.push({ userId: user.id, status: 'ok' });
    } catch (error) {
      results.push({ userId: user.id, status: 'error', message: error?.message || 'snapshot logic failed' });
    }
  }

  return results;
}
