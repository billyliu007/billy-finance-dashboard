/** Live stock, crypto and FX prices, cached in memory and shared by every request. */

import { fetchCoinbaseQuote } from '../lib/coinbase.js';
import { fetchFinnhubQuote } from '../lib/finnhub.js';
import { fetchFxRatesWithFallback } from '../lib/fx.js';
import { filterToSupportedCurrencyCodes } from '../lib/supportedCurrencies.js';
import { SwrCache } from '../lib/swrCache.js';
import { isCryptoAsset, isStockAsset } from '../lib/assetUtils.js';

const MINUTE = 60_000;
/**
 * Quotes refresh after 1 minute. For 5 more minutes the last price is served instantly while the
 * refresh runs in the background, so the dashboard's 60s poll never waits for a provider (nor for
 * a symbol that has no price).
 */
export const quoteCache = new SwrCache({ ttlMs: MINUTE, staleMs: 5 * MINUTE, missStaleMs: 5 * MINUTE });
/** FX refreshes hourly; the last known rates are always better than none. */
export const fxCache = new SwrCache({ ttlMs: 60 * MINUTE, staleMs: Infinity });
/** With no known rates yet, don't hold up a page load longer than this. */
const FX_MAX_WAIT_MS = 1200;

const toCode = (value) => String(value || '').trim().toUpperCase();

/** Resolve [symbol, promise-of-quote] pairs into a symbol -> quote map, dropping misses. */
async function toQuoteMap(entries) {
  const resolved = await Promise.all(entries.map(async ([symbol, pending]) => [symbol, await pending]));
  return Object.fromEntries(resolved.filter(([, quote]) => quote));
}

/** @param {string[]} symbols @returns {Promise<Record<string, object>>} symbol -> quote */
export async function getStockQuotes(symbols = []) {
  const unique = [...new Set(symbols.map(toCode).filter(Boolean))];
  return toQuoteMap(
    unique.map((symbol) => [symbol, quoteCache.getOrLoad(`stock:${symbol}`, () => fetchFinnhubQuote(symbol))]),
  );
}

/**
 * @param {{ assetSymbol: string, providerSymbol: string }[]} targets providerSymbol is a Coinbase product id
 * @returns {Promise<Record<string, object>>} assetSymbol -> quote
 */
export async function getCryptoQuotes(targets = []) {
  return toQuoteMap(
    targets
      .map((target) => [toCode(target?.assetSymbol), toCode(target?.providerSymbol)])
      .filter(([symbol, productId]) => symbol && productId)
      .map(([symbol, productId]) => [
        symbol,
        quoteCache.getOrLoad(`crypto:${symbol}:${productId}`, () => fetchCoinbaseQuote(symbol, productId)),
      ]),
  );
}

export async function getStockQuoteMapForPositions(positions = []) {
  return getStockQuotes(positions.filter(isStockAsset).map((position) => position.symbol));
}

export async function getCryptoQuoteMapForPositions(positions = []) {
  return getCryptoQuotes(
    positions
      .filter((position) => isCryptoAsset(position) && toCode(position.marketProvider) === 'COINBASE')
      .map((position) => ({ assetSymbol: position.symbol, providerSymbol: position.marketInstrumentId })),
  );
}

/** USD per 1 unit for USD plus each requested currency that has a rate. */
export async function getLiveFxRates(currencies = []) {
  const load = fxCache.getOrLoad('usd-per-unit', async () => {
    const { rates } = await fetchFxRatesWithFallback();
    return Object.keys(rates).length > 1 ? rates : null;
  });
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(resolve, FX_MAX_WAIT_MS, null);
  });
  const all = await Promise.race([load, timeout]);
  clearTimeout(timer);

  const rates = { USD: 1 };
  for (const code of filterToSupportedCurrencyCodes(currencies)) {
    if (all?.[code]) rates[code] = all[code];
  }
  return rates;
}

export async function getBenchmarkQuotes() {
  const [stock, crypto] = await Promise.all([
    getStockQuotes(['SPY']),
    getCryptoQuotes([{ assetSymbol: 'BTC', providerSymbol: 'BTC-USD' }]),
  ]);
  const toBenchmark = (quote) =>
    quote ? { symbol: quote.symbol, price: quote.price, changePct: quote.changePct ?? null } : null;
  return { spy: toBenchmark(stock.SPY), btc: toBenchmark(crypto.BTC) };
}

export async function buildProviderDiagnosticsForPositions(positions) {
  const [stock, crypto, fx] = await Promise.all([
    getStockQuoteMapForPositions(positions),
    getCryptoQuoteMapForPositions(positions),
    getLiveFxRates(['SGD']),
  ]);
  const checkedAt = new Date().toISOString();
  const row = (provider, ok, okMessage, errorMessage) => ({
    provider,
    status: ok ? 'ok' : 'error',
    message: ok ? okMessage : errorMessage,
    checkedAt,
  });
  const stockCount = Object.keys(stock).length;
  const cryptoCount = Object.keys(crypto).length;
  return [
    row('finnhub', stockCount > 0, `Live stock quotes received (${stockCount}).`, 'No live stock quotes received from Finnhub.'),
    row('coinbase', cryptoCount > 0, `Live crypto quotes received (${cryptoCount}).`, 'No live crypto quotes received.'),
    row('fx', Boolean(fx.SGD), 'Live FX rates received.', 'Live FX rates unavailable.'),
  ];
}
