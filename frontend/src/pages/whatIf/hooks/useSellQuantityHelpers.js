import { num, roundDownSellQty } from '../scenarioHelpers.js';
import { normalizeText, sanitizeDecimalInput } from '../../../utils/strings.js';
import { useCallback, useMemo } from 'react';
import { fetchJson } from '../../../utils/api.js';
import { useDebouncedSearch } from '../../../hooks/useDebouncedSearch.js';

/** Sellable quantities for the sell dialogs, and the symbol / coin search. */
export function useSellQuantityHelpers({
  activeScenarioId,
  buyRows,
  portfolioTableRows,
  sellRows,
  setCryptoSellForm,
  setError,
  setStockSellForm,
  stockForm,
  t,
}) {
  function maxSellableQtyForSymbol(symbol, excludeRowId = null) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym) return 0;
    const baselineRow = portfolioTableRows.find((r) => String(r.symbol || '').trim().toUpperCase() === sym);
    let baseQty = num(baselineRow?.qty);
    let fromBuys = 0;
    for (const r of buyRows) {
      if (String(r.symbol || '').trim().toUpperCase() !== sym) continue;
      fromBuys += num(r.qty);
    }
    let fromSells = 0;
    for (const r of sellRows) {
      if (excludeRowId != null && r.id === excludeRowId) continue;
      if (String(r.symbol || '').trim().toUpperCase() !== sym) continue;
      fromSells += num(r.qty);
    }
    return Math.max(0, baseQty + fromBuys - fromSells);
  }

  /** Sum of hypothetical sell quantities already entered for this symbol (optionally excluding one row). */
  function hypotheticalSellQtyCommittedForSymbol(symbol, excludeRowId = null) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym) return 0;
    let sum = 0;
    for (const r of sellRows) {
      if (excludeRowId != null && r.id === excludeRowId) continue;
      if (String(r.symbol || '').trim().toUpperCase() !== sym) continue;
      sum += num(r.qty);
    }
    return sum;
  }

  /** Live dashboard qty only (excludes hypothetical buys)—for sell UI copy. */
  function livePortfolioQtyForSymbol(symbol) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym) return 0;
    const baselineRow = portfolioTableRows.find((r) => String(r.symbol || '').trim().toUpperCase() === sym);
    return Math.max(0, num(baselineRow?.qty));
  }

  function hypotheticalBuyQtyForSymbol(symbol) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym) return 0;
    let sum = 0;
    for (const r of buyRows) {
      if (String(r.symbol || '').trim().toUpperCase() !== sym) continue;
      sum += num(r.qty);
    }
    return sum;
  }

  /**
   * Max qty for sell form inputs: remaining scenario position (baseline + hypo buys − hypo sells).
   */
  function sellFormAvailableQtyForSymbol(symbol, excludeRowId = null) {
    const scenario = maxSellableQtyForSymbol(symbol, excludeRowId);
    return scenario;
  }

  function handleStockSellPctChange(e) {
    const pct = Number(e.target.value);
    const safePct = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
    setStockSellForm((prev) => {
      const sym = normalizeText(prev.selectedSymbol).toUpperCase();
      const availableQty = sellFormAvailableQtyForSymbol(sym);
      if (!(availableQty > 0)) return { ...prev, sellPct: safePct, qty: '' };
      const nextQty =
        safePct >= 100 - 1e-9 ? availableQty : roundDownSellQty((availableQty * safePct) / 100, 8);
      return { ...prev, sellPct: safePct, qty: nextQty > 0 ? String(nextQty) : '' };
    });
  }

  function handleStockSellQtyChange(e) {
    const nextRaw = sanitizeDecimalInput(e.target.value, { allowNegative: false });
    setStockSellForm((prev) => {
      const sym = normalizeText(prev.selectedSymbol).toUpperCase();
      const availableQty = sellFormAvailableQtyForSymbol(sym);
      if (!(availableQty > 0)) return { ...prev, qty: nextRaw, sellPct: 0 };
      const qtyNum = Number(nextRaw);
      if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
        return { ...prev, qty: nextRaw, sellPct: 0 };
      }
      const clamped = Math.min(qtyNum, availableQty);
      let qtyStr = nextRaw;
      if (qtyNum > availableQty + 1e-12) qtyStr = String(availableQty);
      const pctDerived = availableQty > 0 ? (clamped / availableQty) * 100 : 0;
      return {
        ...prev,
        qty: qtyStr,
        sellPct: Number(Math.max(0, Math.min(100, pctDerived)).toFixed(1)),
      };
    });
  }

  function handleCryptoSellPctChange(e) {
    const pct = Number(e.target.value);
    const safePct = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
    setCryptoSellForm((prev) => {
      const sym = normalizeText(prev.selectedSymbol).toUpperCase();
      const availableQty = sellFormAvailableQtyForSymbol(sym);
      if (!(availableQty > 0)) return { ...prev, sellPct: safePct, qty: '' };
      const nextQty =
        safePct >= 100 - 1e-9 ? availableQty : roundDownSellQty((availableQty * safePct) / 100, 8);
      return { ...prev, sellPct: safePct, qty: nextQty > 0 ? String(nextQty) : '' };
    });
  }

  function handleCryptoSellQtyChange(e) {
    const nextRaw = sanitizeDecimalInput(e.target.value, { allowNegative: false });
    setCryptoSellForm((prev) => {
      const sym = normalizeText(prev.selectedSymbol).toUpperCase();
      const availableQty = sellFormAvailableQtyForSymbol(sym);
      if (!(availableQty > 0)) return { ...prev, qty: nextRaw, sellPct: 0 };
      const qtyNum = Number(nextRaw);
      if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
        return { ...prev, qty: nextRaw, sellPct: 0 };
      }
      const clamped = Math.min(qtyNum, availableQty);
      let qtyStr = nextRaw;
      if (qtyNum > availableQty + 1e-12) qtyStr = String(availableQty);
      const pctDerived = availableQty > 0 ? (clamped / availableQty) * 100 : 0;
      return {
        ...prev,
        qty: qtyStr,
        sellPct: Number(Math.max(0, Math.min(100, pctDerived)).toFixed(1)),
      };
    });
  }

  function confirmDiscardIfDirty(isDirty) {
    if (!isDirty) return true;
    return window.confirm('You have unsaved changes. Continue without saving?');
  }

  const fetchStockSymbols = useCallback(async (q) => {
    const res = await fetchJson('/api/market/us-stock-symbols', {
      params: new URLSearchParams({ q, limit: '50' }),
    });
    return Array.isArray(res?.symbols) ? res.symbols : [];
  }, []);

  const fetchCryptoProducts = useCallback(async (q) => {
    const res = await fetchJson('/api/market/coinbase-products', {
      params: new URLSearchParams({ q, limit: '100' }),
    });
    return Array.isArray(res?.products) ? res.products : [];
  }, []);

  const { items: stockSymbols, isLoading: isLoadingStockSymbols } = useDebouncedSearch(
    stockForm.query,
    Boolean(activeScenarioId),
    fetchStockSymbols,
    250,
    setError,
    t('errors.failedLoadSymbols'),
  );
  const stockSymbolsSorted = useMemo(() => {
    const q = normalizeText(stockForm.query).toUpperCase();
    if (!q || stockSymbols.length === 0) return stockSymbols;
    const exact = stockSymbols.find((s) => String(s.symbol || '').toUpperCase() === q);
    if (!exact) return stockSymbols;
    return [exact, ...stockSymbols.filter((s) => String(s.symbol || '').toUpperCase() !== q)];
  }, [stockSymbols, stockForm.query]);

  return {
    confirmDiscardIfDirty,
    fetchCryptoProducts,
    handleCryptoSellPctChange,
    handleCryptoSellQtyChange,
    handleStockSellPctChange,
    handleStockSellQtyChange,
    hypotheticalBuyQtyForSymbol,
    hypotheticalSellQtyCommittedForSymbol,
    isLoadingStockSymbols,
    livePortfolioQtyForSymbol,
    sellFormAvailableQtyForSymbol,
    stockSymbols,
    stockSymbolsSorted,
  };
}
