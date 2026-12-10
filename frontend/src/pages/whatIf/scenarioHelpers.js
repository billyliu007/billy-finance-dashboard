/** Pure helpers for the Scenario planning page (targets, simulated buys/sells, cash buckets). */

export function cloneSyncedTargetRows(rows) {
  return (rows || []).map((r) => ({
    symbol: String(r?.symbol || '').trim().toUpperCase(),
    targetPrice: r.targetPrice,
    targetPrice2: r.targetPrice2,
    currency: r.currency ?? '',
  }));
}

/** Strip worst and/or exit fields before persist when that column is turned off in the UI. */
export function applyTargetColumnMaskToRows(rows, worstEnabled, exitEnabled) {
  return (rows || []).map((r) => ({
    symbol: String(r?.symbol || '').trim().toUpperCase(),
    targetPrice: worstEnabled ? r.targetPrice : '',
    targetPrice2: exitEnabled ? r.targetPrice2 : '',
    currency: r.currency ?? '',
  }));
}

export function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Controlled target price fields: preserve partial decimals (e.g. "0.") while typing.
 * Using num("0.") yields 0 and the trailing dot is lost on the next render, so values like 0.9 cannot be entered.
 */
export function coerceTargetPriceInputValue(raw) {
  if (raw === '' || raw == null) return '';
  const s = String(raw);
  if (s === '.' || s === '-' || s === '-.') return s;
  if (s.endsWith('.')) return s;
  const n = Number(s);
  return Number.isFinite(n) ? n : s;
}

/** Same as `computeInputsHash([], [], [])` for empty editor state. */
export const EMPTY_WHATIF_INPUTS_HASH = JSON.stringify({ targetRows: [], purchaseRows: [], saleRows: [] });

/** Default sell-price text from portfolio row market price (dashboard live quote). */
export function marketPriceDefaultStringForSymbol(tableRows, symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  if (!sym) return '';
  const row = (tableRows || []).find((r) => String(r.symbol || '').trim().toUpperCase() === sym);
  const p = num(row?.currentPrice);
  if (!(p > 0)) return '';
  let s = p.toFixed(8);
  if (s.includes('.')) s = s.replace(/\.?0+$/, '');
  return s;
}

/** Match RecordSaleModal: floor qty at 8 dp so slider % does not overshoot max sellable. */
export function roundDownSellQty(value, decimals = 8) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  const factor = 10 ** decimals;
  return Math.floor(n * factor) / factor;
}

/** Same positive-target rule as `computeInputsHash` target slice: only prices > 0 count. */
export function normalizedPositiveTargetFromRows(rows, symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  const row = (rows || []).find((x) => String(x?.symbol || '').trim().toUpperCase() === sym);
  const p = num(row?.targetPrice);
  return p > 0 ? p : null;
}

export function normalizedPositiveTarget2FromRows(rows, symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  const row = (rows || []).find((x) => String(x?.symbol || '').trim().toUpperCase() === sym);
  const p = num(row?.targetPrice2);
  return p > 0 ? p : null;
}

/** Rebuild TP2 % inputs from target rows and scenario result rows (baseline price). */
export function buildTargetPrice2PctMap(targetRows, baselineRows) {
  const pct2 = {};
  for (const row of baselineRows || []) {
    const sym = String(row.symbol || '').toUpperCase();
    if (!sym) continue;
    const tr = (targetRows || []).find((x) => String(x.symbol).toUpperCase() === sym);
    const baseline = num(row.baselinePrice);
    const t2 = num(tr?.targetPrice2);
    pct2[sym] = baseline > 0 && t2 > 0 ? (((t2 - baseline) / baseline) * 100).toFixed(2) : '';
  }
  return pct2;
}

export function buildTargetPricePctMap(targetRows, baselineRows) {
  const pct = {};
  for (const row of baselineRows || []) {
    const sym = String(row.symbol || '').toUpperCase();
    if (!sym) continue;
    const tr = (targetRows || []).find((x) => String(x.symbol).toUpperCase() === sym);
    const baseline = num(row.baselinePrice);
    const targetNum = num(tr?.targetPrice);
    pct[sym] =
      baseline > 0 && tr?.targetPrice !== '' && tr?.targetPrice != null
        ? (((targetNum - baseline) / baseline) * 100).toFixed(2)
        : '';
  }
  return pct;
}

export function formatPriceNumber(value, currency = 'USD') {
  const code = String(currency || 'USD').trim().toUpperCase();
  const locale = code === 'CNY' || code === 'RMB' ? 'zh-CN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
  }).format(num(value));
}

/** USD, USDT, USDC share $ in target-price simulation UI; other codes use Intl narrow symbol. */
export function targetSimulationCurrencyPrefix(currency) {
  const c = String(currency || 'USD').trim().toUpperCase();
  if (c === 'USD' || c === 'USDT' || c === 'USDC') return '$';
  try {
    const parts = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: c,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? '';
  } catch {
    return '';
  }
}

export function relativeTimeToken(timestampMs, nowMs = Date.now()) {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return null;
  const deltaMs = Math.max(0, nowMs - timestampMs);
  const deltaSec = Math.round(deltaMs / 1000);
  if (deltaSec < 10) return 'just_now';
  if (deltaSec < 60) return `${deltaSec}s`;
  const deltaMin = Math.round(deltaSec / 60);
  if (deltaMin < 60) return `${deltaMin}m`;
  const deltaHr = Math.round(deltaMin / 60);
  if (deltaHr < 24) return `${deltaHr}h`;
  const deltaDay = Math.round(deltaHr / 24);
  return `${deltaDay}d`;
}

export function emptyStockForm() {
  return { query: '', selectedSymbol: '', qty: '', buyPrice: '', comment: '' };
}

export function emptyCryptoForm() {
  return { query: '', selectedProductId: '', qty: '', buyPrice: '', comment: '' };
}

export function inferAssetClass(row) {
  const currency = String(row?.currency || '').trim().toUpperCase();
  if (currency === 'USDT' || currency === 'USDC') return 'crypto';
  return 'stock';
}

/** Prefer portfolio row category for stock vs crypto (aligns with dashboard table). */
export function holdingAssetClass(row) {
  if (/crypto/i.test(String(row?.category || ''))) return 'crypto';
  if (/stock/i.test(String(row?.category || ''))) return 'stock';
  return inferAssetClass(row);
}

export function hypotheticalBuyQuoteCurrency(row) {
  if (row?.assetClass === 'stock') return 'USD';
  return String(row?.currency || 'USD').trim().toUpperCase() || 'USD';
}

/** USDT/USDC treated as USD for “Totals by asset” so stablecoin lines merge per symbol. */
export function aggregateHypotheticalQuoteBucket(quoteCode) {
  const c = String(quoteCode || 'USD').trim().toUpperCase() || 'USD';
  if (c === 'USDT' || c === 'USDC') return 'USD';
  return c;
}

/** One row per (symbol, quote bucket): summed qty, cost, and volume-weighted avg price. */
export function aggregateHypotheticalBuyRows(rows) {
  const map = new Map();
  for (const row of rows || []) {
    const sym = String(row?.symbol || '').trim().toUpperCase();
    if (!sym) continue;
    const q = num(row.qty);
    if (!(q > 0)) continue;
    const quoteCcy = hypotheticalBuyQuoteCurrency(row);
    const bucketCcy = aggregateHypotheticalQuoteBucket(quoteCcy);
    const key = `${sym}\0${bucketCcy}`;
    const lineCost = q * num(row.buyPrice);
    if (!Number.isFinite(lineCost)) continue;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { symbol: sym, currency: bucketCcy, totalQty: q, totalCost: lineCost });
    } else {
      prev.totalQty += q;
      prev.totalCost += lineCost;
    }
  }
  return Array.from(map.values())
    .map((r) => ({
      ...r,
      avgCost: r.totalQty > 0 ? r.totalCost / r.totalQty : 0,
    }))
    .sort((a, b) => a.symbol.localeCompare(b.symbol));
}

/** Stable key for grouping buy lines with `aggregateHypotheticalBuyRows`. */
export function hypoBuyAggregateKey(row) {
  const sym = String(row?.symbol || '').trim().toUpperCase();
  if (!sym) return '';
  const quoteCcy = hypotheticalBuyQuoteCurrency(row);
  const bucketCcy = aggregateHypotheticalQuoteBucket(quoteCcy);
  return `${sym}\0${bucketCcy}`;
}

/** Grouping key for hypothetical sell rows (same as legacy aggregate totals). */
export function hypoSellAggregateKey(row) {
  const sym = String(row?.symbol || '').trim().toUpperCase();
  if (!sym) return '';
  const quoteCcy = row?.assetClass === 'stock' ? 'USD' : String(row?.currency || 'USD').trim().toUpperCase() || 'USD';
  const bucketCcy = aggregateHypotheticalQuoteBucket(quoteCcy);
  return `${sym}\0${bucketCcy}`;
}

/**
 * Per-(symbol, quote) rollups: weighted avg sell & cost, summed proceeds, realized P/L and return %.
 * `metricsByIndex` must align with `sellRows` (from `hypotheticalSellRowMetricsSequence`).
 */
export function buildAggregatedHypotheticalSellSummary(sellRows, metricsByIndex) {
  const map = new Map();
  (sellRows || []).forEach((row, index) => {
    const key = hypoSellAggregateKey(row);
    if (!key) return;
    const q = num(row.qty);
    if (!(q > 0)) return;
    const m = Array.isArray(metricsByIndex) ? metricsByIndex[index] : null;
    const proceeds = m?.proceeds ?? Math.max(0, q * num(row.sellPrice));
    const costPu = m?.costPerUnit ?? 0;
    const costSold = q * costPu;
    const realizedPl = m?.realizedPl ?? proceeds - costSold;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { totalQty: q, totalProceeds: proceeds, totalCostSold: costSold, totalRealizedPl: realizedPl });
    } else {
      prev.totalQty += q;
      prev.totalProceeds += proceeds;
      prev.totalCostSold += costSold;
      prev.totalRealizedPl += realizedPl;
    }
  });
  return Array.from(map.entries())
    .map(([key, v]) => {
      const [symbol, currency] = key.split('\0');
      const avgSell = v.totalQty > 0 ? v.totalProceeds / v.totalQty : 0;
      const avgCostPerUnit = v.totalQty > 0 ? v.totalCostSold / v.totalQty : 0;
      const realizedPct = v.totalCostSold > 1e-12 ? (v.totalRealizedPl / v.totalCostSold) * 100 : 0;
      return {
        symbol,
        currency,
        totalQty: v.totalQty,
        totalProceeds: v.totalProceeds,
        avgSell,
        avgCostPerUnit,
        totalRealizedPl: v.totalRealizedPl,
        realizedPct,
      };
    })
    .sort((a, b) => a.symbol.localeCompare(b.symbol));
}

export function sumCashByQuoteBucket(cashRows) {
  const m = new Map();
  for (const row of cashRows || []) {
    const ccy = String(row.currency || 'USD').trim().toUpperCase() || 'USD';
    const bucket = aggregateHypotheticalQuoteBucket(ccy);
    const v = Number(row.amountLocal);
    if (!Number.isFinite(v)) continue;
    m.set(bucket, (m.get(bucket) ?? 0) + v);
  }
  return m;
}

export function sumHypotheticalBuyCostByQuoteBucket(buyRows) {
  const m = new Map();
  for (const row of buyRows || []) {
    if (row.filled) continue;
    const q = num(row.qty);
    if (!(q > 0)) continue;
    const quoteCcy = hypotheticalBuyQuoteCurrency(row);
    const bucket = aggregateHypotheticalQuoteBucket(quoteCcy);
    const cost = q * num(row.buyPrice);
    if (!Number.isFinite(cost)) continue;
    m.set(bucket, (m.get(bucket) ?? 0) + cost);
  }
  return m;
}

export function sumHypotheticalSaleProceedsByQuoteBucket(sellRows) {
  const m = new Map();
  for (const row of sellRows || []) {
    const q = num(row.qty);
    if (!(q > 0)) continue;
    const quoteCcy =
      row?.assetClass === 'stock' ? 'USD' : String(row.currency || 'USD').trim().toUpperCase() || 'USD';
    const bucket = aggregateHypotheticalQuoteBucket(quoteCcy);
    const proceeds = Math.max(0, q * num(row.sellPrice));
    if (!Number.isFinite(proceeds)) continue;
    m.set(bucket, (m.get(bucket) ?? 0) + proceeds);
  }
  return m;
}

/**
 * Same sequencing as backend what-if: baseline book, apply hypothetical buys in list order,
 * then each hypothetical sale (avg cost before the sale, proportional cost removal).
 * Yields one entry per sell row for display (aligned with position sold-history columns).
 */
export function hypotheticalSellRowMetricsSequence(portfolioTableRows, buyRows, sellRows) {
  const bySymbol = new Map();
  for (const row of portfolioTableRows || []) {
    const sym = String(row.symbol || '').trim().toUpperCase();
    if (!sym) continue;
    bySymbol.set(sym, {
      qty: num(row.qty),
      costBasis: num(row.totalPurchaseCost),
      currency: String(row.currency || 'USD').trim().toUpperCase() || 'USD',
    });
  }

  function seedIfMissing(sym, sellRow) {
    if (bySymbol.has(sym)) return;
    const cur =
      sellRow?.assetClass === 'stock'
        ? 'USD'
        : String(sellRow?.currency || 'USD').trim().toUpperCase() || 'USD';
    bySymbol.set(sym, { qty: 0, costBasis: 0, currency: cur });
  }

  for (const buy of buyRows || []) {
    const sym = String(buy.symbol || '').trim().toUpperCase();
    if (!sym) continue;
    const q = num(buy.qty);
    if (!(q > 0)) continue;
    if (!bySymbol.has(sym)) {
      const cur =
        buy.assetClass === 'stock'
          ? 'USD'
          : String(buy.currency || 'USD').trim().toUpperCase() || 'USD';
      bySymbol.set(sym, { qty: 0, costBasis: 0, currency: cur });
    }
    const st = bySymbol.get(sym);
    const addedCost = q * num(buy.buyPrice);
    st.qty += q;
    st.costBasis += addedCost;
    if (buy.assetClass === 'crypto' && buy.currency) {
      st.currency = String(buy.currency).trim().toUpperCase() || st.currency;
    }
  }

  const out = [];
  for (const sell of sellRows || []) {
    const sym = String(sell.symbol || '').trim().toUpperCase();
    seedIfMissing(sym, sell);
    const st = bySymbol.get(sym);
    const q = num(sell.qty);
    const sellPrice = num(sell.sellPrice);
    const proceeds = Math.max(0, q * sellPrice);

    let costPerUnit = 0;
    let realizedPl = 0;
    let realizedReturnPct = 0;

    if (st && st.qty > 1e-12) {
      costPerUnit = st.costBasis / st.qty;
      const costSold = q * costPerUnit;
      realizedPl = proceeds - costSold;
      realizedReturnPct = costSold <= 1e-12 ? 0 : (realizedPl / costSold) * 100;
      const removedCost = (st.costBasis * q) / st.qty;
      st.qty -= q;
      st.costBasis = Math.max(0, st.costBasis - removedCost);
    } else {
      costPerUnit = 0;
      realizedPl = proceeds;
      realizedReturnPct = 0;
    }

    out.push({ costPerUnit, proceeds, realizedPl, realizedReturnPct });
  }
  return out;
}

export function emptyStockSellForm() {
  return { selectedSymbol: '', qty: '', sellPrice: '', sellPct: 0, comment: '' };
}

export function emptyCryptoSellForm() {
  return { selectedSymbol: '', qty: '', sellPrice: '', sellPct: 0, comment: '' };
}

export function mapApiHypotheticalPurchasesToBuyRows(rows) {
  return (Array.isArray(rows) ? rows : []).map((row, index) => ({
    id: row.id || `saved-${index}`,
    assetClass: inferAssetClass(row),
    symbol: String(row.symbol || '').toUpperCase(),
    qty: row.qty,
    buyPrice: row.buyPrice,
    currency: String(row.currency || '').toUpperCase() || null,
    comment: String(row.comment ?? '').trim(),
    filled: Boolean(row.isFilled),
    ...(row.productId ? { productId: String(row.productId) } : {}),
  }));
}

export function mapApiHypotheticalSalesToSellRows(rows) {
  return (Array.isArray(rows) ? rows : []).map((row, index) => ({
    id: row.id || `sale-saved-${index}`,
    assetClass: inferAssetClass({ currency: row.currency }),
    symbol: String(row.symbol || '').toUpperCase(),
    qty: row.qty,
    sellPrice: row.sellPrice,
    currency: String(row.currency || '').toUpperCase() || null,
    comment: String(row.comment ?? '').trim(),
  }));
}

/** Stable hash of the scenario inputs, used to tell whether there are unsaved changes. */
export function computeInputsHash(nextTargetPrices, nextBuyRows, nextSellRows = []) {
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
