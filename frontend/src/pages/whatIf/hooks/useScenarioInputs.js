import { computeInputsHash } from '../scenarioHelpers.js';
import { aggregateHypotheticalBuyRows, aggregateHypotheticalQuoteBucket, applyTargetColumnMaskToRows, buildAggregatedHypotheticalSellSummary, coerceTargetPriceInputValue, hypotheticalSellRowMetricsSequence, mapApiHypotheticalPurchasesToBuyRows, mapApiHypotheticalSalesToSellRows, num } from '../scenarioHelpers.js';
import { useCallback, useEffect, useMemo } from 'react';
import { putJson } from '../../../utils/api.js';

/** Expected-price inputs, autosave of scenario inputs, and the simulated-trade aggregates. */
export function useScenarioInputs({
  activeScenarioId,
  activeScenarioIdRef,
  buyRows,
  hypoBuyAddMenuOpen,
  hypoBuyMenuWrapRef,
  hypoSellAddMenuOpen,
  hypoSellMenuWrapRef,
  isLoading,
  isPersistingInputs,
  isSaving,
  isScenarioLoading,
  lastSavedHash,
  lastSyncedTargetPrices,
  persistQueueTailRef,
  persistSeqRef,
  portfolioTableRows,
  sellRows,
  setActiveWorkspaceTab,
  setBuyRows,
  setError,
  setExpandedHypoBuyKeys,
  setExpandedHypoSellKeys,
  setHypoBuyAddMenuOpen,
  setHypoSellAddMenuOpen,
  setIsPersistingInputs,
  setLastSavedAtMs,
  setResults,
  setSellRows,
  setTargetPrice2PctBySymbol,
  setTargetPricePctBySymbol,
  setTargetPrices,
  targetExitColumnEnabledRef,
  targetPrices,
  targetWorstColumnEnabledRef,
}) {
  function updateTargetPrice(symbol, value, currency) {
    const sym = String(symbol || '').trim().toUpperCase();
    const nextNum = coerceTargetPriceInputValue(value);
    setTargetPrices((prev) => {
      const existing = prev.find((row) => String(row.symbol).toUpperCase() === sym);
      if (!existing)
        return [...prev, { symbol: sym, targetPrice: nextNum, targetPrice2: '', currency: currency || '' }];
      return prev.map((row) =>
        String(row.symbol).toUpperCase() === sym
          ? { ...row, targetPrice: nextNum, currency: currency || row.currency }
          : row,
      );
    });
  }

  function updateTargetPrice2(symbol, value, currency) {
    const sym = String(symbol || '').trim().toUpperCase();
    const nextNum = coerceTargetPriceInputValue(value);
    setTargetPrices((prev) => {
      const existing = prev.find((row) => String(row.symbol).toUpperCase() === sym);
      if (!existing)
        return [...prev, { symbol: sym, targetPrice: '', targetPrice2: nextNum, currency: currency || '' }];
      return prev.map((row) =>
        String(row.symbol).toUpperCase() === sym
          ? { ...row, targetPrice2: nextNum, currency: currency || row.currency }
          : row,
      );
    });
  }

  function updateTargetPricePct(symbol, value, baselinePrice, currency) {
    const sym = String(symbol || '').trim().toUpperCase();
    const baseline = num(baselinePrice);
    setTargetPricePctBySymbol((prev) => ({ ...prev, [sym]: value }));
    if (!baseline || value === '' || value === '-' || value === '.' || value === '-.') {
      return;
    }
    const pct = Number(value);
    if (!Number.isFinite(pct)) return;
    const target = baseline * (1 + pct / 100);
    updateTargetPrice(sym, target, currency);
  }

  function updateTargetPrice2Pct(symbol, value, baselinePrice, currency) {
    const sym = String(symbol || '').trim().toUpperCase();
    const baseline = num(baselinePrice);
    setTargetPrice2PctBySymbol((prev) => ({ ...prev, [sym]: value }));
    if (!baseline || value === '' || value === '-' || value === '.' || value === '-.') {
      return;
    }
    const pct = Number(value);
    if (!Number.isFinite(pct)) return;
    const target = baseline * (1 + pct / 100);
    updateTargetPrice2(sym, target, currency);
  }

  const persistScenarioInputs = useCallback(async (scenarioId, nextTargetPrices, nextBuyRows, nextSellRows = []) => {
    const execute = async () => {
      if (!scenarioId) return false;
      const maskedTargets = applyTargetColumnMaskToRows(
        nextTargetPrices,
        targetWorstColumnEnabledRef.current,
        targetExitColumnEnabledRef.current,
      );
      const dedupedTargetRows = new Map();
      for (const row of maskedTargets || []) {
        const symbol = String(row?.symbol || '').trim().toUpperCase();
        const targetPrice = num(row?.targetPrice);
        const targetPrice2 = num(row?.targetPrice2);
        const currency = String(row?.currency || '').trim().toUpperCase() || null;
        if (!symbol || (targetPrice <= 0 && targetPrice2 <= 0)) continue;
        // Last writer wins for duplicate symbols, preventing unique-key failures server-side.
        dedupedTargetRows.set(symbol, {
          symbol,
          targetPrice: targetPrice > 0 ? targetPrice : 0,
          targetPrice2: targetPrice2 > 0 ? targetPrice2 : 0,
          currency,
        });
      }
      const targetRows = Array.from(dedupedTargetRows.values());
      const purchaseRows = nextBuyRows
        .map((row) => ({
          symbol: String(row.symbol || '').trim().toUpperCase(),
          qty: num(row.qty),
          buyPrice: num(row.buyPrice),
          currency: row.assetClass === 'stock' ? 'USD' : String(row.currency || '').trim().toUpperCase() || 'USD',
          comment: String(row.comment ?? '').trim() || null,
          isFilled: Boolean(row.filled),
        }))
        .filter((row) => row.symbol && row.qty > 0 && row.buyPrice >= 0);

      const saleRows = (nextSellRows || [])
        .map((row) => ({
          symbol: String(row.symbol || '').trim().toUpperCase(),
          qty: num(row.qty),
          sellPrice: num(row.sellPrice),
          feeFlat: null,
          currency: row.assetClass === 'stock' ? 'USD' : String(row.currency || '').trim().toUpperCase() || 'USD',
          comment: String(row.comment ?? '').trim() || null,
        }))
        .filter((row) => row.symbol && row.qty > 0 && row.sellPrice >= 0);

      const seq = ++persistSeqRef.current;
      setIsPersistingInputs(true);
      setError('');
      try {
        const nextResults = await putJson(`/api/whatif/scenarios/${scenarioId}/inputs`, {
          targetPrices: targetRows,
          hypotheticalPurchases: purchaseRows,
          hypotheticalSales: saleRows,
        });
        if (seq !== persistSeqRef.current || scenarioId !== activeScenarioIdRef.current) {
          return false;
        }
        setResults(nextResults);
        const syncedBuys = mapApiHypotheticalPurchasesToBuyRows(nextResults?.hypotheticalPurchases);
        const syncedSales = mapApiHypotheticalSalesToSellRows(nextResults?.hypotheticalSales);
        setBuyRows(syncedBuys);
        setSellRows(syncedSales);
        return computeInputsHash(maskedTargets, syncedBuys, syncedSales);
      } catch (err) {
        if (seq === persistSeqRef.current && scenarioId === activeScenarioIdRef.current) {
          throw err;
        }
        return false;
      } finally {
        if (seq === persistSeqRef.current) {
          setIsPersistingInputs(false);
        }
      }
    };

    const chained = persistQueueTailRef.current.catch(() => {}).then(execute);
    persistQueueTailRef.current = chained.catch(() => {});
    return chained;
  }, [activeScenarioIdRef, persistQueueTailRef, persistSeqRef, setBuyRows, setError, setIsPersistingInputs, setResults, setSellRows, targetExitColumnEnabledRef, targetWorstColumnEnabledRef]);

  const currentInputsHash = useMemo(
    () => computeInputsHash(targetPrices, buyRows, sellRows),
    [buyRows, sellRows, targetPrices],
  );
  const aggregatedHypotheticalBuys = useMemo(() => aggregateHypotheticalBuyRows(buyRows), [buyRows]);

  useEffect(() => {
    const valid = new Set(aggregatedHypotheticalBuys.map((r) => `${r.symbol}\0${r.currency}`));
    setExpandedHypoBuyKeys((prev) => {
      let changed = false;
      const next = new Set();
      for (const k of prev) {
        if (valid.has(k)) next.add(k);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [aggregatedHypotheticalBuys, setExpandedHypoBuyKeys]);

  const hypotheticalAggregateCostSubtotals = useMemo(() => {
    const m = new Map();
    for (const row of aggregatedHypotheticalBuys) {
      const c = String(row.currency || 'USD').trim().toUpperCase() || 'USD';
      m.set(c, (m.get(c) ?? 0) + num(row.totalCost));
    }
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [aggregatedHypotheticalBuys]);
  const hypotheticalSellMetricsByIndex = useMemo(
    () => hypotheticalSellRowMetricsSequence(portfolioTableRows, buyRows, sellRows),
    [portfolioTableRows, buyRows, sellRows],
  );
  const aggregatedHypotheticalSellSummary = useMemo(
    () => buildAggregatedHypotheticalSellSummary(sellRows, hypotheticalSellMetricsByIndex),
    [sellRows, hypotheticalSellMetricsByIndex],
  );
  const hypotheticalSellSubtotalsByCurrency = useMemo(() => {
    const m = new Map();
    (sellRows || []).forEach((row, index) => {
      const quoteCcy =
        row?.assetClass === 'stock' ? 'USD' : String(row?.currency || 'USD').trim().toUpperCase() || 'USD';
      const bucket = aggregateHypotheticalQuoteBucket(quoteCcy);
      const met = hypotheticalSellMetricsByIndex[index];
      const q = num(row.qty);
      if (!(q > 0)) return;
      const proceeds = met?.proceeds ?? Math.max(0, q * num(row.sellPrice));
      const costPu = met?.costPerUnit ?? 0;
      const costSold = q * costPu;
      const rp = met?.realizedPl ?? proceeds - costSold;
      const prev = m.get(bucket) ?? { totalQty: 0, totalProceeds: 0, totalRealizedPl: 0, totalCostSold: 0 };
      prev.totalQty += q;
      prev.totalProceeds += proceeds;
      prev.totalRealizedPl += rp;
      prev.totalCostSold += costSold;
      m.set(bucket, prev);
    });
    return Array.from(m.entries())
      .map(([currency, v]) => ({
        currency,
        totalQty: v.totalQty,
        totalProceeds: v.totalProceeds,
        totalRealizedPl: v.totalRealizedPl,
        totalCostSold: v.totalCostSold,
        avgSell: v.totalQty > 0 ? v.totalProceeds / v.totalQty : 0,
        avgCostPerUnit: v.totalQty > 0 ? v.totalCostSold / v.totalQty : 0,
        realizedPct: v.totalCostSold > 1e-12 ? (v.totalRealizedPl / v.totalCostSold) * 100 : 0,
      }))
      .sort((a, b) => a.currency.localeCompare(b.currency));
  }, [sellRows, hypotheticalSellMetricsByIndex]);

  useEffect(() => {
    const valid = new Set(
      aggregatedHypotheticalSellSummary.map((r) => `${r.symbol}\0${r.currency}`),
    );
    setExpandedHypoSellKeys((prev) => {
      let changed = false;
      const next = new Set();
      for (const k of prev) {
        if (valid.has(k)) next.add(k);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [aggregatedHypotheticalSellSummary, setExpandedHypoSellKeys]);

  const isDirty = Boolean(activeScenarioId) && currentInputsHash !== lastSavedHash;
  const hasUnsavedTargetPrices = useMemo(
    () =>
      Boolean(activeScenarioId) &&
      computeInputsHash(targetPrices, [], []) !== computeInputsHash(lastSyncedTargetPrices, [], []),
    [activeScenarioId, lastSyncedTargetPrices, targetPrices],
  );
  const isBusy = isLoading || isScenarioLoading || isSaving || isPersistingInputs;
  const targetSaveUiActive = hasUnsavedTargetPrices && !isBusy;

  useEffect(() => {
    if (!activeScenarioId) return;
    setLastSavedAtMs(Date.now());
  }, [activeScenarioId, lastSavedHash, setLastSavedAtMs]);

  useEffect(() => {
    if (activeScenarioId) return;
    setActiveWorkspaceTab('buys');
  }, [activeScenarioId, setActiveWorkspaceTab]);

  useEffect(() => {
    if (!isDirty || isLoading || isScenarioLoading) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty, isLoading, isScenarioLoading]);

  useEffect(() => {
    if (!hypoBuyAddMenuOpen) return;
    function onDocMouseDown(e) {
      if (hypoBuyMenuWrapRef.current && !hypoBuyMenuWrapRef.current.contains(e.target)) {
        setHypoBuyAddMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [hypoBuyAddMenuOpen, hypoBuyMenuWrapRef, setHypoBuyAddMenuOpen]);

  useEffect(() => {
    if (!hypoSellAddMenuOpen) return;
    function onDocMouseDown(e) {
      if (hypoSellMenuWrapRef.current && !hypoSellMenuWrapRef.current.contains(e.target)) {
        setHypoSellAddMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [hypoSellAddMenuOpen, hypoSellMenuWrapRef, setHypoSellAddMenuOpen]);

  return {
    aggregatedHypotheticalBuys,
    aggregatedHypotheticalSellSummary,
    hasUnsavedTargetPrices,
    hypotheticalAggregateCostSubtotals,
    hypotheticalSellMetricsByIndex,
    hypotheticalSellSubtotalsByCurrency,
    isBusy,
    isDirty,
    persistScenarioInputs,
    targetSaveUiActive,
    updateTargetPrice,
    updateTargetPrice2,
    updateTargetPrice2Pct,
    updateTargetPricePct,
  };
}
