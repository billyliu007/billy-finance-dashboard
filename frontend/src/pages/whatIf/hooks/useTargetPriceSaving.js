import { computeInputsHash } from '../scenarioHelpers.js';
import { applyTargetColumnMaskToRows, buildTargetPrice2PctMap, buildTargetPricePctMap, cloneSyncedTargetRows, num } from '../scenarioHelpers.js';

/** Save or cancel expected-price edits and the worst/exit column toggles. */
export function useTargetPriceSaving({
  activeScenarioId,
  activeScenarioIdRef,
  blockInputPersistRef,
  buyRowsRef,
  hasUnsavedTargetPrices,
  isBusy,
  lastSyncedTargetPricesRef,
  persistScenarioInputs,
  results,
  sellRowsRef,
  setError,
  setLastSavedHash,
  setLastSyncedTargetPrices,
  setTargetExitColumnEnabled,
  setTargetPrice2PctBySymbol,
  setTargetPricePctBySymbol,
  setTargetPrices,
  setTargetWorstColumnEnabled,
  t,
  targetExitColumnEnabledRef,
  targetPricesRef,
  targetWorstColumnEnabledRef,
}) {
  async function saveAfterHypotheticalChange(nextBuyRows, nextSellRows) {
    if (!activeScenarioIdRef.current || blockInputPersistRef.current) return;
    const sid = activeScenarioIdRef.current;
    const tp = cloneSyncedTargetRows(lastSyncedTargetPricesRef.current);
    const sr = nextSellRows ?? sellRowsRef.current;
    try {
      const savedHash = await persistScenarioInputs(sid, tp, nextBuyRows, sr);
      if (savedHash === false || activeScenarioIdRef.current !== sid) return;
      setLastSavedHash(savedHash);
      setError('');
    } catch (err) {
      if (activeScenarioIdRef.current === sid) {
        setError(err?.message || t('errors.failedUpdate'));
      }
    }
  }

  async function saveTargetPricesNow() {
    if (!activeScenarioIdRef.current || blockInputPersistRef.current) return;
    const worst = targetWorstColumnEnabledRef.current;
    const exit = targetExitColumnEnabledRef.current;
    const tp = applyTargetColumnMaskToRows(cloneSyncedTargetRows(targetPricesRef.current), worst, exit);
    const synced = applyTargetColumnMaskToRows(cloneSyncedTargetRows(lastSyncedTargetPricesRef.current), worst, exit);
    if (computeInputsHash(tp, [], []) === computeInputsHash(synced, [], [])) return;
    const sid = activeScenarioIdRef.current;
    const br = buyRowsRef.current;
    const sr = sellRowsRef.current;
    try {
      const savedHash = await persistScenarioInputs(sid, targetPricesRef.current, br, sr);
      if (savedHash === false || activeScenarioIdRef.current !== sid) return;
      setLastSavedHash(savedHash);
      const normalized = applyTargetColumnMaskToRows(
        cloneSyncedTargetRows(targetPricesRef.current),
        targetWorstColumnEnabledRef.current,
        targetExitColumnEnabledRef.current,
      );
      setLastSyncedTargetPrices(normalized);
      setTargetPrices(normalized);
      setError('');
    } catch (err) {
      if (activeScenarioIdRef.current === sid) {
        setError(err?.message || t('errors.failedUpdate'));
      }
    }
  }

  async function handleWorstColumnToggle(checked) {
    if (checked) {
      setTargetWorstColumnEnabled(true);
      return;
    }
    if (!activeScenarioIdRef.current || blockInputPersistRef.current) return;
    const sid = activeScenarioIdRef.current;
    const br = buyRowsRef.current;
    const sr = sellRowsRef.current;
    const beforeRows = cloneSyncedTargetRows(targetPricesRef.current);
    const baselineRows = Array.isArray(results?.rows) ? results.rows : [];
    const clearedRows = beforeRows.map((r) => ({ ...r, targetPrice: '' }));
    setTargetWorstColumnEnabled(false);
    setTargetPrices(clearedRows);
    setTargetPricePctBySymbol({});
    try {
      const savedHash = await persistScenarioInputs(sid, clearedRows, br, sr);
      if (savedHash === false || activeScenarioIdRef.current !== sid) return;
      setLastSavedHash(savedHash);
      setLastSyncedTargetPrices(cloneSyncedTargetRows(clearedRows));
      setError('');
    } catch (err) {
      if (activeScenarioIdRef.current === sid) {
        setTargetWorstColumnEnabled(true);
        setTargetPrices(beforeRows);
        setTargetPricePctBySymbol(buildTargetPricePctMap(beforeRows, baselineRows));
        setError(err?.message || t('errors.failedUpdate'));
      }
    }
  }

  async function handleExitColumnToggle(checked) {
    if (checked) {
      setTargetExitColumnEnabled(true);
      return;
    }
    if (!activeScenarioIdRef.current || blockInputPersistRef.current) return;
    const sid = activeScenarioIdRef.current;
    const br = buyRowsRef.current;
    const sr = sellRowsRef.current;
    const beforeRows = cloneSyncedTargetRows(targetPricesRef.current);
    const baselineRows = Array.isArray(results?.rows) ? results.rows : [];
    const clearedRows = beforeRows.map((r) => ({ ...r, targetPrice2: '' }));
    setTargetExitColumnEnabled(false);
    setTargetPrices(clearedRows);
    setTargetPrice2PctBySymbol({});
    try {
      const savedHash = await persistScenarioInputs(sid, clearedRows, br, sr);
      if (savedHash === false || activeScenarioIdRef.current !== sid) return;
      setLastSavedHash(savedHash);
      setLastSyncedTargetPrices(cloneSyncedTargetRows(clearedRows));
      setError('');
    } catch (err) {
      if (activeScenarioIdRef.current === sid) {
        setTargetExitColumnEnabled(true);
        setTargetPrices(beforeRows);
        setTargetPrice2PctBySymbol(buildTargetPrice2PctMap(beforeRows, baselineRows));
        setError(err?.message || t('errors.failedUpdate'));
      }
    }
  }

  function cancelTargetPriceEdits() {
    if (!activeScenarioId || !hasUnsavedTargetPrices || isBusy) return;
    const synced = cloneSyncedTargetRows(lastSyncedTargetPricesRef.current);
    setTargetPrices(synced);
    const savedTargets = Array.isArray(results?.targetPrices) ? results.targetPrices : [];
    const savedBySymbol = new Map(savedTargets.map((row) => [String(row.symbol || '').toUpperCase(), row]));
    const rows = Array.isArray(results?.rows) ? results.rows : [];
    const pctBySymbol = {};
    const pct2BySymbol = {};
    for (const row of rows) {
      const symbol = String(row.symbol || '').toUpperCase();
      const baseline = num(row.baselinePrice);
      const saved = savedBySymbol.get(symbol);
      const syncRow = synced.find((x) => String(x.symbol).toUpperCase() === symbol);
      const target = syncRow?.targetPrice;
      const targetNum = num(target);
      pctBySymbol[symbol] =
        saved && baseline > 0 && target !== ''
          ? (((targetNum - baseline) / baseline) * 100).toFixed(2)
          : '';
      const t2 = syncRow?.targetPrice2;
      const t2Num = num(t2);
      pct2BySymbol[symbol] =
        saved && baseline > 0 && num(saved?.targetPrice2) > 0 && t2 !== ''
          ? (((t2Num - baseline) / baseline) * 100).toFixed(2)
          : '';
    }
    setTargetPricePctBySymbol(pctBySymbol);
    setTargetPrice2PctBySymbol(pct2BySymbol);
    setTargetWorstColumnEnabled(synced.some((r) => num(r?.targetPrice) > 0));
    setTargetExitColumnEnabled(synced.some((r) => num(r?.targetPrice2) > 0));
    setError('');
  }

  return {
    cancelTargetPriceEdits,
    handleExitColumnToggle,
    handleWorstColumnToggle,
    saveAfterHypotheticalChange,
    saveTargetPricesNow,
  };
}
