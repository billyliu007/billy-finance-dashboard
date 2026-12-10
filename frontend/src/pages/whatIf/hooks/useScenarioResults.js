import { useCallback, useMemo } from 'react';
import { normalizedPositiveTarget2FromRows, normalizedPositiveTargetFromRows, num, relativeTimeToken, sumCashByQuoteBucket, sumHypotheticalBuyCostByQuoteBucket, sumHypotheticalSaleProceedsByQuoteBucket } from '../scenarioHelpers.js';

/** Figures derived from the scenario results: KPI deltas, weight chart rows, funding check and autosave label. */
export function useScenarioResults({
  activeScenarioId,
  adjustScenarioCashForHypotheticals,
  buyRows,
  hideValues,
  isLoading,
  isScenarioLoading,
  lastSavedAtMs,
  lastSyncedTargetPrices,
  netWorth,
  results,
  sellRows,
  t,
  targetPrices,
}) {
  const resultRowsSource = results?.rows;
  const resultRows = useMemo(() => (Array.isArray(resultRowsSource) ? resultRowsSource : []), [resultRowsSource]);
  const hasSecondaryTargetPrices = Boolean(results?.hasSecondaryTargetPrices);
  const weightChartRows = useMemo(() => {
    const raw = Array.isArray(results?.rows) ? results.rows : [];
    const dual = Boolean(results?.hasSecondaryTargetPrices);
    return [...raw]
      .sort((a, b) => String(a.symbol || '').localeCompare(String(b.symbol || '')))
      .map((row) => {
        const scenarioQty = num(row.qty);
        const scenarioPrice = num(row.scenarioPrice);
        const scenarioValue = num(row.scenarioValue);
        const scenarioPrice2 = dual ? num(row.scenarioPrice2) : 0;
        const scenarioValue2 = dual ? num(row.scenarioValue2) : 0;
        const scenarioWeight2 = dual ? Number(row.scenarioWeightPct2) || 0 : 0;
        const baselineW = Number(row.baselineWeightPct) || 0;
        const currency = String(row.currency || 'USD').trim() || 'USD';
        const baselineQty = num(row.baselineQty);
        const baselineCostBasis = num(row.baselineCostBasis);
        const baselineAvgCost = baselineQty > 1e-12 ? baselineCostBasis / baselineQty : 0;
        const scenarioAvgCost = num(row.avgCost);
        return {
          name: String(row.symbol || ''),
          baselineWeight: baselineW,
          scenarioWeight: Number(row.scenarioWeightPct) || 0,
          deltaVsBaseline: (Number(row.scenarioWeightPct) || 0) - baselineW,
          scenarioWeight2,
          delta2VsBaseline: dual ? scenarioWeight2 - baselineW : 0,
          scenarioQty,
          scenarioPrice,
          scenarioValue,
          scenarioPrice2,
          scenarioValue2,
          currency,
          baselineQty,
          baselineAvgCost,
          scenarioAvgCost,
        };
      });
  }, [results]);

  const formatWeightBarLabel = useCallback(
    (value) => {
      if (hideValues) return '';
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 0) return '';
      return `${n.toFixed(1)}%`;
    },
    [hideValues],
  );

  const unsavedTargetSymbolSet = useMemo(() => {
    const set = new Set();
    for (const row of resultRows) {
      const sym = String(row.symbol || '').toUpperCase();
      if (!sym) continue;
      const d = normalizedPositiveTargetFromRows(targetPrices, sym);
      const s = normalizedPositiveTargetFromRows(lastSyncedTargetPrices, sym);
      const d2 = normalizedPositiveTarget2FromRows(targetPrices, sym);
      const s2 = normalizedPositiveTarget2FromRows(lastSyncedTargetPrices, sym);
      if (d !== s || d2 !== s2) set.add(sym);
    }
    return set;
  }, [resultRows, targetPrices, lastSyncedTargetPrices]);

  const baselineTotal = num(results?.baseline?.totalValue);
  const baselineCostBasis = num(results?.baseline?.totalCost);
  const baselineUnrealized = baselineTotal - baselineCostBasis;
  const baselineUnrealizedPct = baselineCostBasis > 0 ? (baselineUnrealized / baselineCostBasis) * 100 : 0;
  const scenarioTotal = num(results?.scenarioTotals?.value);
  const scenarioCostBasis = num(results?.scenarioTotals?.cost);
  const scenarioUnrealized = num(results?.scenarioTotals?.pnl);
  const scenarioUnrealizedPct = scenarioCostBasis > 0 ? (scenarioUnrealized / scenarioCostBasis) * 100 : 0;
  const unrealizedDelta = scenarioUnrealized - baselineUnrealized;
  const unrealizedDeltaPct = scenarioUnrealizedPct - baselineUnrealizedPct;
  const portfolioValueDelta = scenarioTotal - baselineTotal;
  const costBasisDelta = scenarioCostBasis - baselineCostBasis;
  const baselineNetWorth = num(netWorth?.overview?.totalNetWorth);
  const portfolioDeltaInBase = num(results?.portfolioBaseTotals?.deltaValue);
  const hypotheticalCostBase = num(results?.portfolioBaseTotals?.hypotheticalCostBase);
  const hypotheticalProceedsBase = num(results?.portfolioBaseTotals?.hypotheticalProceedsBase);
  const scenarioNetWorth =
    baselineNetWorth +
    portfolioDeltaInBase +
    (adjustScenarioCashForHypotheticals ? hypotheticalProceedsBase - hypotheticalCostBase : 0);
  const netWorthDelta = scenarioNetWorth - baselineNetWorth;
  const netWorthDeltaPct = baselineNetWorth > 0 ? (netWorthDelta / baselineNetWorth) * 100 : 0;

  const scenarioTotal2 = num(results?.scenarioTotals2?.value);
  const scenarioUnrealized2 = num(results?.scenarioTotals2?.pnl);
  const scenarioUnrealizedPct2 = scenarioCostBasis > 0 ? (scenarioUnrealized2 / scenarioCostBasis) * 100 : 0;
  const unrealizedDelta2 = scenarioUnrealized2 - baselineUnrealized;
  const unrealizedDeltaPct2 = scenarioUnrealizedPct2 - baselineUnrealizedPct;
  const portfolioValueDelta2 = scenarioTotal2 - baselineTotal;
  const portfolioDeltaInBase2 = num(results?.portfolioBaseTotals?.deltaValue2);
  const scenarioNetWorth2 =
    baselineNetWorth +
    portfolioDeltaInBase2 +
    (adjustScenarioCashForHypotheticals ? hypotheticalProceedsBase - hypotheticalCostBase : 0);
  const netWorthDelta2 = scenarioNetWorth2 - baselineNetWorth;
  const netWorthDeltaPct2 = baselineNetWorth > 0 ? (netWorthDelta2 / baselineNetWorth) * 100 : 0;
  const autosaveToken = relativeTimeToken(lastSavedAtMs);
  const autosaveHeaderText =
    autosaveToken && autosaveToken !== 'just_now'
      ? t('whatif.autosaveAgo', { time: autosaveToken })
      : t('whatif.autosaveJustNow');
  const workspaceTabs = [
    { id: 'buys', label: t('whatif.tabBuys'), count: buyRows.length },
    { id: 'sells', label: t('whatif.tabSells'), count: sellRows.length },
    { id: 'targets', label: t('whatif.tabTargets'), count: null },
    { id: 'allocation', label: t('whatif.resultsTitle'), count: null },
  ];

  const cashRowsSource = netWorth?.overview?.cashRows;
  const hypoPurchaseFunding = useMemo(() => {
    const requiredMap = sumHypotheticalBuyCostByQuoteBucket(buyRows);
    let totalRequired = 0;
    for (const v of requiredMap.values()) totalRequired += v;
    if (!(totalRequired > 1e-9)) return null;

    const cashRows = Array.isArray(cashRowsSource) ? cashRowsSource : [];
    const cashMap = sumCashByQuoteBucket(cashRows);
    const proceedsMap = sumHypotheticalSaleProceedsByQuoteBucket(sellRows);

    const bucketSet = new Set([...requiredMap.keys(), ...cashMap.keys(), ...proceedsMap.keys()]);
    const rows = [...bucketSet]
      .sort((a, b) => a.localeCompare(b))
      .map((bucket) => {
        const cash = cashMap.get(bucket) ?? 0;
        const proceeds = proceedsMap.get(bucket) ?? 0;
        const required = requiredMap.get(bucket) ?? 0;
        const available = cash + proceeds;
        const balance = available - required;
        return { bucket, cash, proceeds, required, available, balance };
      })
      .filter((r) => r.proceeds > 1e-9 || r.required > 1e-9);

    const shortBuckets = [];
    let covered = true;
    for (const [bucket, req] of requiredMap.entries()) {
      if (!(req > 1e-9)) continue;
      const cash = cashMap.get(bucket) ?? 0;
      const proc = proceedsMap.get(bucket) ?? 0;
      const balance = cash + proc - req;
      if (balance < -1e-6) {
        covered = false;
        shortBuckets.push({ bucket, shortfall: -balance });
      }
    }

    return { rows, covered, shortBuckets };
  }, [buyRows, sellRows, cashRowsSource]);

  const showAutosaveStickyBar = Boolean(activeScenarioId) && !isLoading && !isScenarioLoading;

  return {
    autosaveHeaderText,
    baselineCostBasis,
    baselineNetWorth,
    baselineTotal,
    baselineUnrealized,
    baselineUnrealizedPct,
    costBasisDelta,
    formatWeightBarLabel,
    hasSecondaryTargetPrices,
    hypoPurchaseFunding,
    netWorthDelta,
    netWorthDelta2,
    netWorthDeltaPct,
    netWorthDeltaPct2,
    portfolioValueDelta,
    portfolioValueDelta2,
    resultRows,
    scenarioCostBasis,
    scenarioNetWorth,
    scenarioNetWorth2,
    scenarioTotal,
    scenarioTotal2,
    scenarioUnrealized,
    scenarioUnrealized2,
    scenarioUnrealizedPct,
    scenarioUnrealizedPct2,
    showAutosaveStickyBar,
    unrealizedDelta,
    unrealizedDelta2,
    unrealizedDeltaPct,
    unrealizedDeltaPct2,
    unsavedTargetSymbolSet,
    weightChartRows,
    workspaceTabs,
  };
}
