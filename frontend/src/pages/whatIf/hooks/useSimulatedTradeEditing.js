import { normalizeText } from '../../../utils/strings.js';
import { emptyCryptoForm, emptyCryptoSellForm, emptyStockForm, emptyStockSellForm, hypoBuyAggregateKey, hypoSellAggregateKey, hypotheticalBuyQuoteCurrency, marketPriceDefaultStringForSymbol, num } from '../scenarioHelpers.js';
import { parseHypotheticalBuyCsv, parseHypotheticalSellCsv } from '../scenarioCsv.js';

/** Add / edit / remove simulated buy and sell lines, CSV import, and the per-asset dialogs. */
export function useSimulatedTradeEditing({
  activeScenarioId,
  activeScenarioIdRef,
  blockInputPersistRef,
  buyRows,
  buyRowsRef,
  cryptoForm,
  cryptoHoldingsForSell,
  cryptoHypotheticalQtyRef,
  cryptoProducts,
  cryptoSellForm,
  cryptoSellQtyRef,
  hypoBuyCsvText,
  hypoLineEdit,
  hypoSellCsvText,
  isBusy,
  portfolioTableRows,
  saveAfterHypotheticalChange,
  sellFormAvailableQtyForSymbol,
  sellRows,
  sellRowsRef,
  setBuyRows,
  setCryptoForm,
  setCryptoSellForm,
  setError,
  setExpandedHypoBuyKeys,
  setExpandedHypoSellKeys,
  setHypoBuyCryptoModalOpen,
  setHypoBuyCsvText,
  setHypoBuyStockModalOpen,
  setHypoLineEdit,
  setHypoSellCryptoModalOpen,
  setHypoSellCsvText,
  setHypoSellStockModalOpen,
  setSellRows,
  setStockForm,
  setStockSellForm,
  stockForm,
  stockHoldingsForSell,
  stockHypotheticalQtyRef,
  stockSellForm,
  stockSellQtyRef,
  t,
}) {
  function removeBuyRow(index) {
    setBuyRows((prev) => {
      const next = prev.filter((_, i) => i !== index);
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(next, sellRowsRef.current);
      });
      return next;
    });
  }

  function toggleBuyRowFilled(index) {
    setBuyRows((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const next = prev.map((row, i) => (i === index ? { ...row, filled: !row.filled } : row));
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(next, sellRowsRef.current);
      });
      return next;
    });
  }

  function updateHypotheticalBuyComment(index, comment) {
    const trimmed = String(comment ?? '').trim();
    setBuyRows((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const prevRow = prev[index];
      if (String(prevRow?.comment ?? '').trim() === trimmed) return prev;
      const next = prev.map((row, i) => (i === index ? { ...row, comment: trimmed } : row));
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(next, sellRowsRef.current);
      });
      return next;
    });
  }

  function updateHypotheticalSellComment(index, comment) {
    const trimmed = String(comment ?? '').trim();
    setSellRows((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const prevRow = prev[index];
      if (String(prevRow?.comment ?? '').trim() === trimmed) return prev;
      const next = prev.map((row, i) => (i === index ? { ...row, comment: trimmed } : row));
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(buyRowsRef.current, next);
      });
      return next;
    });
  }

  function addStockHypotheticalBuyToList() {
    const symbol = normalizeText(stockForm.selectedSymbol).toUpperCase();
    const qty = num(stockForm.qty);
    const buyPrice = num(stockForm.buyPrice);
    if (!symbol) {
      setError(t('errors.selectStockSymbol'));
      return false;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setError(t('errors.quantityGreaterZero'));
      return false;
    }
    if (!Number.isFinite(buyPrice) || buyPrice < 0) {
      setError(t('errors.avgCostNonNegative'));
      return false;
    }
    setError('');
    setBuyRows((prev) => {
      const next = [
        ...prev,
        {
          id: `stock-${Date.now()}`,
          assetClass: 'stock',
          symbol,
          qty,
          buyPrice,
          currency: 'USD',
          comment: String(stockForm.comment || '').trim(),
        },
      ];
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(next, sellRowsRef.current);
      });
      return next;
    });
    setStockForm((prev) => ({ ...prev, qty: '', buyPrice: '', comment: '' }));
    requestAnimationFrame(() => stockHypotheticalQtyRef.current?.focus?.());
    return true;
  }

  function resetStockHypotheticalForm() {
    setError('');
    setStockForm(emptyStockForm());
  }

  function addCryptoHypotheticalBuyToList() {
    const selected = cryptoProducts.find((item) => item.productId === cryptoForm.selectedProductId);
    const qty = num(cryptoForm.qty);
    const buyPrice = num(cryptoForm.buyPrice);
    if (!selected) {
      setError(t('errors.selectCoinbaseProduct'));
      return false;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setError(t('errors.quantityGreaterZero'));
      return false;
    }
    if (!Number.isFinite(buyPrice) || buyPrice < 0) {
      setError(t('errors.avgCostNonNegative'));
      return false;
    }
    setError('');
    setBuyRows((prev) => {
      const next = [
        ...prev,
        {
          id: `crypto-${Date.now()}`,
          assetClass: 'crypto',
          symbol: String(selected.baseCurrency || '').toUpperCase(),
          qty,
          buyPrice,
          currency: String(selected.quoteCurrency || 'USD').toUpperCase(),
          productId: selected.productId,
          comment: String(cryptoForm.comment || '').trim(),
        },
      ];
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(next, sellRowsRef.current);
      });
      return next;
    });
    setCryptoForm((prev) => ({ ...prev, qty: '', buyPrice: '', comment: '' }));
    requestAnimationFrame(() => cryptoHypotheticalQtyRef.current?.focus?.());
    return true;
  }

  function resetCryptoHypotheticalForm() {
    setError('');
    setCryptoForm(emptyCryptoForm());
  }

  function importHypotheticalBuysFromCsv() {
    if (!activeScenarioIdRef.current || blockInputPersistRef.current) return false;
    const parsed = parseHypotheticalBuyCsv(hypoBuyCsvText);
    if (!parsed.ok) {
      setError(t(parsed.messageKey, parsed.vars));
      return false;
    }
    setError('');
    const baseTs = Date.now();
    setBuyRows((prev) => {
      const appended = parsed.rows.map((r, i) => ({
        id: `csv-${baseTs}-${i}`,
        assetClass: r.assetClass,
        symbol: r.symbol,
        qty: r.qty,
        buyPrice: r.buyPrice,
        currency: r.currency,
        comment: String(r.comment || '').trim(),
      }));
      const next = [...prev, ...appended];
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(next, sellRowsRef.current);
      });
      return next;
    });
    setHypoBuyCsvText('');
    return true;
  }

  function importHypotheticalSellsFromCsv() {
    if (!activeScenarioIdRef.current || blockInputPersistRef.current) return false;
    const parsed = parseHypotheticalSellCsv(hypoSellCsvText);
    if (!parsed.ok) {
      setError(t(parsed.messageKey, parsed.vars));
      return false;
    }
    setError('');
    const baseTs = Date.now();
    setSellRows((prev) => {
      const appended = parsed.rows.map((r, i) => ({
        id: `sell-csv-${baseTs}-${i}`,
        assetClass: r.assetClass,
        symbol: r.symbol,
        qty: r.qty,
        sellPrice: r.sellPrice,
        currency: r.currency,
        comment: String(r.comment || '').trim(),
      }));
      const next = [...prev, ...appended];
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(buyRowsRef.current, next);
      });
      return next;
    });
    setHypoSellCsvText('');
    return true;
  }

  function resetStockSellForm() {
    setError('');
    setStockSellForm(emptyStockSellForm());
  }

  function resetCryptoSellForm() {
    setError('');
    setCryptoSellForm(emptyCryptoSellForm());
  }

  function openHypoLineEdit(kind, index) {
    if (isBusy) return;
    const row = (kind === 'sell' ? sellRows : buyRows)[index];
    if (!row) return;
    setError('');
    setHypoLineEdit({
      kind,
      id: row.id,
      index,
      symbol: String(row.symbol || '').trim().toUpperCase(),
      quoteCcy: hypotheticalBuyQuoteCurrency(row),
      qty: String(num(row.qty)),
      price: String(num(kind === 'sell' ? row.sellPrice : row.buyPrice)),
      comment: String(row.comment ?? ''),
      error: '',
    });
  }

  /** Locate the edited line: by id, or by its index when a save in between re-keyed the rows. */
  function findHypoLineEditIndex(rows, edit) {
    const byId = rows.findIndex((r) => r.id === edit.id);
    if (byId >= 0) return byId;
    const atIndex = rows[edit.index];
    if (atIndex && String(atIndex.symbol || '').trim().toUpperCase() === edit.symbol) return edit.index;
    return -1;
  }

  /** Saves qty, price and comment of one simulated line in place (same position, filled flag kept). */
  function saveHypoLineEdit() {
    const edit = hypoLineEdit;
    if (!edit || isBusy) return;
    const fail = (message) => setHypoLineEdit((prev) => (prev ? { ...prev, error: message } : prev));
    const qty = Number(edit.qty);
    const price = Number(edit.price);
    if (String(edit.qty).trim() === '' || !Number.isFinite(qty) || qty <= 0) {
      fail(t('errors.quantityGreaterZero'));
      return;
    }
    if (String(edit.price).trim() === '' || !Number.isFinite(price) || price < 0) {
      fail(t(edit.kind === 'sell' ? 'errors.sellPricePerUnitNonNegative' : 'errors.avgCostNonNegative'));
      return;
    }
    const comment = String(edit.comment ?? '').trim();
    if (edit.kind === 'sell') {
      const index = findHypoLineEditIndex(sellRows, edit);
      if (index < 0) {
        fail(t('whatif.hypoLineEditGone'));
        return;
      }
      if (qty > sellFormAvailableQtyForSymbol(edit.symbol, sellRows[index].id) + 1e-9) {
        fail(t('whatif.sellQtyExceedsAvailable'));
        return;
      }
      const next = sellRows.map((row, i) => (i === index ? { ...row, qty, sellPrice: price, comment } : row));
      setSellRows(next);
      void saveAfterHypotheticalChange(buyRowsRef.current, next);
    } else {
      const index = findHypoLineEditIndex(buyRows, edit);
      if (index < 0) {
        fail(t('whatif.hypoLineEditGone'));
        return;
      }
      const next = buyRows.map((row, i) => (i === index ? { ...row, qty, buyPrice: price, comment } : row));
      setBuyRows(next);
      void saveAfterHypotheticalChange(next, sellRowsRef.current);
    }
    setHypoLineEdit(null);
  }

  function removeSellRow(index) {
    setSellRows((prev) => {
      const next = prev.filter((_, i) => i !== index);
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(buyRowsRef.current, next);
      });
      return next;
    });
  }

  /** Removes all hypothetical buy lines for one aggregate (symbol + quote bucket); one PUT /inputs. */
  function batchRemoveHypotheticalBuysForAggregate(aggKey, symbolLabel) {
    if (!aggKey) return;
    if (!window.confirm(t('whatif.batchDeleteHypotheticalBuysConfirm', { symbol: symbolLabel }))) return;
    setBuyRows((prev) => {
      const next = prev.filter((r) => hypoBuyAggregateKey(r) !== aggKey);
      if (next.length === prev.length) return prev;
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(next, sellRowsRef.current);
      });
      return next;
    });
    setExpandedHypoBuyKeys((prev) => {
      if (!prev.has(aggKey)) return prev;
      const n = new Set(prev);
      n.delete(aggKey);
      return n;
    });
  }

  /** Removes all hypothetical sale lines for one aggregate (symbol + quote bucket); one PUT /inputs. */
  function batchRemoveHypotheticalSellsForAggregate(aggKey, symbolLabel) {
    if (!aggKey) return;
    if (!window.confirm(t('whatif.batchDeleteHypotheticalSalesConfirm', { symbol: symbolLabel }))) return;
    setSellRows((prev) => {
      const next = prev.filter((r) => hypoSellAggregateKey(r) !== aggKey);
      if (next.length === prev.length) return prev;
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(buyRowsRef.current, next);
      });
      return next;
    });
    setExpandedHypoSellKeys((prev) => {
      if (!prev.has(aggKey)) return prev;
      const n = new Set(prev);
      n.delete(aggKey);
      return n;
    });
  }

  function openHypoBuyModalForAggregate(aggKey) {
    if (!activeScenarioId || isBusy) return;
    setError('');
    const sample = buyRows.find((r) => hypoBuyAggregateKey(r) === aggKey);
    const sym = sample
      ? String(sample.symbol || '').trim().toUpperCase()
      : String(aggKey.split('\0')[0] || '').trim().toUpperCase();
    if (!sym) return;
    const isCrypto = sample?.assetClass === 'crypto';
    if (!isCrypto) {
      setStockForm({
        query: sym,
        selectedSymbol: sym,
        qty: '',
        buyPrice: '',
        comment: '',
      });
      setHypoBuyStockModalOpen(true);
      return;
    }
    const pid = sample?.productId ? String(sample.productId) : '';
    setCryptoForm({
      query: pid || sym,
      selectedProductId: pid,
      qty: '',
      buyPrice: '',
      comment: '',
    });
    setHypoBuyCryptoModalOpen(true);
  }

  function openHypoSellModalForAggregate(aggKey) {
    if (!activeScenarioId || isBusy) return;
    setError('');
    const sample = sellRows.find((r) => hypoSellAggregateKey(r) === aggKey);
    const sym = sample
      ? String(sample.symbol || '').trim().toUpperCase()
      : String(aggKey.split('\0')[0] || '').trim().toUpperCase();
    if (!sym) return;
    const isCrypto = sample?.assetClass === 'crypto';
    const priceStr = marketPriceDefaultStringForSymbol(portfolioTableRows, sym);
    if (!isCrypto) {
      setStockSellForm({
        selectedSymbol: sym,
        sellPct: 0,
        qty: '',
        sellPrice: priceStr,
        comment: '',
      });
      setHypoSellStockModalOpen(true);
      return;
    }
    setCryptoSellForm({
      selectedSymbol: sym,
      sellPct: 0,
      qty: '',
      sellPrice: priceStr,
      comment: '',
    });
    setHypoSellCryptoModalOpen(true);
  }

  function addStockHypotheticalSellToList() {
    const symbol = normalizeText(stockSellForm.selectedSymbol).toUpperCase();
    const qty = num(stockSellForm.qty);
    const sellPrice = num(stockSellForm.sellPrice);
    if (!symbol) {
      setError(t('errors.selectStockSymbol'));
      return false;
    }
    const inHoldings = stockHoldingsForSell.some((h) => String(h.symbol || '').toUpperCase() === symbol);
    if (!inHoldings) {
      setError(t('whatif.selectHoldingToSell'));
      return false;
    }
    const uiMax = sellFormAvailableQtyForSymbol(symbol);
    if (!Number.isFinite(qty) || qty <= 0) {
      setError(t('errors.quantityGreaterZero'));
      return false;
    }
    if (qty > uiMax + 1e-9) {
      setError(t('whatif.sellQtyExceedsAvailable'));
      return false;
    }
    if (!Number.isFinite(sellPrice) || sellPrice < 0) {
      setError(t('errors.sellPricePerUnitNonNegative'));
      return false;
    }
    setError('');
    setSellRows((prev) => {
      const next = [
        ...prev,
        {
          id: `sell-stock-${Date.now()}`,
          assetClass: 'stock',
          symbol,
          qty,
          sellPrice,
          currency: 'USD',
          comment: String(stockSellForm.comment || '').trim(),
        },
      ];
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(buyRowsRef.current, next);
      });
      return next;
    });
    setStockSellForm((prev) => ({ ...prev, qty: '', sellPrice: '', sellPct: 0, comment: '' }));
    requestAnimationFrame(() => stockSellQtyRef.current?.focus?.());
    return true;
  }

  function addCryptoHypotheticalSellToList() {
    const symbol = normalizeText(cryptoSellForm.selectedSymbol).toUpperCase();
    const holding = cryptoHoldingsForSell.find((h) => String(h.symbol || '').toUpperCase() === symbol);
    const qty = num(cryptoSellForm.qty);
    const sellPrice = num(cryptoSellForm.sellPrice);
    if (!holding || !symbol) {
      setError(t('whatif.selectHoldingToSell'));
      return false;
    }
    const uiMax = sellFormAvailableQtyForSymbol(symbol);
    if (!Number.isFinite(qty) || qty <= 0) {
      setError(t('errors.quantityGreaterZero'));
      return false;
    }
    if (qty > uiMax + 1e-9) {
      setError(t('whatif.sellQtyExceedsAvailable'));
      return false;
    }
    if (!Number.isFinite(sellPrice) || sellPrice < 0) {
      setError(t('errors.sellPricePerUnitNonNegative'));
      return false;
    }
    const currency = String(holding.currency || 'USD').toUpperCase();
    setError('');
    setSellRows((prev) => {
      const next = [
        ...prev,
        {
          id: `sell-crypto-${Date.now()}`,
          assetClass: 'crypto',
          symbol,
          qty,
          sellPrice,
          currency,
          comment: String(cryptoSellForm.comment || '').trim(),
        },
      ];
      queueMicrotask(() => {
        void saveAfterHypotheticalChange(buyRowsRef.current, next);
      });
      return next;
    });
    setCryptoSellForm((prev) => ({ ...prev, qty: '', sellPrice: '', sellPct: 0, comment: '' }));
    requestAnimationFrame(() => cryptoSellQtyRef.current?.focus?.());
    return true;
  }

  return {
    addCryptoHypotheticalBuyToList,
    addCryptoHypotheticalSellToList,
    addStockHypotheticalBuyToList,
    addStockHypotheticalSellToList,
    batchRemoveHypotheticalBuysForAggregate,
    batchRemoveHypotheticalSellsForAggregate,
    findHypoLineEditIndex,
    importHypotheticalBuysFromCsv,
    importHypotheticalSellsFromCsv,
    openHypoBuyModalForAggregate,
    openHypoLineEdit,
    openHypoSellModalForAggregate,
    removeBuyRow,
    removeSellRow,
    resetCryptoHypotheticalForm,
    resetCryptoSellForm,
    resetStockHypotheticalForm,
    resetStockSellForm,
    saveHypoLineEdit,
    toggleBuyRowFilled,
    updateHypotheticalBuyComment,
    updateHypotheticalSellComment,
  };
}
