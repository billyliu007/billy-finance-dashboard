import { formatBaseCurrency, formatDateOnly, formatMaybeHidden } from '../../utils/formatters.js';

/**
 * Text lines for the Max Drawdown tile's subtitle.
 * Spec: docs/specs/max-drawdown.md, UI and "Amount display acceptance" (E1–E5).
 * Returns null when there is no fall to describe (no data, or pct 0).
 * Only the amounts follow "hide values"; dates and recovery status reveal no amounts.
 */
export function buildDrawdownSubtitle(maxDrawdown, { baseCurrency = 'USD', hideValues = false, locale } = {}) {
  if (!maxDrawdown || !(maxDrawdown.pct < 0)) return null;
  const { peak, trough, recovered } = maxDrawdown;
  const money = (value) => formatBaseCurrency(value, baseCurrency);
  return {
    dates: `${formatDateOnly(peak.date, locale)} -> ${formatDateOnly(trough.date, locale)}`,
    amounts: hideValues ? formatMaybeHidden(true, money, null) : `${money(peak.netWorth)} -> ${money(trough.netWorth)}`,
    recovered: Boolean(recovered),
  };
}
