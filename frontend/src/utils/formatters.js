export function formatMaybeHidden(hideValues, formatter, value, hiddenText = 'Hidden') {
  if (hideValues) {
    return hiddenText;
  }
  return formatter(value);
}

export function normalizeCurrencyCode(currency) {
  const normalized = String(currency || 'USD').toUpperCase();
  if (normalized === 'RMB') return 'CNY';
  if (normalized === 'USDT' || normalized === 'USDC') return 'USD';
  return normalized;
}

export function formatCny(value) {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    maximumFractionDigits: 2,
  }).format(value);
}

/** Format a number as currency in the given base currency (e.g. USD, CNY). */
export function formatBaseCurrency(value, baseCurrency = 'USD') {
  return formatCurrencyValue(value, baseCurrency);
}

export function formatMoney(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatMoneyPrecise(value, { minimumFractionDigits = 5, maximumFractionDigits = 8 } = {}) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(value);
}

export function formatCurrencyValue(value, currency = 'USD') {
  const normalized = normalizeCurrencyCode(currency);
  const locale = normalized === 'CNY' ? 'zh-CN' : 'en-US';

  if (normalized === 'SGD') {
    const abs = Math.abs(value);
    const numberPart = new Intl.NumberFormat('en-US', {
      maximumFractionDigits: 2,
    }).format(abs);
    const sign = value < 0 ? '-' : '';
    return `${sign}S$${numberPart}`;
  }


  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: normalized,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return new Intl.NumberFormat(locale, {
      maximumFractionDigits: 2,
    }).format(value);
  }
}

export function formatQty(value) {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 8,
  }).format(value);
}

export function formatFxRate(value) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  }).format(value);
}

export function formatPercent(value) {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function formatPercentUnsigned(value) {
  return `${value.toFixed(2)}%`;
}

export function formatLocalDateTime(value, { includeSeconds = true } = {}) {
  const raw = String(value || '').trim();
  if (!raw) {
    return '-';
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return raw;
  }
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
    hour12: false,
  }).format(parsed);
}

/** Locale date-time for a timestamp, or "—" when missing/invalid. */
export function formatTimestamp(value, locale) {
  if (value == null || value === '') return '—';
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d.toLocaleString(locale) : '—';
}

/** Money in the given currency, or "—" when values are hidden. */
export function formatValByCurrency(hideValues, v, currency) {
  if (hideValues) return '—';
  return formatCurrencyValue(Number(v) || 0, currency || 'USD');
}

/** Cash currency bucket for matching accounts: USDT/USDC count as USD. */
export function normalizeCashCurrency(code) {
  const c = String(code || '').trim().toUpperCase();
  if (c === 'USDT' || c === 'USDC') return 'USD';
  return c;
}

/**
 * Format a stored calendar date (YYYY-MM-DD) as a locale date, with no time.
 * The date never shifts with the viewer's time zone. Returns "-" for missing or invalid input.
 */
export function formatDateOnly(value, locale) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? '').trim());
  if (!match) return '-';
  const [, year, month, day] = match.map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  // Reject dates that roll over, e.g. 2024-13-40.
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
    return '-';
  }
  // Format in UTC so the calendar date is the same in every time zone.
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(utc);
}
