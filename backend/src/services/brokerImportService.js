import { ApiError } from '../lib/ApiError.js';
import { matchWebullTrades, parseWebullOrdersCsv } from '../lib/webullCsv.js';
import * as financeRepo from '../repositories/financeRepository.js';
import { listTransactionsForMatching } from '../repositories/exchangeRepository.js';
import { createTradeService } from './tradeService.js';

/**
 * Broker CSV imports for stock assets (Webull SG "Order Records" export).
 * Stateless: the file is parsed on preview and again on import; trades already in WorthTrack
 * (by the Webull reference in notes, or by similarity) are marked recorded and never imported twice.
 */

const MAX_CSV_CHARS = 900_000;
const DAY_MS = 24 * 3600 * 1000;

function parseOrThrow(csv) {
  const text = String(csv || '');
  if (!text.trim()) throw new ApiError('Choose a Webull CSV file.', 400);
  if (text.length > MAX_CSV_CHARS) throw new ApiError('The file is too large. Export a shorter date range.', 400);
  try {
    return parseWebullOrdersCsv(text);
  } catch (error) {
    throw new ApiError(error?.message || 'Could not read the CSV file.', 400);
  }
}

function isCrypto(category) {
  return /crypto/i.test(String(category || ''));
}

export function createBrokerImportService({
  repo = financeRepo,
  listTransactions = listTransactionsForMatching,
  tradeService = createTradeService(),
} = {}) {
  async function matchesFor(userId, trades) {
    if (trades.length === 0) return new Map();
    const earliest = trades.reduce((min, t) => (t.txDate < min ? t.txDate : min), trades[0].txDate);
    const since = new Date(Date.parse(`${earliest}T00:00:00Z`) - 2 * DAY_MS).toISOString().slice(0, 10);
    return matchWebullTrades(trades, await listTransactions(userId, since));
  }

  async function preview(userId, csv) {
    const { trades, skipped } = parseOrThrow(csv);
    const matches = await matchesFor(userId, trades);
    const symbolInfo = new Map();
    for (const symbol of new Set(trades.map((t) => t.symbol))) {
      const holding = await repo.getPositionHolding(userId, symbol);
      if (holding) {
        symbolInfo.set(symbol, isCrypto(holding.category) ? { supported: false, reason: 'asset_type_mismatch' } : { supported: true, held: true });
      } else {
        const known = await repo.findUsStockSymbol(symbol);
        symbolInfo.set(symbol, known ? { supported: true, held: false } : { supported: false, reason: 'unknown_symbol' });
      }
    }
    return {
      broker: 'webull',
      trades: trades.map((t) => {
        const info = symbolInfo.get(t.symbol);
        const matchedTransactionId = matches.get(t.key) || null;
        return {
          ...t,
          status: matchedTransactionId ? 'recorded' : info.supported ? 'new' : 'unsupported',
          matchedTransactionId,
          unsupportedReason: info.supported ? null : info.reason,
          newAsset: info.supported && !info.held,
        };
      }),
      skipped,
    };
  }

  /** Record the chosen trades (oldest first so sells follow their buys). */
  async function importTrades(userId, { csv, keys, cashAccountId = null } = {}) {
    const wanted = new Set(Array.isArray(keys) ? keys.map(String) : []);
    if (wanted.size === 0) throw new ApiError('Select at least one trade to import.', 400);
    const { trades } = parseOrThrow(csv);
    const matches = await matchesFor(userId, trades);
    const results = [];
    for (const t of trades) {
      if (!wanted.has(t.key)) continue;
      if (matches.has(t.key)) {
        results.push({ key: t.key, ok: false, code: 'already_recorded', message: 'Already recorded.' });
        continue;
      }
      try {
        await tradeService.recordTrade(userId, {
          assetType: 'stock',
          side: t.side,
          symbol: t.symbol,
          date: t.txDate,
          qty: t.qty,
          pricePerUnit: t.price,
          fee: 0,
          cashAccountId: cashAccountId || null,
          notes: `Webull ${t.ref}`,
        });
        results.push({ key: t.key, ok: true });
      } catch (error) {
        results.push({ key: t.key, ok: false, code: error?.code || null, message: error?.message || 'Could not record.' });
      }
    }
    return { imported: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results };
  }

  return { preview, importTrades };
}
