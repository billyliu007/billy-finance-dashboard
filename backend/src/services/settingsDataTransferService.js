import { randomUUID } from 'node:crypto';
import { replaceAllUserData } from '../repositories/settingsDataTransferRepository.js';

export const SETTINGS_BACKUP_VERSION = 1;
export { listScenarioPlanningExportRows } from '../repositories/settingsDataTransferRepository.js';

export const REPLACE_ALL_DATASET_ORDER = ['holdings', 'cash', 'transactions', 'netWorthHistory', 'scenarioPlanning'];

function isObject(value) {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

function asString(value) {
  return String(value ?? '').trim();
}

function asOptionalString(value) {
  const text = String(value ?? '').trim();
  return text ? text : null;
}

function asFiniteNumber(value, fieldName, { min = Number.NEGATIVE_INFINITY } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min) {
    throw new Error(`${fieldName} must be a valid number${min > Number.NEGATIVE_INFINITY ? ` >= ${min}` : ''}.`);
  }
  return n;
}

function assertIsoDate(date, fieldName) {
  const value = asString(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${fieldName} must be YYYY-MM-DD.`);
  return value;
}

function assertIsoDateTime(value, fieldName) {
  const text = asString(value);
  const ts = Date.parse(text);
  if (!text || !Number.isFinite(ts)) throw new Error(`${fieldName} must be a valid ISO datetime string.`);
  return new Date(ts).toISOString();
}

function getArrayField(payload, fieldName) {
  const list = payload?.[fieldName];
  if (!Array.isArray(list)) throw new Error(`${fieldName} must be an array.`);
  return list;
}

function normalizeCashRows(list) {
  return list.map((row, idx) => {
    if (!isObject(row)) throw new Error(`cash[${idx}] must be an object.`);
    const id = asOptionalString(row.id);
    const currency = asString(row.currency).toUpperCase();
    const name = asString(row.name);
    const balance = asFiniteNumber(row.balance, `cash[${idx}].balance`);
    if (!currency) throw new Error(`cash[${idx}].currency is required.`);
    if (!name) throw new Error(`cash[${idx}].name is required.`);
    return { id, currency, name, balance };
  });
}

function normalizeNetWorthRows(list) {
  return list.map((row, idx) => {
    if (!isObject(row)) throw new Error(`netWorthHistory[${idx}] must be an object.`);
    const date = assertIsoDate(row.date, `netWorthHistory[${idx}].date`);
    const recordedAtUtc = assertIsoDateTime(row.recordedAtUtc, `netWorthHistory[${idx}].recordedAtUtc`);
    const netWorthCny = asFiniteNumber(row.netWorthCny ?? row.netWorth, `netWorthHistory[${idx}].netWorthCny`);
    const netWorthUsd =
      row.netWorthUsd == null || row.netWorthUsd === ''
        ? null
        : asFiniteNumber(row.netWorthUsd, `netWorthHistory[${idx}].netWorthUsd`);
    return { date, recordedAtUtc, netWorthCny, netWorthUsd };
  });
}

function normalizeHoldingRows(list) {
  return list.map((row, idx) => {
    if (!isObject(row)) throw new Error(`holdings[${idx}] must be an object.`);
    const symbol = asString(row.symbol).toUpperCase();
    const category = asString(row.category);
    const currency = asString(row.currency || 'USD').toUpperCase();
    const qty = asFiniteNumber(row.qty, `holdings[${idx}].qty`, { min: 0 });
    const purchasePrice = asFiniteNumber(row.purchasePrice, `holdings[${idx}].purchasePrice`, { min: 0 });
    const marketProvider = asOptionalString(row.marketProvider);
    const marketInstrumentId = asOptionalString(row.marketInstrumentId);
    if (!symbol) throw new Error(`holdings[${idx}].symbol is required.`);
    if (!category) throw new Error(`holdings[${idx}].category is required.`);
    const archivedAt = row.archivedAt ? assertIsoDateTime(row.archivedAt, `holdings[${idx}].archivedAt`) : null;
    return { symbol, category, currency, qty, purchasePrice, marketProvider, marketInstrumentId, archivedAt };
  });
}

function normalizeTransactionRows(list) {
  return list.map((row, idx) => {
    if (!isObject(row)) throw new Error(`transactions[${idx}] must be an object.`);
    const symbol = asString(row.symbol).toUpperCase();
    const type = asString(row.type).toUpperCase();
    const affectsHoldings =
      row.affectsHoldings == null ? true : row.affectsHoldings === true || row.affectsHoldings === 'true';
    const txDate = assertIsoDate(row.txDate, `transactions[${idx}].txDate`);
    const qty = asFiniteNumber(row.qty, `transactions[${idx}].qty`, { min: 0 });
    const avgCostPerUnit = asFiniteNumber(row.avgCostPerUnit, `transactions[${idx}].avgCostPerUnit`, { min: 0 });
    const feeFlat =
      row.feeFlat == null || row.feeFlat === ''
        ? null
        : asFiniteNumber(row.feeFlat, `transactions[${idx}].feeFlat`, { min: 0 });
    const costBasisPerUnit =
      row.costBasisPerUnit == null || row.costBasisPerUnit === ''
        ? null
        : asFiniteNumber(row.costBasisPerUnit, `transactions[${idx}].costBasisPerUnit`, { min: 0 });
    const notes = asOptionalString(row.notes);
    const isRecurring = type === 'BUY' && (row.isRecurring === true || row.isRecurring === 'true');
    const deductCashId = asOptionalString(row.deductCashId);
    const creditCashId = asOptionalString(row.creditCashId);
    if (!symbol) throw new Error(`transactions[${idx}].symbol is required.`);
    if (type !== 'BUY' && type !== 'SELL') throw new Error(`transactions[${idx}].type must be BUY or SELL.`);
    if (qty <= 0) throw new Error(`transactions[${idx}].qty must be > 0.`);
    if (deductCashId && creditCashId) throw new Error(`transactions[${idx}] cannot set both deductCashId and creditCashId.`);
    const archiveId = asOptionalString(row.archiveId);
    return { symbol, type, affectsHoldings, txDate, qty, avgCostPerUnit, feeFlat, costBasisPerUnit, notes, isRecurring, deductCashId, creditCashId, archiveId };
  });
}

function normalizeArchiveRows(list) {
  return list.map((row, idx) => {
    if (!isObject(row)) throw new Error(`positionArchives[${idx}] must be an object.`);
    const id = asString(row.id);
    const symbol = asString(row.symbol).toUpperCase();
    const category = asString(row.category);
    if (!id) throw new Error(`positionArchives[${idx}].id is required.`);
    if (!symbol) throw new Error(`positionArchives[${idx}].symbol is required.`);
    if (!category) throw new Error(`positionArchives[${idx}].category is required.`);
    return {
      id,
      symbol,
      category,
      currency: asString(row.currency || 'USD').toUpperCase(),
      baseQty: asFiniteNumber(row.baseQty ?? 0, `positionArchives[${idx}].baseQty`, { min: 0 }),
      baseAvgCost: asFiniteNumber(row.baseAvgCost ?? 0, `positionArchives[${idx}].baseAvgCost`, { min: 0 }),
      archivedAt: assertIsoDateTime(row.archivedAt, `positionArchives[${idx}].archivedAt`),
    };
  });
}

function normalizeScenarioRows(list) {
  return list.map((row, idx) => {
    if (!isObject(row)) throw new Error(`scenarioPlanning.scenarios[${idx}] must be an object.`);
    const id = asOptionalString(row.id);
    const name = asString(row.name);
    if (!name) throw new Error(`scenarioPlanning.scenarios[${idx}].name is required.`);
    if (name.length > 120) throw new Error(`scenarioPlanning.scenarios[${idx}].name must be 120 chars or fewer.`);
    const isActive = Boolean(row.isActive);
    const targetPrices = (Array.isArray(row.targetPrices) ? row.targetPrices : []).map((item, itemIdx) => {
      if (!isObject(item)) throw new Error(`scenarioPlanning.scenarios[${idx}].targetPrices[${itemIdx}] must be an object.`);
      const symbol = asString(item.symbol).toUpperCase();
      const targetPrice = asFiniteNumber(
        item.targetPrice,
        `scenarioPlanning.scenarios[${idx}].targetPrices[${itemIdx}].targetPrice`,
        { min: 0 },
      );
      const targetPrice2 =
        item.targetPrice2 == null || item.targetPrice2 === ''
          ? 0
          : asFiniteNumber(
              item.targetPrice2,
              `scenarioPlanning.scenarios[${idx}].targetPrices[${itemIdx}].targetPrice2`,
              { min: 0 },
            );
      const currency = asOptionalString(item.currency)?.toUpperCase() ?? null;
      if (!symbol) throw new Error(`scenarioPlanning.scenarios[${idx}].targetPrices[${itemIdx}].symbol is required.`);
      return { symbol, targetPrice, targetPrice2, currency };
    });
    const hypotheticalPurchases = (Array.isArray(row.hypotheticalPurchases) ? row.hypotheticalPurchases : []).map(
      (item, itemIdx) => {
        if (!isObject(item)) {
          throw new Error(`scenarioPlanning.scenarios[${idx}].hypotheticalPurchases[${itemIdx}] must be an object.`);
        }
        const symbol = asString(item.symbol).toUpperCase();
        const qty = asFiniteNumber(
          item.qty,
          `scenarioPlanning.scenarios[${idx}].hypotheticalPurchases[${itemIdx}].qty`,
          { min: 0 },
        );
        const buyPrice = asFiniteNumber(
          item.buyPrice,
          `scenarioPlanning.scenarios[${idx}].hypotheticalPurchases[${itemIdx}].buyPrice`,
          { min: 0 },
        );
        const currency = asOptionalString(item.currency)?.toUpperCase() ?? null;
        const comment = asOptionalString(item.comment);
        if (!symbol) {
          throw new Error(`scenarioPlanning.scenarios[${idx}].hypotheticalPurchases[${itemIdx}].symbol is required.`);
        }
        if (qty <= 0) {
          throw new Error(`scenarioPlanning.scenarios[${idx}].hypotheticalPurchases[${itemIdx}].qty must be > 0.`);
        }
        return { symbol, qty, buyPrice, currency, comment };
      },
    );
    const hypotheticalSales = (Array.isArray(row.hypotheticalSales) ? row.hypotheticalSales : []).map((item, itemIdx) => {
      if (!isObject(item)) throw new Error(`scenarioPlanning.scenarios[${idx}].hypotheticalSales[${itemIdx}] must be an object.`);
      const symbol = asString(item.symbol).toUpperCase();
      const qty = asFiniteNumber(item.qty, `scenarioPlanning.scenarios[${idx}].hypotheticalSales[${itemIdx}].qty`, { min: 0 });
      const sellPrice = asFiniteNumber(
        item.sellPrice,
        `scenarioPlanning.scenarios[${idx}].hypotheticalSales[${itemIdx}].sellPrice`,
        { min: 0 },
      );
      const feeFlat =
        item.feeFlat == null || item.feeFlat === ''
          ? null
          : asFiniteNumber(item.feeFlat, `scenarioPlanning.scenarios[${idx}].hypotheticalSales[${itemIdx}].feeFlat`, { min: 0 });
      const currency = asOptionalString(item.currency)?.toUpperCase() ?? null;
      const comment = asOptionalString(item.comment);
      if (!symbol) throw new Error(`scenarioPlanning.scenarios[${idx}].hypotheticalSales[${itemIdx}].symbol is required.`);
      if (qty <= 0) throw new Error(`scenarioPlanning.scenarios[${idx}].hypotheticalSales[${itemIdx}].qty must be > 0.`);
      return { symbol, qty, sellPrice, feeFlat, currency, comment };
    });
    return { id, name, isActive, targetPrices, hypotheticalPurchases, hypotheticalSales };
  });
}

export function buildSettingsExportPayload({ cashRows, netWorthRows, holdingsRows, transactionRows, archiveRows = [], scenarios = [] }) {
  return {
    version: SETTINGS_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    cash: (cashRows || []).map((row) => ({
      id: row.id ?? null,
      currency: String(row.currency || '').toUpperCase(),
      name: String(row.name || ''),
      balance: Number(row.balance ?? 0),
    })),
    netWorthHistory: (netWorthRows || []).map((row) => ({
      date: String(row.date || ''),
      recordedAtUtc: String(row.recordedAtUtc || ''),
      netWorthCny: Number(row.netWorthCny ?? 0),
      netWorthUsd: row.netWorthUsd == null ? null : Number(row.netWorthUsd),
    })),
    holdings: (holdingsRows || []).map((row) => ({
      symbol: String(row.symbol || '').toUpperCase(),
      category: String(row.category || ''),
      currency: String(row.currency || 'USD').toUpperCase(),
      qty: Number(row.qty ?? 0),
      purchasePrice: Number(row.purchasePrice ?? 0),
      marketProvider: row.marketProvider ?? null,
      marketInstrumentId: row.marketInstrumentId ?? null,
      archivedAt: row.archivedAt ? new Date(row.archivedAt).toISOString() : null,
    })),
    positionArchives: (archiveRows || []).map((row) => ({
      id: row.id,
      symbol: String(row.symbol || '').toUpperCase(),
      category: String(row.category || ''),
      currency: String(row.currency || 'USD').toUpperCase(),
      baseQty: Number(row.baseQty ?? 0),
      baseAvgCost: Number(row.baseAvgCost ?? 0),
      archivedAt: row.archivedAt,
    })),
    transactions: (transactionRows || []).map((row) => ({
      symbol: String(row.symbol || '').toUpperCase(),
      type: String(row.type || '').toUpperCase(),
      affectsHoldings: Boolean(row.affectsHoldings),
      txDate: String(row.txDate || ''),
      qty: Number(row.qty ?? 0),
      avgCostPerUnit: Number(row.avgCostPerUnit ?? 0),
      feeFlat: row.feeFlat == null ? null : Number(row.feeFlat),
      costBasisPerUnit: row.costBasisPerUnit == null ? null : Number(row.costBasisPerUnit),
      notes: row.notes ?? null,
      isRecurring: Boolean(row.isRecurring),
      deductCashId: row.deductCashId ?? null,
      creditCashId: row.creditCashId ?? null,
      archiveId: row.archiveId ?? null,
      createdAtUtc: row.createdAtUtc ?? null,
    })),
    scenarioPlanning: {
      scenarios,
    },
  };
}

export function normalizeSettingsImportPayload(input) {
  const payload = isObject(input?.backup) ? input.backup : input;
  if (!isObject(payload)) throw new Error('Import payload must be an object.');
  const version = Number(payload.version);
  if (!Number.isFinite(version) || version !== SETTINGS_BACKUP_VERSION) {
    throw new Error(`Unsupported backup version. Expected ${SETTINGS_BACKUP_VERSION}.`);
  }
  const cash = normalizeCashRows(getArrayField(payload, 'cash'));
  const netWorthHistory = normalizeNetWorthRows(getArrayField(payload, 'netWorthHistory'));
  const holdings = normalizeHoldingRows(getArrayField(payload, 'holdings'));
  const transactions = normalizeTransactionRows(getArrayField(payload, 'transactions'));
  const scenarios = normalizeScenarioRows(payload?.scenarioPlanning?.scenarios || []);
  // Optional (added with archived rounds); older backups simply have none.
  const positionArchives = normalizeArchiveRows(Array.isArray(payload.positionArchives) ? payload.positionArchives : []);
  return { version, cash, netWorthHistory, holdings, transactions, positionArchives, scenarioPlanning: { scenarios } };
}

/**
 * Turn a normalized backup into rows ready to insert: every cash account, archive and scenario
 * gets a fresh id, and transactions / scenario rows are pointed at those new ids.
 * Pure (ids come from `newId`), so it can be unit tested.
 */
export function buildReplaceAllRows(normalized, newId = randomUUID) {
  const cashIdMap = new Map();
  const cash = normalized.cash.map((row) => {
    const id = newId();
    if (row.id) cashIdMap.set(row.id, id);
    return { id, currency: row.currency, name: row.name, balance: row.balance };
  });

  const archiveIdMap = new Map();
  const positionArchives = normalized.positionArchives.map((row) => {
    const id = newId();
    archiveIdMap.set(row.id, id);
    return { ...row, id };
  });

  const transactions = normalized.transactions.map((row, index) => {
    const deductCashId = row.deductCashId ? cashIdMap.get(row.deductCashId) : null;
    const creditCashId = row.creditCashId ? cashIdMap.get(row.creditCashId) : null;
    if (row.deductCashId && !deductCashId) {
      throw new Error(`transactions[${index}].deductCashId does not match any cash.id in this backup.`);
    }
    if (row.creditCashId && !creditCashId) {
      throw new Error(`transactions[${index}].creditCashId does not match any cash.id in this backup.`);
    }
    const archiveId = row.archiveId ? archiveIdMap.get(row.archiveId) : null;
    if (row.archiveId && !archiveId) {
      throw new Error(`transactions[${index}].archiveId does not match any positionArchives.id in this backup.`);
    }
    return {
      symbol: row.symbol,
      type: row.type,
      affectsHoldings: row.affectsHoldings,
      txDate: row.txDate,
      qty: row.qty,
      avgCostPerUnit: row.avgCostPerUnit,
      feeFlat: row.feeFlat,
      deductCashId,
      creditCashId,
      costBasisPerUnit: row.costBasisPerUnit,
      notes: row.notes,
      isRecurring: row.isRecurring,
      archiveId,
    };
  });

  const scenarios = [];
  const targetPrices = [];
  const hypotheticalPurchases = [];
  const hypotheticalSales = [];
  for (const scenario of normalized.scenarioPlanning.scenarios) {
    const scenarioId = newId();
    scenarios.push({ id: scenarioId, name: scenario.name, isActive: scenario.isActive });
    scenario.targetPrices.forEach((row) => targetPrices.push({ scenarioId, ...row }));
    scenario.hypotheticalPurchases.forEach((row) => hypotheticalPurchases.push({ scenarioId, ...row }));
    scenario.hypotheticalSales.forEach((row) => hypotheticalSales.push({ scenarioId, ...row }));
  }

  return {
    holdings: normalized.holdings,
    cash,
    positionArchives,
    transactions,
    netWorthHistory: normalized.netWorthHistory,
    scenarios,
    targetPrices,
    hypotheticalPurchases,
    hypotheticalSales,
  };
}

export async function importSettingsDataReplaceAll({ userId, backup }) {
  const uid = asString(userId);
  if (!uid) throw new Error('Missing user id.');
  const normalized = normalizeSettingsImportPayload(backup);
  await replaceAllUserData(uid, buildReplaceAllRows(normalized));

  return {
    ok: true,
    mode: 'replace-all',
    imported: {
      cash: normalized.cash.length,
      netWorthHistory: normalized.netWorthHistory.length,
      holdings: normalized.holdings.length,
      transactions: normalized.transactions.length,
      scenarios: normalized.scenarioPlanning.scenarios.length,
    },
  };
}
