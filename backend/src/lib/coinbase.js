import { fetchWithTimeout } from './http.js';

const COINBASE_PRODUCTS_URL = 'https://api.exchange.coinbase.com/products';
const HEADERS = {
  'User-Agent': 'billy-finance-dashboard/coinbase-ticker',
  Accept: 'application/json',
};
/** Quote currencies to try when the position's own product (e.g. ADA-USDC) has no ticker. */
const FALLBACK_QUOTE_CURRENCIES = ['USDT', 'USDC', 'USD'];

async function fetchTicker(productId, symbol) {
  const response = await fetchWithTimeout(`${COINBASE_PRODUCTS_URL}/${productId}/ticker`, { headers: HEADERS });
  if (!response.ok) return null;
  const body = await response.json();
  const price = Number(body?.price);
  if (!Number.isFinite(price) || price <= 0) return null;
  const timestamp = body?.time ? new Date(body.time).getTime() : Date.now();
  return {
    symbol,
    pair: productId,
    price,
    timestamp: Number.isFinite(timestamp) ? timestamp : Date.now(),
    source: 'coinbase',
  };
}

/** Live price for one asset, trying the preferred product first, then the other quote currencies. */
export async function fetchCoinbaseQuote(symbol, productId) {
  const candidates = [...new Set([productId, ...FALLBACK_QUOTE_CURRENCIES.map((q) => `${symbol}-${q}`)])];
  for (const candidate of candidates) {
    const quote = await fetchTicker(candidate, symbol);
    if (quote) return quote;
  }
  return null;
}
