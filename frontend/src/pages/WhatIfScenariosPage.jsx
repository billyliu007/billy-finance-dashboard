import { useEffect, useMemo, useRef, useState } from 'react';
import { deleteJson, fetchJson, postJson, putJson } from '../utils/api.js';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import { useDashboard } from '../contexts/DashboardContext.jsx';
import { useDebouncedSearch } from '../hooks/useDebouncedSearch.js';
import {
  cloneSyncedTargetRows,
  computeInputsHash,
  num,
  EMPTY_WHATIF_INPUTS_HASH,
  emptyStockForm,
  emptyCryptoForm,
  holdingAssetClass,
  emptyStockSellForm,
  emptyCryptoSellForm,
  mapApiHypotheticalPurchasesToBuyRows,
  mapApiHypotheticalSalesToSellRows,
} from './whatIf/scenarioHelpers.js';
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
import { useScenarioResults } from './whatIf/hooks/useScenarioResults.js';
import { useSimulatedTradeEditing } from './whatIf/hooks/useSimulatedTradeEditing.js';
import { useTargetPriceSaving } from './whatIf/hooks/useTargetPriceSaving.js';
import { useScenarioInputs } from './whatIf/hooks/useScenarioInputs.js';
import { useSellQuantityHelpers } from './whatIf/hooks/useSellQuantityHelpers.js';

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

  const {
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
  } = useSellQuantityHelpers({
    activeScenarioId,
    buyRows,
    portfolioTableRows,
    sellRows,
    setCryptoSellForm,
    setError,
    setStockSellForm,
    stockForm,
    t,
  });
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

  const {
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
  } = useScenarioInputs({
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
  });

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

  const {
    cancelTargetPriceEdits,
    handleExitColumnToggle,
    handleWorstColumnToggle,
    saveAfterHypotheticalChange,
    saveTargetPricesNow,
  } = useTargetPriceSaving({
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
  });

  function handleTargetPriceFieldKeyDown(e) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    void saveTargetPricesNow();
  }

  const {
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
  } = useSimulatedTradeEditing({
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
  });

  const {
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
  } = useScenarioResults({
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
  });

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
