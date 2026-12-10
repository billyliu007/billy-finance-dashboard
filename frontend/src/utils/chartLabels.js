/** X-axis labels for trend charts. */

export function formatTrendXAxisLabel(rawValue) {
  const raw = String(rawValue || '').trim();
  if (!raw) return '';
  if (raw.includes('T')) return raw.split('T')[0];
  if (raw.includes(' ')) return raw.split(' ')[0];
  return raw;
}

/** MM-DD on small screens so ticks stay readable. */
export function formatTrendXAxisLabelCompact(rawValue) {
  const full = formatTrendXAxisLabel(rawValue);
  if (full.length >= 10 && /^\d{4}-\d{2}-\d{2}/.test(full)) {
    return full.slice(5, 10);
  }
  return full;
}
