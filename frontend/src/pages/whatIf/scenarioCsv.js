/** CSV import of simulated buys / sells for the Scenario planning page. */
import { num } from './scenarioHelpers.js';
import { normalizeText } from '../../utils/strings.js';

export function normalizeHypoBuyCsvHeaderCell(cell) {
  return String(cell || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

export function mapHypoBuyCsvHeaderToKey(normalized) {
  const map = {
    assetclass: 'assetClass',
    type: 'assetClass',
    asset_type: 'assetClass',
    class: 'assetClass',
    symbol: 'symbol',
    ticker: 'symbol',
    qty: 'qty',
    quantity: 'qty',
    buyprice: 'buyPrice',
    buy_price: 'buyPrice',
    price: 'buyPrice',
    avg_cost: 'buyPrice',
    avgcost: 'buyPrice',
    cost_per_unit: 'buyPrice',
    currency: 'currency',
    ccy: 'currency',
    quote: 'currency',
    note: 'comment',
    notes: 'comment',
    memo: 'comment',
    remark: 'comment',
    remarks: 'comment',
    line_comment: 'comment',
    comment: 'comment',
  };
  return map[normalized] || null;
}

export function parseHypoBuyCsvQuotedLine(line) {
  const result = [];
  let i = 0;
  let field = '';
  let inQuotes = false;
  while (i < line.length) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += c;
      i++;
    } else if (c === ',') {
      result.push(field.trim());
      field = '';
      i++;
    } else if (c === '"') {
      inQuotes = true;
      i++;
    } else {
      field += c;
      i++;
    }
  }
  result.push(field.trim());
  return result;
}

export function splitHypoBuyCsvLine(line, delimiter) {
  if (delimiter === '\t') {
    return line.split('\t').map((c) => c.trim());
  }
  return parseHypoBuyCsvQuotedLine(line);
}

export function detectHypoBuyCsvDelimiter(line) {
  const hasTab = line.includes('\t');
  const hasComma = line.includes(',');
  if (hasTab && !hasComma) return '\t';
  return ',';
}

export function normalizeHypoBuyCsvAssetClass(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (['stock', 'stocks', 'equity', 's'].includes(s)) return 'stock';
  if (['crypto', 'c', 'coin'].includes(s)) return 'crypto';
  return '';
}

/**
 * Parses simulated-buy bulk CSV/TSV. Header row required: assetClass, symbol, qty, buyPrice; currency and comment optional.
 * @returns {{ ok: true, rows: Array<{ assetClass: string, symbol: string, qty: number, buyPrice: number, currency: string, comment: string }> } | { ok: false, messageKey: string, vars: Record<string, string|number> }}
 */
export function parseHypotheticalBuyCsv(text) {
  const raw = String(text || '').replace(/^\uFEFF/, '');
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return { ok: false, messageKey: 'whatif.hypoBuyCsvErrNeedRows', vars: {} };
  }
  const delim = detectHypoBuyCsvDelimiter(lines[0]);
  const headerCells = splitHypoBuyCsvLine(lines[0], delim).map(normalizeHypoBuyCsvHeaderCell);
  const col = {};
  for (let i = 0; i < headerCells.length; i++) {
    const key = mapHypoBuyCsvHeaderToKey(headerCells[i]);
    if (key) col[key] = i;
  }
  const required = ['assetClass', 'symbol', 'qty', 'buyPrice'];
  for (const req of required) {
    if (col[req] == null) {
      return { ok: false, messageKey: 'whatif.hypoBuyCsvErrMissingHeader', vars: { field: req } };
    }
  }
  const rows = [];
  for (let li = 1; li < lines.length; li++) {
    const lineNo = li + 1;
    const cells = splitHypoBuyCsvLine(lines[li], delim);
    const assetClass = normalizeHypoBuyCsvAssetClass(cells[col.assetClass] ?? '');
    const symbol = normalizeText(cells[col.symbol] ?? '').toUpperCase();
    const qty = num(cells[col.qty]);
    const buyPrice = num(cells[col.buyPrice]);
    let currency = col.currency != null ? String(cells[col.currency] ?? '').trim() : '';
    currency = currency.toUpperCase() || 'USD';

    if (!assetClass) {
      return { ok: false, messageKey: 'whatif.hypoBuyCsvErrBadAssetClass', vars: { line: lineNo } };
    }
    if (!symbol) {
      return { ok: false, messageKey: 'whatif.hypoBuyCsvErrBadSymbol', vars: { line: lineNo } };
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      return { ok: false, messageKey: 'whatif.hypoBuyCsvErrBadQty', vars: { line: lineNo } };
    }
    if (!Number.isFinite(buyPrice) || buyPrice < 0) {
      return { ok: false, messageKey: 'whatif.hypoBuyCsvErrBadPrice', vars: { line: lineNo } };
    }
    if (assetClass === 'stock') {
      currency = 'USD';
    }
    let comment = '';
    if (col.comment != null) {
      comment = String(cells[col.comment] ?? '').trim();
    }
    rows.push({ assetClass, symbol, qty, buyPrice, currency, comment });
  }
  if (rows.length === 0) {
    return { ok: false, messageKey: 'whatif.hypoBuyCsvErrNoValidRows', vars: {} };
  }
  return { ok: true, rows };
}

export function mapHypoSellCsvHeaderToKey(normalized) {
  const map = {
    assetclass: 'assetClass',
    type: 'assetClass',
    asset_type: 'assetClass',
    class: 'assetClass',
    symbol: 'symbol',
    ticker: 'symbol',
    qty: 'qty',
    quantity: 'qty',
    sellprice: 'sellPrice',
    sell_price: 'sellPrice',
    price: 'sellPrice',
    currency: 'currency',
    ccy: 'currency',
    quote: 'currency',
    note: 'comment',
    notes: 'comment',
    memo: 'comment',
    remark: 'comment',
    remarks: 'comment',
    line_comment: 'comment',
    comment: 'comment',
  };
  return map[normalized] || null;
}

/**
 * Parses simulated-sell bulk CSV/TSV. Header row required: assetClass, symbol, qty, sellPrice; currency and comment optional.
 * @returns {{ ok: true, rows: Array<{ assetClass: string, symbol: string, qty: number, sellPrice: number, currency: string, comment: string }> } | { ok: false, messageKey: string, vars: Record<string, string|number> }}
 */
export function parseHypotheticalSellCsv(text) {
  const raw = String(text || '').replace(/^\uFEFF/, '');
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return { ok: false, messageKey: 'whatif.hypoBuyCsvErrNeedRows', vars: {} };
  }
  const delim = detectHypoBuyCsvDelimiter(lines[0]);
  const headerCells = splitHypoBuyCsvLine(lines[0], delim).map(normalizeHypoBuyCsvHeaderCell);
  const col = {};
  for (let i = 0; i < headerCells.length; i++) {
    const key = mapHypoSellCsvHeaderToKey(headerCells[i]);
    if (key) col[key] = i;
  }
  const required = ['assetClass', 'symbol', 'qty', 'sellPrice'];
  for (const req of required) {
    if (col[req] == null) {
      return { ok: false, messageKey: 'whatif.hypoSellCsvErrMissingHeader', vars: { field: req } };
    }
  }
  const rows = [];
  for (let li = 1; li < lines.length; li++) {
    const lineNo = li + 1;
    const cells = splitHypoBuyCsvLine(lines[li], delim);
    const assetClass = normalizeHypoBuyCsvAssetClass(cells[col.assetClass] ?? '');
    const symbol = normalizeText(cells[col.symbol] ?? '').toUpperCase();
    const qty = num(cells[col.qty]);
    const sellPrice = num(cells[col.sellPrice]);
    let currency = col.currency != null ? String(cells[col.currency] ?? '').trim() : '';
    currency = currency.toUpperCase() || 'USD';

    if (!assetClass) {
      return { ok: false, messageKey: 'whatif.hypoBuyCsvErrBadAssetClass', vars: { line: lineNo } };
    }
    if (!symbol) {
      return { ok: false, messageKey: 'whatif.hypoBuyCsvErrBadSymbol', vars: { line: lineNo } };
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      return { ok: false, messageKey: 'whatif.hypoBuyCsvErrBadQty', vars: { line: lineNo } };
    }
    if (!Number.isFinite(sellPrice) || sellPrice < 0) {
      return { ok: false, messageKey: 'whatif.hypoSellCsvErrBadPrice', vars: { line: lineNo } };
    }
    if (assetClass === 'stock') {
      currency = 'USD';
    }
    let comment = '';
    if (col.comment != null) {
      comment = String(cells[col.comment] ?? '').trim();
    }
    rows.push({ assetClass, symbol, qty, sellPrice, currency, comment });
  }
  if (rows.length === 0) {
    return { ok: false, messageKey: 'whatif.hypoBuyCsvErrNoValidRows', vars: {} };
  }
  return { ok: true, rows };
}
