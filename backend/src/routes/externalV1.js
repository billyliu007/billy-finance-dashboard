import { Router } from 'express';
import { asyncHandler } from '../lib/asyncHandler.js';
import { ApiError } from '../lib/ApiError.js';
import { rethrowAsBadRequest } from '../lib/mapRouteErrors.js';
import { requireAuth } from '../middleware/requireAuth.js';
import {
  listHistoricalSaleTransactions,
  listPositionTransactions,
  listWhatIfHypotheticalPurchases,
  listWhatIfHypotheticalSales,
  listWhatIfTargetPrices,
  filterExpectedPriceTargetsForExternalApi,
  mapTargetPricesToExpectedPrices,
  resolveWhatIfScenarioForPlanLookup,
} from '../repositories/financeRepository.js';
import { listCashComponents } from '../repositories/cashRepository.js';
import { listNetWorthHistory } from '../repositories/netWorthHistoryRepository.js';
import { resolveDashboardPayload } from '../services/dashboardService.js';
import { buildCashUsdDetailForApi } from '../services/netWorthService.js';
import { getLiveFxRates } from '../services/marketDataService.js';
import { resolveProfitabilityPayload, normalizeTradingSymbolParam } from '../services/profitabilityService.js';
import { parseIncludeHistoricalSellsQuery } from '../lib/externalV1Query.js';
import { createTradeService } from '../services/tradeService.js';
import { createRecurringBuyService } from '../services/recurringBuyService.js';

const router = Router();
router.use(requireAuth);
const trades = createTradeService();
const recurringBuys = createRecurringBuyService({ tradeService: trades });

/**
 * Record a stock or crypto buy/sell. See docs/EXTERNAL_API_V1.md ("Record a trade").
 */
router.post(
  '/me/trades',
  asyncHandler(async (req, res) => {
    const result = await trades.recordTrade(req.auth.user.userId, req.body || {});
    return res.status(201).json(result);
  }),
);

/**
 * Recurring buys (one row per plan with running totals). See docs/EXTERNAL_API_V1.md.
 */
router.get(
  '/me/recurring-buys',
  asyncHandler(async (req, res) => {
    res.json(await recurringBuys.list(req.auth.user.userId, { symbol: req.query?.symbol }));
  }),
);

router.post(
  '/me/recurring-buys',
  asyncHandler(async (req, res) => {
    const result = await recurringBuys.create(req.auth.user.userId, req.body || {});
    res.status(result.dryRun ? 200 : 201).json(result);
  }),
);

router.patch(
  '/me/recurring-buys/:id',
  asyncHandler(async (req, res) => {
    res.json(await recurringBuys.setTotals(req.auth.user.userId, req.params.id, req.body || {}));
  }),
);

router.get(
  '/me/net-worth',
  asyncHandler(async (req, res) => {
    const payload = await resolveDashboardPayload(req.auth.user.userId, 'USD');
    const { overview } = payload.netWorth;
    return res.json({
      baseCurrency: 'USD',
      hasData: overview.hasData,
      totalNetWorth: overview.totalNetWorth,
      missingInputs: overview.missingInputs,
      componentValues: (overview.componentValues || []).map((c) => ({
        key: c.key,
        name: c.name,
        value: c.value,
        valueUsd: c.valueUsd,
        found: c.found,
      })),
    });
  }),
);

router.get(
  '/me/cash',
  asyncHandler(async (req, res) => {
    const userId = req.auth.user.userId;
    const cashComponents = await listCashComponents(userId);
    const currencies = [
      ...new Set((cashComponents || []).map((c) => String(c?.currency || '').toUpperCase()).filter(Boolean)),
    ];
    const fxRates = await getLiveFxRates(currencies);
    const accounts = buildCashUsdDetailForApi(cashComponents, fxRates);
    const totalUsd = accounts.reduce((sum, a) => sum + (Number.isFinite(a.valueUsd) ? a.valueUsd : 0), 0);
    return res.json({
      baseCurrency: 'USD',
      accounts,
      totalUsd,
    });
  }),
);

router.get(
  '/me/scenario-plan',
  asyncHandler(async (req, res) => {
    const userId = req.auth.user.userId;
    const raw = req.query?.planName ?? req.query?.name;
    const planName = raw == null || String(raw).trim() === '' ? null : String(raw).trim();
    const scenario = await resolveWhatIfScenarioForPlanLookup({ userId, planName });
    if (!scenario) {
      throw new ApiError(
        planName ? 'Scenario plan not found for this name.' : 'No scenario plans found.',
        404,
      );
    }
    const scenarioId = scenario.id;
    const [hypotheticalPurchases, hypotheticalSales, targetRows, dashboard] = await Promise.all([
      listWhatIfHypotheticalPurchases({ userId, scenarioId }),
      listWhatIfHypotheticalSales({ userId, scenarioId }),
      listWhatIfTargetPrices({ userId, scenarioId }),
      resolveDashboardPayload(userId, 'USD'),
    ]);
    const filteredTargets = filterExpectedPriceTargetsForExternalApi(
      targetRows,
      hypotheticalPurchases,
      dashboard.portfolio.tableRows,
    );
    return res.json({
      scenarioId,
      scenarioName: scenario.name,
      isActive: Boolean(scenario.isActive),
      hypotheticalPurchases,
      hypotheticalSales,
      expectedPrices: mapTargetPricesToExpectedPrices(filteredTargets),
    });
  }),
);

router.get(
  '/me/holdings',
  asyncHandler(async (req, res) => {
    const { portfolio } = await resolveDashboardPayload(req.auth.user.userId, 'USD');
    return res.json({
      baseCurrency: 'USD',
      isEmpty: portfolio.isEmpty,
      totals: portfolio.totals,
      totalPnlPct: portfolio.totalPnlPct,
      tableRows: portfolio.tableRows,
    });
  }),
);

router.get(
  '/me/positions/:symbol/transactions',
  asyncHandler(async (req, res) => {
    try {
      const symbol = String(req.params?.symbol || '').trim().toUpperCase();
      const includeHistorical = parseIncludeHistoricalSellsQuery(req.query);
      const userId = req.auth.user.userId;
      const transactions = await listPositionTransactions(userId, symbol);
      const body = { symbol, transactions };
      if (includeHistorical) {
        body.historicalSells = await listHistoricalSaleTransactions(userId, symbol);
      }
      return res.json(body);
    } catch (error) {
      rethrowAsBadRequest(error);
    }
  }),
);

router.get(
  '/me/trading-performance',
  asyncHandler(async (req, res) => {
    const from = req.query?.from != null ? String(req.query.from) : null;
    const to = req.query?.to != null ? String(req.query.to) : null;
    const symbol = req.query?.symbol != null ? normalizeTradingSymbolParam(req.query.symbol) : null;
    const payload = await resolveProfitabilityPayload(req.auth.user.userId, { from, to, symbol });
    return res.json(payload);
  }),
);

router.get(
  '/me/net-worth/history',
  asyncHandler(async (req, res) => {
    const from = req.query?.from != null ? String(req.query.from).trim() : null;
    const to = req.query?.to != null ? String(req.query.to).trim() : null;
    const rows = await listNetWorthHistory(req.auth.user.userId);
    const history = rows
      .filter((r) => {
        if (from && r.date < from) return false;
        if (to && r.date > to) return false;
        return true;
      })
      .map((r) => ({
        date: r.date,
        totalUsd: r.netWorthUsd,
        totalCny: r.netWorthCny ?? null,
      }));
    return res.json({ baseCurrency: 'USD', history });
  }),
);

export default router;
