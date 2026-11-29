/**
 * Webull (SG) "Order Records" CSV export → normalized stock trades.
 *
 * Columns: Symbol, Side, Status, Filled/Total Qty, Price/Avg Price, Time-in-Force, Placed Time, Filled Time
 * - Symbol is "QQQM\nInvesco NASDAQ 100 ETF" (ticker, newline, name) inside quotes.
 * - Price/Avg Price is "@267.30\n267.30" or "@MARKET\n264.2658" (limit, newline, average fill price).
 * - Filled/Total Qty is shares ("2/2") for quantity orders and dollars with 2 decimals ("200.00/200.00")
 *   for amount orders; shares of an amount order = amount ÷ avg price (Webull rounds to 5 decimals).
 * - Times look like "2026/11/27 10:30:15 EST" (US Eastern for US stocks).
 * No fees or order numbers are exported; trades are identified by symbol, side and fill time.
 */

const TZ_OFFSETS = {
  EST: '-05:00', EDT: '-04:00', CST: '-06:00', CDT: '-05:00', PST: '-08:00', PDT: '-07:00',
  SGT: '+08:00', HKT: '+08:00', GMT: '+00:00', UTC: '+00:00', BST: '+01:00',
};

const SHARE_DECIMALS = 5;
const DAY_MS = 24 * 3600 * 1000;

function round(n, d) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

/** Minimal RFC 4180 CSV parser (quoted fields may contain commas, quotes and newlines). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const s = String(text || '').replace(/^﻿/, '');
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => String(f).trim() !== ''));
}

function headerIndex(header, ...names) {
  const norm = header.map((h) => String(h).trim().toLowerCase());
  for (const n of names) {
    const i = norm.indexOf(n.toLowerCase());
    if (i >= 0) return i;
  }
  return -1;
}

function lines(value) {
  return String(value || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
}

function toNumber(value) {
  const n = Number(String(value || '').replace(/[$,\s]/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

/** "2026/11/27 10:30:15 EST" → { date: '2026-11-27', iso, ref: '20261127103015' } (date as shown). */
export function parseWebullTime(value) {
  const m = String(value || '').trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([A-Za-z]{2,5})?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, sec = '00', tz] = m;
  const pad = (x) => String(x).padStart(2, '0');
  const date = `${y}-${pad(mo)}-${pad(d)}`;
  const time = `${pad(h)}:${mi}:${pad(sec)}`;
  const offset = TZ_OFFSETS[String(tz || 'EST').toUpperCase()] || '-05:00';
  const ms = Date.parse(`${date}T${time}${offset}`);
  if (!Number.isFinite(ms)) return null;
  return { date, iso: new Date(ms).toISOString(), ref: `${y}${pad(mo)}${pad(d)}${pad(h)}${mi}${pad(sec)}` };
}

/** "200.00/200.00" → { filled: 200, isAmount: true }; "2/2" → { filled: 2, isAmount: false }. */
export function parseFilledQty(value) {
  const filledRaw = String(value || '').split('/')[0].trim();
  const filled = toNumber(filledRaw);
  const decimals = (filledRaw.split('.')[1] || '').length;
  return { filled, isAmount: decimals === 2 };
}

/**
 * Parse a Webull Order Records CSV.
 * @returns {{ trades: object[], skipped: { reason: string, line: number }[] }}
 *   trade: { key, ref, symbol, name, side, status, qty, price, amount, isAmountOrder, txDate, filledAt }
 */
export function parseWebullOrdersCsv(text) {
  const rows = parseCsv(text);
  if (rows.length === 0) throw new Error('The file is empty.');
  const header = rows[0];
  const col = {
    symbol: headerIndex(header, 'Symbol'),
    side: headerIndex(header, 'Side'),
    status: headerIndex(header, 'Status'),
    qty: headerIndex(header, 'Filled/Total Qty', 'Filled/Total'),
    price: headerIndex(header, 'Price/Avg Price', 'Avg Price'),
    filledTime: headerIndex(header, 'Filled Time'),
    placedTime: headerIndex(header, 'Placed Time'),
  };
  if (col.symbol < 0 || col.side < 0 || col.qty < 0 || col.price < 0 || (col.filledTime < 0 && col.placedTime < 0)) {
    throw new Error('This does not look like a Webull Order Records CSV (expected Symbol, Side, Filled/Total Qty, Price/Avg Price and Filled Time columns).');
  }

  const trades = [];
  const skipped = [];
  const seen = new Map();
  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const [ticker, ...nameParts] = lines(r[col.symbol]);
    const symbol = String(ticker || '').toUpperCase();
    const side = String(r[col.side] || '').trim().toUpperCase();
    const status = col.status >= 0 ? String(r[col.status] || '').trim() : 'Filled';
    if (!symbol) return skipped.push({ line, reason: 'missing_symbol' });
    if (side !== 'BUY' && side !== 'SELL') return skipped.push({ line, symbol, reason: 'unknown_side' });
    const { filled, isAmount } = parseFilledQty(r[col.qty]);
    if (!(filled > 0)) return skipped.push({ line, symbol, reason: 'not_filled', status });
    const priceLines = lines(r[col.price]);
    const price = toNumber(priceLines[priceLines.length - 1]);
    if (!(price > 0)) return skipped.push({ line, symbol, reason: 'missing_price' });
    const time = parseWebullTime(r[col.filledTime >= 0 ? col.filledTime : col.placedTime])
      || parseWebullTime(r[col.placedTime]);
    if (!time) return skipped.push({ line, symbol, reason: 'invalid_time' });

    const qty = isAmount ? round(filled / price, SHARE_DECIMALS) : filled;
    const ref = `WB${time.ref}${side === 'BUY' ? 'B' : 'S'}`;
    let key = `${symbol}:${ref}`;
    const dup = seen.get(key) || 0;
    seen.set(key, dup + 1);
    if (dup > 0) key = `${key}:${dup + 1}`;
    trades.push({
      key,
      ref,
      symbol,
      name: nameParts.join(' ') || null,
      side,
      status,
      qty,
      price,
      amount: isAmount ? filled : round(qty * price, 2),
      isAmountOrder: isAmount,
      txDate: time.date,
      filledAt: time.iso,
    });
  });
  trades.sort((a, b) => a.filledAt.localeCompare(b.filledAt));
  return { trades, skipped };
}

function close(a, b, tolerance) {
  const x = Number(a);
  const y = Number(b);
  if (!(x > 0) || !(y > 0)) return false;
  return Math.abs(x - y) / Math.max(x, y) <= tolerance;
}

/**
 * Find imported trades already recorded in WorthTrack.
 * 1. The Webull reference ("WB20261127103015B", written to notes on import) in a transaction's notes.
 * 2. Otherwise same symbol and side, date within a day, quantity within 0.5% and price within 1%.
 * Recurring-plan rows are totals and never match. Each transaction matches at most one trade.
 * @returns {Map<string, string>} trade key → transaction id
 */
export function matchWebullTrades(trades, transactions) {
  const matches = new Map();
  const used = new Set();
  const candidates = (transactions || []).filter((tx) => !tx.isRecurring);
  for (const trade of trades) {
    const hit = candidates.find(
      (tx) => !used.has(tx.id) && String(tx.symbol).toUpperCase() === trade.symbol && tx.notes && String(tx.notes).includes(trade.ref),
    );
    if (hit) {
      matches.set(trade.key, hit.id);
      used.add(hit.id);
    }
  }
  for (const trade of trades) {
    if (matches.has(trade.key)) continue;
    const day = Date.parse(`${trade.txDate}T00:00:00Z`);
    const hit = candidates.find(
      (tx) => !used.has(tx.id)
        && String(tx.symbol).toUpperCase() === trade.symbol
        && String(tx.type).toUpperCase() === trade.side
        && Math.abs(Date.parse(`${tx.txDate}T00:00:00Z`) - day) <= DAY_MS
        && close(tx.qty, trade.qty, 0.005)
        && close(tx.avgCostPerUnit, trade.price, 0.01),
    );
    if (hit) {
      matches.set(trade.key, hit.id);
      used.add(hit.id);
    }
  }
  return matches;
}
