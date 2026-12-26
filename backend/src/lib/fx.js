import { fetchWithTimeout } from './http.js';
import { SUPPORTED_CURRENCY_CODES } from './supportedCurrencies.js';

const FRANKFURTER_URL = 'https://api.frankfurter.app/latest';
/** No API key; used when Frankfurter is down or incomplete. */
const OPEN_ER_URL = 'https://open.er-api.com/v6/latest/USD';

/** Stablecoins are valued as USD in-app, so FX providers are never asked for them. */
export const FX_CURRENCIES = SUPPORTED_CURRENCY_CODES.filter((code) => !['USD', 'USDT', 'USDC'].includes(code));

const isRate = (value) => Number.isFinite(Number(value)) && Number(value) > 0;

/** True if any non-USD code in `codes` is missing or invalid in `rates`. */
export function fxRatesMissingAny(rates, codes) {
  return codes.some((code) => code !== 'USD' && !isRate(rates?.[code]));
}

/** Prefer primary per currency; fill gaps from secondary. Always sets USD: 1. */
export function mergeUsdPerUnitRates(primary, secondary) {
  const usable = (rates) => Object.entries(rates || {}).filter(([, rate]) => isRate(rate));
  return { ...Object.fromEntries([...usable(secondary), ...usable(primary)]), USD: 1 };
}

/** Providers quote "1 USD = X CUR"; we store USD per 1 CUR. Any failure yields just { USD: 1 }. */
async function fetchUsdPerUnit(url) {
  const result = { USD: 1 };
  try {
    const response = await fetchWithTimeout(url);
    if (!response.ok) return result;
    const { rates } = await response.json();
    for (const code of FX_CURRENCIES) {
      if (isRate(rates?.[code])) result[code] = 1 / Number(rates[code]);
    }
  } catch {
    // Reported as "no rates" so the caller can fall back.
  }
  return result;
}

/**
 * USD per 1 unit of every supported currency. Frankfurter first; gaps are filled from open.er-api
 * unless FX_PROVIDER_FALLBACK is none/off/false.
 * @returns {Promise<{ rates: Record<string, number>, providersUsed: string[] }>}
 */
export async function fetchFxRatesWithFallback() {
  const primary = await fetchUsdPerUnit(`${FRANKFURTER_URL}?${new URLSearchParams({ from: 'USD', to: FX_CURRENCIES.join(',') })}`);
  const fallbackDisabled = ['none', 'off', 'false'].includes(
    String(process.env.FX_PROVIDER_FALLBACK || '').trim().toLowerCase(),
  );
  if (fallbackDisabled || !fxRatesMissingAny(primary, FX_CURRENCIES)) {
    return { rates: primary, providersUsed: ['frankfurter'] };
  }

  const secondary = await fetchUsdPerUnit(OPEN_ER_URL);
  const providersUsed = [
    ...(Object.keys(primary).length > 1 ? ['frankfurter'] : []),
    ...(Object.keys(secondary).length > 1 ? ['open.er-api'] : []),
  ];
  return {
    rates: mergeUsdPerUnitRates(primary, secondary),
    providersUsed: providersUsed.length > 0 ? providersUsed : ['frankfurter'],
  };
}
