// In local development, use same-origin (/api) so LAN clients work via Vite proxy.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
export const SHOW_DEVELOPMENT_PAGE =
  import.meta.env.VITE_SHOW_DEVELOPMENT_PAGE === 'true' || import.meta.env.DEV;

// Fixed-order categorical series; values live in index.css (--series-N) with light and dark steps.
export const HOLDING_COLORS = Array.from({ length: 8 }, (_, i) => `var(--series-${i + 1})`);
