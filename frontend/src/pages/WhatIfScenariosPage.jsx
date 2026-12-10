import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { deleteJson, fetchJson, postJson, putJson } from '../utils/api.js';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import { useDashboard } from '../contexts/DashboardContext.jsx';
import { useDebouncedSearch } from '../hooks/useDebouncedSearch.js';
import { normalizeText, sanitizeDecimalInput } from '../utils/strings.js';
import {
  cloneSyncedTargetRows,
  applyTargetColumnMaskToRows,
  num,
  coerceTargetPriceInputValue,
  EMPTY_WHATIF_INPUTS_HASH,
  marketPriceDefaultStringForSymbol,
  roundDownSellQty,
  normalizedPositiveTargetFromRows,
  normalizedPositiveTarget2FromRows,
  buildTargetPrice2PctMap,
  buildTargetPricePctMap,
  relativeTimeToken,
  emptyStockForm,
  emptyCryptoForm,
  holdingAssetClass,
  hypotheticalBuyQuoteCurrency,
  aggregateHypotheticalQuoteBucket,
  aggregateHypotheticalBuyRows,
  hypoBuyAggregateKey,
  hypoSellAggregateKey,
  buildAggregatedHypotheticalSellSummary,
  sumCashByQuoteBucket,
  sumHypotheticalBuyCostByQuoteBucket,
  sumHypotheticalSaleProceedsByQuoteBucket,
  hypotheticalSellRowMetricsSequence,
  emptyStockSellForm,
  emptyCryptoSellForm,
  mapApiHypotheticalPurchasesToBuyRows,
  mapApiHypotheticalSalesToSellRows,
} from './whatIf/scenarioHelpers.js';
import { parseHypotheticalBuyCsv, parseHypotheticalSellCsv } from './whatIf/scenarioCsv.js';
import AllocationTab from './whatIf/AllocationTab.jsx';
import BuyCsvImportModal from './whatIf/BuyCsvImportModal.jsx';
import CryptoBuyModal from './whatIf/CryptoBuyModal.jsx';
import CryptoSellModal from './whatIf/CryptoSellModal.jsx';
import LineEditModal from './whatIf/LineEditModal.jsx';
import ScenarioPicker from './whatIf/ScenarioPicker.jsx';
import ScenarioSummaryStrip from './whatIf/ScenarioSummaryStrip.jsx';
import SellCsvImportModal from './whatIf/SellCsvImportModal.jsx';
import SimulatedBuysTab from './whatIf/SimulatedBuysTab.jsx';
import SimulatedSellsTab from './whatIf/SimulatedSellsTab.jsx';
import StockBuyModal from './whatIf/StockBuyModal.jsx';
import StockSellModal from './whatIf/StockSellModal.jsx';
import TargetPricesTab from './whatIf/TargetPricesTab.jsx';
import './WhatIfScenariosPage.css';

export default function WhatIfScenariosPage({ hideValues }) {
  const { t } = useLanguage();
  const { netWorth, baseCurrency, portfolio } = useDashboard();
  const [scenarios, setScenarios] = useState([]);
  const [activeScenarioId, setActiveScenarioId] = useState('');
  const [newScenarioName, setNewScenarioName] = useState('');
  const [isAddingScenario, setIsAddingScenario] = useState(false);
  const [isDuplicatingScenario, setIsDuplicatingScenario] = useState(false);
  const [duplicateScenarioName, setDuplicateScenarioName] = useState('');
  const [isRenamingScenario, setIsRenamingScenario] = useState(false);
  const [renameScenarioName, setRenameScenarioName] = useState('');
  const [expandedHypoBuyKeys, setExpandedHypoBuyKeys] = useState(() => new Set());
  const [expandedHypoSellKeys, setExpandedHypoSellKeys] = useState(() => new Set());
  const [targetPrices, setTargetPrices] = useState([]);
  /** Last target rows accepted by the server; hypothetical saves use this so in-flight target edits are not persisted until blur/debounced save. */
  const [lastSyncedTargetPrices, setLastSyncedTargetPrices] = useState([]);
  const [targetPricePctBySymbol, setTargetPricePctBySymbol] = useState({});
  const [targetPrice2PctBySymbol, setTargetPrice2PctBySymbol] = useState({});
  /** Table header toggles: when off, that price column is disabled and values are omitted on save. */
  const [targetWorstColumnEnabled, setTargetWorstColumnEnabled] = useState(true);
  const [targetExitColumnEnabled, setTargetExitColumnEnabled] = useState(true);
  const targetWorstColumnEnabledRef = useRef(true);
  const targetExitColumnEnabledRef = useRef(true);
  const [buyRows, setBuyRows] = useState([]);
  const [sellRows, setSellRows] = useState([]);
  const [adjustScenarioCashForHypotheticals, setAdjustScenarioCashForHypotheticals] = useState(true);
  const [stockForm, setStockForm] = useState(emptyStockForm());
  const [cryptoForm, setCryptoForm] = useState(emptyCryptoForm());
  const [hypoBuyCsvText, setHypoBuyCsvText] = useState('');
  const [hypoBuyAddMenuOpen, setHypoBuyAddMenuOpen] = useState(false);
  const [hypoBuyStockModalOpen, setHypoBuyStockModalOpen] = useState(false);
  const [hypoBuyCryptoModalOpen, setHypoBuyCryptoModalOpen] = useState(false);
  const [hypoBuyCsvModalOpen, setHypoBuyCsvModalOpen] = useState(false);
  const hypoBuyMenuWrapRef = useRef(null);
  const [hypoSellCsvText, setHypoSellCsvText] = useState('');
  const [hypoSellCsvModalOpen, setHypoSellCsvModalOpen] = useState(false);
  const [hypoSellAddMenuOpen, setHypoSellAddMenuOpen] = useState(false);
  const [hypoSellStockModalOpen, setHypoSellStockModalOpen] = useState(false);
  const [hypoSellCryptoModalOpen, setHypoSellCryptoModalOpen] = useState(false);
  /** Edit one simulated buy/sell line: { kind: 'buy' | 'sell', id, index, symbol, quoteCcy, qty, price, comment, error }. */
  const [hypoLineEdit, setHypoLineEdit] = useState(null);
  const hypoSellMenuWrapRef = useRef(null);
  const [stockSellForm, setStockSellForm] = useState(emptyStockSellForm());
  const [cryptoSellForm, setCryptoSellForm] = useState(emptyCryptoSellForm());
  const [results, setResults] = useState(null);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState('buys');
  const [isLoading, setIsLoading] = useState(true);
  const [isScenarioLoading, setIsScenarioLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPersistingInputs, setIsPersistingInputs] = useState(false);
  const [error, setError] = useState('');
  const blockInputPersistRef = useRef(false);
  /** Bumps when starting a scenario load so stale in-flight GET /results cannot apply wrong buys/sales. */
  const whatIfLoadSeqRef = useRef(0);
  /** Serializes PUT /inputs so overlapping saves cannot race server-side (e.g. target price unique index). */
  const persistQueueTailRef = useRef(Promise.resolve());
  const persistSeqRef = useRef(0);
  const activeScenarioIdRef = useRef('');
  const targetPricesRef = useRef([]);
  const lastSyncedTargetPricesRef = useRef([]);
  const buyRowsRef = useRef([]);
  const sellRowsRef = useRef([]);
  const [lastSavedHash, setLastSavedHash] = useState(EMPTY_WHATIF_INPUTS_HASH);
  const [lastSavedAtMs, setLastSavedAtMs] = useState(Date.now());
  const stockHypotheticalQtyRef = useRef(null);
  const cryptoHypotheticalQtyRef = useRef(null);
  const stockSellQtyRef = useRef(null);
  const cryptoSellQtyRef = useRef(null);

  activeScenarioIdRef.current = activeScenarioId;
  targetPricesRef.current = targetPrices;
  lastSyncedTargetPricesRef.current = lastSyncedTargetPrices;
  buyRowsRef.current = buyRows;
  sellRowsRef.current = sellRows;
  targetWorstColumnEnabledRef.current = targetWorstColumnEnabled;
  targetExitColumnEnabledRef.current = targetExitColumnEnabled;

  function resetScenarioEditorState() {
    setTargetPrices([]);
    setTargetPricePctBySymbol({});
    setTargetPrice2PctBySymbol({});
    setTargetWorstColumnEnabled(true);
    setTargetExitColumnEnabled(true);
    setBuyRows([]);
    setSellRows([]);
    setLastSyncedTargetPrices([]);
    setLastSavedHash(EMPTY_WHATIF_INPUTS_HASH);
    setStockForm(emptyStockForm());
    setCryptoForm(emptyCryptoForm());
    setHypoBuyCsvText('');
    setHypoBuyAddMenuOpen(false);
    setHypoBuyStockModalOpen(false);
    setHypoBuyCryptoModalOpen(false);
    setHypoBuyCsvModalOpen(false);
    setHypoSellCsvText('');
    setHypoSellCsvModalOpen(false);
    setHypoSellAddMenuOpen(false);
    setHypoSellStockModalOpen(false);
    setHypoSellCryptoModalOpen(false);
    setHypoLineEdit(null);
    setStockSellForm(emptyStockSellForm());
    setCryptoSellForm(emptyCryptoSellForm());
    setResults(null);
  }

  function computeInputsHash(nextTargetPrices, nextBuyRows, nextSellRows = []) {
    const targetRows = (nextTargetPrices || [])
      .map((row) => ({
        symbol: String(row?.symbol || '').trim().toUpperCase(),
        targetPrice: num(row?.targetPrice),
        targetPrice2: num(row?.targetPrice2),
        currency: String(row?.currency || '').trim().toUpperCase() || null,
      }))
      .filter((row) => row.symbol && (row.targetPrice > 0 || row.targetPrice2 > 0))
      .sort((a, b) => a.symbol.localeCompare(b.symbol));

    const purchaseRows = (nextBuyRows || [])
      .map((row) => ({
        symbol: String(row?.symbol || '').trim().toUpperCase(),
        qty: num(row?.qty),
        buyPrice: num(row?.buyPrice),
        currency:
          row?.assetClass === 'stock'
            ? 'USD'
            : String(row?.currency || '').trim().toUpperCase() || 'USD',
        comment: String(row?.comment ?? '').trim() || null,
        filled: Boolean(row?.filled),
      }))
      .filter((row) => row.symbol && row.qty > 0 && row.buyPrice >= 0)
      .sort((a, b) => a.symbol.localeCompare(b.symbol));

    const saleRows = (nextSellRows || [])
      .map((row) => ({
        symbol: String(row?.symbol || '').trim().toUpperCase(),
        qty: num(row?.qty),
        sellPrice: num(row?.sellPrice),
        feeFlat: null,
        currency:
          row?.assetClass === 'stock'
            ? 'USD'
            : String(row?.currency || '').trim().toUpperCase() || 'USD',
        comment: String(row?.comment ?? '').trim() || null,
      }))
      .filter((row) => row.symbol && row.qty > 0 && row.sellPrice >= 0);

    return JSON.stringify({ targetRows, purchaseRows, saleRows });
  }

  const portfolioTableRows = useMemo(() => (Array.isArray(portfolio?.tableRows) ? portfolio.tableRows : []), [portfolio?.tableRows]);
  const stockHoldingsForSell = useMemo(
    () => portfolioTableRows.filter((row) => holdingAssetClass(row) === 'stock' && num(row.qty) > 0),
    [portfolioTableRows],
  );
  const cryptoHoldingsForSell = useMemo(
    () => portfolioTableRows.filter((row) => holdingAssetClass(row) === 'crypto' && num(row.qty) > 0),
    [portfolioTableRows],
  );

  const stockSellHoldingsOptions = useMemo(
    () =>
      [...stockHoldingsForSell].sort((a, b) =>
        String(a.symbol || '').localeCompare(String(b.symbol || '')),
      ),
    [stockHoldingsForSell],
  );

  const cryptoSellHoldingsOptions = useMemo(
    () =>
      [...cryptoHoldingsForSell].sort((a, b) =>
        String(a.symbol || '').localeCompare(String(b.symbol || '')),
      ),
    [cryptoHoldingsForSell],
  );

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
  const { items: cryptoProducts, isLoading: isLoadingCryptoProducts } = useDebouncedSearch(
    cryptoForm.query,
    Boolean(activeScenarioId),
    fetchCryptoProducts,
    250,
    setError,
    t('errors.failedLoadProducts'),
  );

  async function loadScenarios() {
    const data = await fetchJson('/api/whatif/scenarios');
    const rows = Array.isArray(data?.scenarios) ? data.scenarios : [];
    setScenarios(rows);
    const activeId = data?.activeScenarioId || rows[0]?.id || '';
    setActiveScenarioId(activeId);
    return activeId;
  }

  async function loadScenarioPayload(scenarioId) {
    blockInputPersistRef.current = true;
    setIsScenarioLoading(true);
    if (!scenarioId) {
      whatIfLoadSeqRef.current += 1;
      setTargetPrices([]);
      setLastSyncedTargetPrices([]);
      setTargetPricePctBySymbol({});
      setTargetPrice2PctBySymbol({});
      setTargetWorstColumnEnabled(true);
      setTargetExitColumnEnabled(true);
      setBuyRows([]);
      setSellRows([]);
      setStockForm(emptyStockForm());
      setCryptoForm(emptyCryptoForm());
      setStockSellForm(emptyStockSellForm());
      setCryptoSellForm(emptyCryptoSellForm());
      setResults(null);
      setLastSavedHash(EMPTY_WHATIF_INPUTS_HASH);
      setIsScenarioLoading(false);
      blockInputPersistRef.current = false;
      return;
    }
    const loadSeq = ++whatIfLoadSeqRef.current;
    try {
      const resultRes = await fetchJson(`/api/whatif/scenarios/${scenarioId}/results`);
      if (loadSeq !== whatIfLoadSeqRef.current) return;
      const resultRows = Array.isArray(resultRes?.rows) ? resultRes.rows : [];
      const savedTargets = Array.isArray(resultRes?.targetPrices) ? resultRes.targetPrices : [];
      const savedBySymbol = new Map(savedTargets.map((row) => [String(row.symbol || '').toUpperCase(), row]));
      const prefilledTargets = resultRows.map((row) => {
        const symbol = String(row.symbol || '').toUpperCase();
        const saved = savedBySymbol.get(symbol);
        if (saved) {
          const tp2Saved = num(saved.targetPrice2);
          return {
            symbol,
            targetPrice: saved.targetPrice,
            targetPrice2: tp2Saved > 0 ? saved.targetPrice2 : '',
            currency: saved.currency || row.currency || 'USD',
          };
        }
        return {
          symbol,
          targetPrice: num(row.baselinePrice) > 0 ? row.baselinePrice : '',
          targetPrice2: '',
          currency: row.currency || 'USD',
        };
      });
      const pctBySymbol = {};
      const pct2BySymbol = {};
      for (const row of resultRows) {
        const symbol = String(row.symbol || '').toUpperCase();
        const baseline = num(row.baselinePrice);
        const saved = savedBySymbol.get(symbol);
        const pref = prefilledTargets.find((x) => String(x.symbol).toUpperCase() === symbol);
        const target = pref?.targetPrice;
        const targetNum = num(target);
        // Keep % input empty by default; only prefill when a saved target price exists.
        pctBySymbol[symbol] =
          saved && baseline > 0 && target !== ''
            ? (((targetNum - baseline) / baseline) * 100).toFixed(2)
            : '';
        const t2 = pref?.targetPrice2;
        const t2Num = num(t2);
        pct2BySymbol[symbol] =
          saved && baseline > 0 && num(saved?.targetPrice2) > 0 && t2 !== ''
            ? (((t2Num - baseline) / baseline) * 100).toFixed(2)
            : '';
      }
      setTargetPrices(prefilledTargets);
      setLastSyncedTargetPrices(cloneSyncedTargetRows(prefilledTargets));
      setTargetPricePctBySymbol(pctBySymbol);
      setTargetPrice2PctBySymbol(pct2BySymbol);
      const anyWorst = prefilledTargets.some((r) => num(r.targetPrice) > 0);
      const anyExit =
        prefilledTargets.some((r) => num(r.targetPrice2) > 0) || Boolean(resultRes?.hasSecondaryTargetPrices);
      setTargetWorstColumnEnabled(anyWorst);
      setTargetExitColumnEnabled(anyExit);
      const mappedBuys = mapApiHypotheticalPurchasesToBuyRows(resultRes?.hypotheticalPurchases);
      setBuyRows(mappedBuys);
      const mappedSales = mapApiHypotheticalSalesToSellRows(resultRes?.hypotheticalSales);
      setSellRows(mappedSales);
      setStockForm(emptyStockForm());
      setCryptoForm(emptyCryptoForm());
      setStockSellForm(emptyStockSellForm());
      setCryptoSellForm(emptyCryptoSellForm());
      setResults(resultRes);
      setLastSavedHash(computeInputsHash(prefilledTargets, mappedBuys, mappedSales));
    } finally {
      setIsScenarioLoading(false);
      blockInputPersistRef.current = false;
    }
  }

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setIsLoading(true);
        setError('');
        const activeId = await loadScenarios();
        if (!mounted) return;
        await loadScenarioPayload(activeId);
      } catch (err) {
        if (!mounted) return;
        setError(err?.message || t('errors.failedLoadData'));
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [t]);

  async function refreshCurrentScenario(scenarioId = activeScenarioId) {
    await loadScenarioPayload(scenarioId);
  }

  /** Names are unique per user (case-insensitive). Skip `excludeScenarioId` when renaming the same scenario. */
  function scenarioNameIsTaken(trimmedName, excludeScenarioId = null) {
    const lower = String(trimmedName || '').trim().toLowerCase();
    if (!lower) return false;
    return scenarios.some((s) => {
      if (excludeScenarioId != null && s.id === excludeScenarioId) return false;
      return String(s.name || '').trim().toLowerCase() === lower;
    });
  }

  async function handleCreateScenario() {
    const name = String(newScenarioName || '').trim();
    if (!name) return;
    if (name.length > 120) {
      setError(t('whatif.scenarioNameTooLong'));
      return;
    }
    if (scenarioNameIsTaken(name)) {
      setError(t('whatif.scenarioNameAlreadyExists'));
      return;
    }
    try {
      setIsSaving(true);
      setError('');
      if (!confirmDiscardIfDirty(isDirty)) return;
      const created = await postJson('/api/whatif/scenarios', { name, makeActive: true });
      const id = created?.scenario?.id;
      setNewScenarioName('');
      setIsAddingScenario(false);
      resetScenarioEditorState();
      await loadScenarios();
      if (id) {
        setActiveScenarioId(id);
        await refreshCurrentScenario(id);
      }
    } catch (err) {
      setError(err?.message || t('errors.failedUpdate'));
    } finally {
      setIsSaving(false);
    }
  }

  function openDuplicateScenario() {
    if (!activeScenarioId) return;
    const src = scenarios.find((s) => s.id === activeScenarioId);
    const base = src?.name != null ? String(src.name) : '';
    setDuplicateScenarioName(base ? `${t('whatif.duplicateNamePrefix')} ${base}` : '');
    setIsAddingScenario(false);
    setIsRenamingScenario(false);
    setRenameScenarioName('');
    setIsDuplicatingScenario(true);
    setError('');
  }

  function openRenameScenario() {
    if (!activeScenarioId) return;
    const src = scenarios.find((s) => s.id === activeScenarioId);
    setRenameScenarioName(src?.name != null ? String(src.name) : '');
    setIsAddingScenario(false);
    setIsDuplicatingScenario(false);
    setDuplicateScenarioName('');
    setIsRenamingScenario(true);
    setError('');
  }

  async function handleRenameScenario() {
    if (!activeScenarioId) return;
    const name = String(renameScenarioName || '').trim();
    if (!name) return;
    const current = scenarios.find((s) => s.id === activeScenarioId);
    const currentName = current?.name != null ? String(current.name).trim() : '';
    if (name === currentName) {
      setIsRenamingScenario(false);
      setRenameScenarioName('');
      return;
    }
    if (name.length > 120) {
      setError(t('whatif.scenarioNameTooLong'));
      return;
    }
    if (scenarioNameIsTaken(name, activeScenarioId)) {
      setError(t('whatif.scenarioNameAlreadyExists'));
      return;
    }
    try {
      setIsSaving(true);
      setError('');
      await putJson(`/api/whatif/scenarios/${activeScenarioId}`, { name });
      setRenameScenarioName('');
      setIsRenamingScenario(false);
      await loadScenarios();
    } catch (err) {
      setError(err?.message || t('errors.failedUpdate'));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDuplicateScenario() {
    if (!activeScenarioId) return;
    const name = String(duplicateScenarioName || '').trim();
    if (!name) return;
    if (name.length > 120) {
      setError(t('whatif.scenarioNameTooLong'));
      return;
    }
    if (scenarioNameIsTaken(name)) {
      setError(t('whatif.scenarioNameAlreadyExists'));
      return;
    }
    try {
      setIsSaving(true);
      setError('');
      if (!confirmDiscardIfDirty(isDirty)) return;
      const created = await postJson(`/api/whatif/scenarios/${activeScenarioId}/duplicate`, {
        name,
        makeActive: true,
      });
      const id = created?.scenario?.id;
      setDuplicateScenarioName('');
      setIsDuplicatingScenario(false);
      resetScenarioEditorState();
      await loadScenarios();
      if (id) {
        setActiveScenarioId(id);
        await refreshCurrentScenario(id);
      }
    } catch (err) {
      setError(err?.message || t('errors.failedUpdate'));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleActivateScenario(nextId) {
    if (!nextId) return;
    try {
      setIsSaving(true);
      setError('');
      if (!confirmDiscardIfDirty(isDirty)) return;
      resetScenarioEditorState();
      await postJson(`/api/whatif/scenarios/${nextId}/activate`, {});
      setActiveScenarioId(nextId);
      await loadScenarios();
      await refreshCurrentScenario(nextId);
    } catch (err) {
      setError(err?.message || t('errors.failedUpdate'));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteScenario() {
    if (!activeScenarioId) return;
    const activeRow = scenarios.find((s) => String(s.id) === String(activeScenarioId));
    const scenarioLabel = String(activeRow?.name || '').trim() || t('whatif.deleteScenarioUnnamedLabel');
    if (!window.confirm(t('whatif.deleteScenarioConfirm', { name: scenarioLabel }))) return;
    try {
      setIsSaving(true);
      setError('');
      if (!confirmDiscardIfDirty(isDirty)) return;
      await deleteJson(`/api/whatif/scenarios/${activeScenarioId}`);
      const nextId = await loadScenarios();
      await refreshCurrentScenario(nextId);
    } catch (err) {
      setError(err?.message || t('errors.failedDelete'));
    } finally {
      setIsSaving(false);
    }
  }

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
  }, []);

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
  }, [aggregatedHypotheticalBuys]);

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
  }, [aggregatedHypotheticalSellSummary]);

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
  }, [activeScenarioId, lastSavedHash]);

  useEffect(() => {
    if (activeScenarioId) return;
    setActiveWorkspaceTab('buys');
  }, [activeScenarioId]);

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
  }, [hypoBuyAddMenuOpen]);

  useEffect(() => {
    if (!hypoSellAddMenuOpen) return;
    function onDocMouseDown(e) {
      if (hypoSellMenuWrapRef.current && !hypoSellMenuWrapRef.current.contains(e.target)) {
        setHypoSellAddMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [hypoSellAddMenuOpen]);

  useEffect(() => {
    if (
      !hypoBuyStockModalOpen &&
      !hypoBuyCryptoModalOpen &&
      !hypoBuyCsvModalOpen &&
      !hypoSellStockModalOpen &&
      !hypoSellCryptoModalOpen &&
      !hypoSellCsvModalOpen &&
      !hypoLineEdit
    )
      return;
    function onKey(e) {
      if (e.key === 'Escape') {
        setHypoBuyStockModalOpen(false);
        setHypoBuyCryptoModalOpen(false);
        setHypoBuyCsvModalOpen(false);
        setHypoSellStockModalOpen(false);
        setHypoSellCryptoModalOpen(false);
        setHypoSellCsvModalOpen(false);
        setHypoLineEdit(null);
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [
    hypoBuyStockModalOpen,
    hypoBuyCryptoModalOpen,
    hypoBuyCsvModalOpen,
    hypoSellStockModalOpen,
    hypoSellCryptoModalOpen,
    hypoSellCsvModalOpen,
    hypoLineEdit,
  ]);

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

  function handleTargetPriceFieldKeyDown(e) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    void saveTargetPricesNow();
  }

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

  const resultRows = useMemo(() => (Array.isArray(results?.rows) ? results.rows : []), [results?.rows]);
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

  const hypoPurchaseFunding = useMemo(() => {
    const requiredMap = sumHypotheticalBuyCostByQuoteBucket(buyRows);
    let totalRequired = 0;
    for (const v of requiredMap.values()) totalRequired += v;
    if (!(totalRequired > 1e-9)) return null;

    const cashRows = Array.isArray(netWorth?.overview?.cashRows) ? netWorth.overview.cashRows : [];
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
  }, [buyRows, sellRows, netWorth?.overview?.cashRows]);

  const showAutosaveStickyBar = Boolean(activeScenarioId) && !isLoading && !isScenarioLoading;

  return (
    <section className="contentWrap">
      <header className="pageHeader whatIfPageHeader">
        <h1>{t('whatif.title')}</h1>
        {activeScenarioId && (
          <span className="whatIfAutosaveMeta" role="status" aria-live="polite">
            {isPersistingInputs ? t('whatif.autosaveSaving') : autosaveHeaderText}
          </span>
        )}
      </header>

      <div className="whatIfInteractiveShell">
        <div className="dashboardPanel whatIfPanel">
        {isLoading && <p>{t('app.loadingDashboard')}</p>}
        {!isLoading && error && <p className="error">{error}</p>}
        {!isLoading && (
          <>
            <section className="whatIfSection whatIfSection--scenarios" aria-labelledby="whatif-scenarios-heading">
              <ScenarioPicker
                activeScenarioId={activeScenarioId}
                duplicateScenarioName={duplicateScenarioName}
                handleActivateScenario={handleActivateScenario}
                handleCreateScenario={handleCreateScenario}
                handleDeleteScenario={handleDeleteScenario}
                handleDuplicateScenario={handleDuplicateScenario}
                handleRenameScenario={handleRenameScenario}
                isAddingScenario={isAddingScenario}
                isBusy={isBusy}
                isDuplicatingScenario={isDuplicatingScenario}
                isLoading={isLoading}
                isRenamingScenario={isRenamingScenario}
                newScenarioName={newScenarioName}
                openDuplicateScenario={openDuplicateScenario}
                openRenameScenario={openRenameScenario}
                renameScenarioName={renameScenarioName}
                scenarios={scenarios}
                setDuplicateScenarioName={setDuplicateScenarioName}
                setError={setError}
                setIsAddingScenario={setIsAddingScenario}
                setIsDuplicatingScenario={setIsDuplicatingScenario}
                setIsRenamingScenario={setIsRenamingScenario}
                setNewScenarioName={setNewScenarioName}
                setRenameScenarioName={setRenameScenarioName}
                t={t}
              />
            </section>

            {activeScenarioId && (
              <>
                <ScenarioSummaryStrip
                  adjustScenarioCashForHypotheticals={adjustScenarioCashForHypotheticals}
                  baseCurrency={baseCurrency}
                  baselineNetWorth={baselineNetWorth}
                  hasSecondaryTargetPrices={hasSecondaryTargetPrices}
                  hideValues={hideValues}
                  netWorthDelta={netWorthDelta}
                  netWorthDelta2={netWorthDelta2}
                  netWorthDeltaPct={netWorthDeltaPct}
                  netWorthDeltaPct2={netWorthDeltaPct2}
                  scenarioNetWorth={scenarioNetWorth}
                  scenarioNetWorth2={scenarioNetWorth2}
                  setAdjustScenarioCashForHypotheticals={setAdjustScenarioCashForHypotheticals}
                  t={t}
                />

                <div className="whatIfWorkspaceTabs" role="tablist" aria-label={t('whatif.scenarios')}>
                  {workspaceTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeWorkspaceTab === tab.id}
                      className={`whatIfWorkspaceTab${activeWorkspaceTab === tab.id ? ' is-active' : ''}`}
                      onClick={() => setActiveWorkspaceTab(tab.id)}
                    >
                      <span>{tab.label}</span>
                      {Number.isFinite(tab.count) ? <strong>{tab.count}</strong> : null}
                    </button>
                  ))}
                </div>

                {activeWorkspaceTab === 'buys' && <SimulatedBuysTab
                                                    activeScenarioId={activeScenarioId}
                                                    aggregatedHypotheticalBuys={aggregatedHypotheticalBuys}
                                                    batchRemoveHypotheticalBuysForAggregate={batchRemoveHypotheticalBuysForAggregate}
                                                    buyRows={buyRows}
                                                    expandedHypoBuyKeys={expandedHypoBuyKeys}
                                                    hideValues={hideValues}
                                                    hypoBuyAddMenuOpen={hypoBuyAddMenuOpen}
                                                    hypoBuyMenuWrapRef={hypoBuyMenuWrapRef}
                                                    hypoPurchaseFunding={hypoPurchaseFunding}
                                                    hypotheticalAggregateCostSubtotals={hypotheticalAggregateCostSubtotals}
                                                    isBusy={isBusy}
                                                    openHypoBuyModalForAggregate={openHypoBuyModalForAggregate}
                                                    openHypoLineEdit={openHypoLineEdit}
                                                    removeBuyRow={removeBuyRow}
                                                    setExpandedHypoBuyKeys={setExpandedHypoBuyKeys}
                                                    setHypoBuyAddMenuOpen={setHypoBuyAddMenuOpen}
                                                    setHypoBuyCryptoModalOpen={setHypoBuyCryptoModalOpen}
                                                    setHypoBuyCsvModalOpen={setHypoBuyCsvModalOpen}
                                                    setHypoBuyStockModalOpen={setHypoBuyStockModalOpen}
                                                    t={t}
                                                    toggleBuyRowFilled={toggleBuyRowFilled}
                                                    updateHypotheticalBuyComment={updateHypotheticalBuyComment}
                                                  />}

                {activeWorkspaceTab === 'sells' && <SimulatedSellsTab
                                                     activeScenarioId={activeScenarioId}
                                                     aggregatedHypotheticalSellSummary={aggregatedHypotheticalSellSummary}
                                                     batchRemoveHypotheticalSellsForAggregate={batchRemoveHypotheticalSellsForAggregate}
                                                     expandedHypoSellKeys={expandedHypoSellKeys}
                                                     hideValues={hideValues}
                                                     hypoSellAddMenuOpen={hypoSellAddMenuOpen}
                                                     hypoSellMenuWrapRef={hypoSellMenuWrapRef}
                                                     hypotheticalSellMetricsByIndex={hypotheticalSellMetricsByIndex}
                                                     hypotheticalSellSubtotalsByCurrency={hypotheticalSellSubtotalsByCurrency}
                                                     isBusy={isBusy}
                                                     openHypoLineEdit={openHypoLineEdit}
                                                     openHypoSellModalForAggregate={openHypoSellModalForAggregate}
                                                     removeSellRow={removeSellRow}
                                                     sellRows={sellRows}
                                                     setExpandedHypoSellKeys={setExpandedHypoSellKeys}
                                                     setHypoSellAddMenuOpen={setHypoSellAddMenuOpen}
                                                     setHypoSellCryptoModalOpen={setHypoSellCryptoModalOpen}
                                                     setHypoSellCsvModalOpen={setHypoSellCsvModalOpen}
                                                     setHypoSellStockModalOpen={setHypoSellStockModalOpen}
                                                     t={t}
                                                     updateHypotheticalSellComment={updateHypotheticalSellComment}
                                                   />}

                {activeWorkspaceTab === 'targets' && <TargetPricesTab
                                                       activeScenarioId={activeScenarioId}
                                                       cancelTargetPriceEdits={cancelTargetPriceEdits}
                                                       handleExitColumnToggle={handleExitColumnToggle}
                                                       handleTargetPriceFieldKeyDown={handleTargetPriceFieldKeyDown}
                                                       handleWorstColumnToggle={handleWorstColumnToggle}
                                                       hasUnsavedTargetPrices={hasUnsavedTargetPrices}
                                                       hideValues={hideValues}
                                                       isBusy={isBusy}
                                                       resultRows={resultRows}
                                                       saveTargetPricesNow={saveTargetPricesNow}
                                                       setTargetPrice2PctBySymbol={setTargetPrice2PctBySymbol}
                                                       setTargetPricePctBySymbol={setTargetPricePctBySymbol}
                                                       t={t}
                                                       targetExitColumnEnabled={targetExitColumnEnabled}
                                                       targetPrice2PctBySymbol={targetPrice2PctBySymbol}
                                                       targetPricePctBySymbol={targetPricePctBySymbol}
                                                       targetPrices={targetPrices}
                                                       targetSaveUiActive={targetSaveUiActive}
                                                       targetWorstColumnEnabled={targetWorstColumnEnabled}
                                                       unsavedTargetSymbolSet={unsavedTargetSymbolSet}
                                                       updateTargetPrice={updateTargetPrice}
                                                       updateTargetPrice2={updateTargetPrice2}
                                                       updateTargetPrice2Pct={updateTargetPrice2Pct}
                                                       updateTargetPricePct={updateTargetPricePct}
                                                     />}

                {activeWorkspaceTab === 'allocation' && <AllocationTab
                                                          baselineCostBasis={baselineCostBasis}
                                                          baselineTotal={baselineTotal}
                                                          baselineUnrealized={baselineUnrealized}
                                                          baselineUnrealizedPct={baselineUnrealizedPct}
                                                          costBasisDelta={costBasisDelta}
                                                          formatWeightBarLabel={formatWeightBarLabel}
                                                          hasSecondaryTargetPrices={hasSecondaryTargetPrices}
                                                          hideValues={hideValues}
                                                          portfolioValueDelta={portfolioValueDelta}
                                                          portfolioValueDelta2={portfolioValueDelta2}
                                                          scenarioCostBasis={scenarioCostBasis}
                                                          scenarioTotal={scenarioTotal}
                                                          scenarioTotal2={scenarioTotal2}
                                                          scenarioUnrealized={scenarioUnrealized}
                                                          scenarioUnrealized2={scenarioUnrealized2}
                                                          scenarioUnrealizedPct={scenarioUnrealizedPct}
                                                          scenarioUnrealizedPct2={scenarioUnrealizedPct2}
                                                          t={t}
                                                          unrealizedDelta={unrealizedDelta}
                                                          unrealizedDelta2={unrealizedDelta2}
                                                          unrealizedDeltaPct={unrealizedDeltaPct}
                                                          unrealizedDeltaPct2={unrealizedDeltaPct2}
                                                          weightChartRows={weightChartRows}
                                                        />}

                {hypoBuyStockModalOpen && (
                  <StockBuyModal
                    addStockHypotheticalBuyToList={addStockHypotheticalBuyToList}
                    isLoadingStockSymbols={isLoadingStockSymbols}
                    resetStockHypotheticalForm={resetStockHypotheticalForm}
                    setHypoBuyStockModalOpen={setHypoBuyStockModalOpen}
                    setStockForm={setStockForm}
                    stockForm={stockForm}
                    stockHypotheticalQtyRef={stockHypotheticalQtyRef}
                    stockSymbols={stockSymbols}
                    stockSymbolsSorted={stockSymbolsSorted}
                    t={t}
                  />
                )}

                {hypoBuyCryptoModalOpen && (
                  <CryptoBuyModal
                    addCryptoHypotheticalBuyToList={addCryptoHypotheticalBuyToList}
                    cryptoForm={cryptoForm}
                    cryptoHypotheticalQtyRef={cryptoHypotheticalQtyRef}
                    cryptoProducts={cryptoProducts}
                    isLoadingCryptoProducts={isLoadingCryptoProducts}
                    resetCryptoHypotheticalForm={resetCryptoHypotheticalForm}
                    setCryptoForm={setCryptoForm}
                    setHypoBuyCryptoModalOpen={setHypoBuyCryptoModalOpen}
                    t={t}
                  />
                )}

                {hypoLineEdit && (
                  <LineEditModal
                    findHypoLineEditIndex={findHypoLineEditIndex}
                    hideValues={hideValues}
                    hypoLineEdit={hypoLineEdit}
                    isBusy={isBusy}
                    saveHypoLineEdit={saveHypoLineEdit}
                    sellFormAvailableQtyForSymbol={sellFormAvailableQtyForSymbol}
                    sellRows={sellRows}
                    setHypoLineEdit={setHypoLineEdit}
                    t={t}
                  />
                )}

                {hypoBuyCsvModalOpen && (
                  <BuyCsvImportModal
                    activeScenarioId={activeScenarioId}
                    hypoBuyCsvText={hypoBuyCsvText}
                    importHypotheticalBuysFromCsv={importHypotheticalBuysFromCsv}
                    isBusy={isBusy}
                    setHypoBuyCsvModalOpen={setHypoBuyCsvModalOpen}
                    setHypoBuyCsvText={setHypoBuyCsvText}
                    t={t}
                  />
                )}

                {hypoSellCsvModalOpen && (
                  <SellCsvImportModal
                    activeScenarioId={activeScenarioId}
                    hypoSellCsvText={hypoSellCsvText}
                    importHypotheticalSellsFromCsv={importHypotheticalSellsFromCsv}
                    isBusy={isBusy}
                    setHypoSellCsvModalOpen={setHypoSellCsvModalOpen}
                    setHypoSellCsvText={setHypoSellCsvText}
                    t={t}
                  />
                )}

                {hypoSellStockModalOpen && (
                  <StockSellModal
                    addStockHypotheticalSellToList={addStockHypotheticalSellToList}
                    handleStockSellPctChange={handleStockSellPctChange}
                    handleStockSellQtyChange={handleStockSellQtyChange}
                    hideValues={hideValues}
                    hypotheticalBuyQtyForSymbol={hypotheticalBuyQtyForSymbol}
                    hypotheticalSellQtyCommittedForSymbol={hypotheticalSellQtyCommittedForSymbol}
                    livePortfolioQtyForSymbol={livePortfolioQtyForSymbol}
                    portfolioTableRows={portfolioTableRows}
                    resetStockSellForm={resetStockSellForm}
                    sellFormAvailableQtyForSymbol={sellFormAvailableQtyForSymbol}
                    setHypoSellStockModalOpen={setHypoSellStockModalOpen}
                    setStockSellForm={setStockSellForm}
                    stockSellForm={stockSellForm}
                    stockSellHoldingsOptions={stockSellHoldingsOptions}
                    stockSellQtyRef={stockSellQtyRef}
                    t={t}
                  />
                )}

                {hypoSellCryptoModalOpen && (
                  <CryptoSellModal
                    addCryptoHypotheticalSellToList={addCryptoHypotheticalSellToList}
                    cryptoSellForm={cryptoSellForm}
                    cryptoSellHoldingsOptions={cryptoSellHoldingsOptions}
                    cryptoSellQtyRef={cryptoSellQtyRef}
                    handleCryptoSellPctChange={handleCryptoSellPctChange}
                    handleCryptoSellQtyChange={handleCryptoSellQtyChange}
                    hideValues={hideValues}
                    hypotheticalBuyQtyForSymbol={hypotheticalBuyQtyForSymbol}
                    hypotheticalSellQtyCommittedForSymbol={hypotheticalSellQtyCommittedForSymbol}
                    livePortfolioQtyForSymbol={livePortfolioQtyForSymbol}
                    portfolioTableRows={portfolioTableRows}
                    resetCryptoSellForm={resetCryptoSellForm}
                    sellFormAvailableQtyForSymbol={sellFormAvailableQtyForSymbol}
                    setCryptoSellForm={setCryptoSellForm}
                    setHypoSellCryptoModalOpen={setHypoSellCryptoModalOpen}
                    t={t}
                  />
                )}

              </>
            )}
          </>
        )}
        </div>
        {showAutosaveStickyBar && (
          <div className="whatIfStickySaveBar" aria-live="polite">
            <div className="whatIfStickySaveBarInner">
              <div className="whatIfStickySaveLeft">
                {isPersistingInputs ? (
                  <>
                    <span className="whatIfStickySavedText">{t('whatif.autosaveSaving')}</span>
                    <div
                      className="whatIfStickyProgressTrack"
                      role="progressbar"
                      aria-busy="true"
                      aria-valuetext={t('whatif.autosaveSaving')}
                    >
                      <div className="whatIfStickyProgressIndeterminate" aria-hidden="true" />
                    </div>
                  </>
                ) : isDirty ? (
                  <span className="whatIfUnsavedPill">{t('whatif.autosaveUnsaved')}</span>
                ) : (
                  <span className="whatIfStickySavedText">{t('whatif.autosaveSaved')}</span>
                )}
              </div>
            </div>
          </div>
        )}
        {isBusy && !isLoading && (
          <div className="whatIfBusyOverlay" role="status" aria-live="polite">
            <div className="whatIfBusyOverlayCard">
              <div className="whatIfBusySpinner" aria-hidden="true" />
              <div className="whatIfBusyText">
                {isPersistingInputs
                  ? t('whatif.autosaveSaving')
                  : isSaving
                    ? t('modals.saving')
                    : t('app.loadingDashboard')}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
