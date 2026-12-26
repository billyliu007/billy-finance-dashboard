import { fetchWithTimeout } from './http.js';

const FINNHUB_QUOTE_URL = 'https://finnhub.io/api/v1/quote';

/** Live quote for one US stock symbol, or null when the key is missing or there is no price. */
export async function fetchFinnhubQuote(symbol) {
  const token = String(process.env.FINNHUB_API_KEY || '').trim();
  if (!token) return null;

  const response = await fetchWithTimeout(`${FINNHUB_QUOTE_URL}?${new URLSearchParams({ symbol, token })}`);
  if (!response.ok) return null;
  const body = await response.json();

  const price = Number(body?.c);
  if (!Number.isFinite(price) || price <= 0) return null;
  const seconds = Number(body?.t);
  return {
    symbol,
    price,
    changePct: body?.dp != null && Number.isFinite(Number(body.dp)) ? Number(body.dp) : null,
    timestamp: Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null,
    source: 'finnhub',
  };
}
