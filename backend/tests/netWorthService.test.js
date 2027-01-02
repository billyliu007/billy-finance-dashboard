import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCashUsdDetailForApi, buildNetWorthPayload } from '../src/services/netWorthService.js';

function mockCashComponents() {
  return [
    { id: '1', currency: 'SGD', name: 'SGD Cash', balance: 10000 },
    { id: '2', currency: 'USD', name: 'USD Cash', balance: 7000 },
    { id: '3', currency: 'CNY', name: 'CNY Debt', balance: -3000 },
  ];
}

function mockPositions() {
  return [{ symbol: 'BTC', name: 'BTC', category: 'Crypto Assets', qty: 0.5, purchasePrice: 60000 }];
}

function mockHistory() {
  return [
    { date: '2024-01-01', netWorth: 100000 },
    { date: '2024-02-01', netWorth: 105000 },
    { date: '2024-03-01', netWorth: 102000 },
  ];
}

test('buildNetWorthPayload returns overview and performance structure', () => {
  const payload = buildNetWorthPayload({
    cashComponents: mockCashComponents(),
    positions: mockPositions(),
    history: mockHistory(),
    stockQuotes: {},
    cryptoQuotes: { BTC: { price: 62000 } },
    fxRatesOverride: { SGD: 1.34, USD: 7.2 },
  });

  assert.ok(payload.overview);
  assert.ok(payload.performance);
  assert.strictEqual(typeof payload.overview.totalNetWorth, 'number');
  assert.ok(Array.isArray(payload.overview.componentValues));
  assert.ok(Array.isArray(payload.overview.cashRows));
  assert.ok(Array.isArray(payload.performance.cashflowData));
  assert.ok(Array.isArray(payload.performance.derivedSeries));
});

test('buildNetWorthPayload computes total net worth from cash and positions', () => {
  const payload = buildNetWorthPayload({
    cashComponents: mockCashComponents(),
    positions: mockPositions(),
    history: mockHistory(),
    stockQuotes: {},
    cryptoQuotes: { BTC: { price: 62000 } },
    fxRatesOverride: { SGD: 1.34, USD: 7.2 },
  });

  assert.ok(payload.overview.totalNetWorth > 0);
  assert.ok(payload.overview.hasData);
});

test('buildNetWorthPayload handles fxRatesOverride inputs', () => {
  const payload = buildNetWorthPayload({
    cashComponents: mockCashComponents(),
    positions: mockPositions(),
    history: mockHistory(),
    stockQuotes: {},
    cryptoQuotes: { BTC: { price: 62000 } },
    fxRatesOverride: { SGD: 1.34, USD: 7.2, RMB: 1 },
  });
  assert.ok(payload.overview.componentValues.length > 0);
});

test('buildNetWorthPayload handles empty history', () => {
  const payload = buildNetWorthPayload({
    cashComponents: mockCashComponents(),
    positions: mockPositions(),
    history: [],
    stockQuotes: {},
    cryptoQuotes: { BTC: { price: 62000 } },
    fxRatesOverride: { SGD: 1.34, USD: 7.2 },
  });

  assert.strictEqual(payload.performance.hasData, false);
  assert.strictEqual(payload.performance.summary.latestPeriodChangePct, 0);
  assert.strictEqual(payload.performance.cashflowData.length, 0);
});

test('buildNetWorthPayload CNY base: CNY cash is valued via USD pivot with CNY rate present', () => {
  const payload = buildNetWorthPayload({
    cashComponents: [
      { id: 'a', currency: 'CNY', name: 'CNY Cash', balance: 100_000 },
      { id: 'b', currency: 'USD', name: 'USD Cash', balance: 1000 },
    ],
    positions: [],
    history: [],
    stockQuotes: {},
    cryptoQuotes: {},
    fxRatesOverride: { CNY: 0.138 }, // USD per 1 CNY — required for USD pivot
    baseCurrency: 'CNY',
  });

  // CNY 100,000 → USD 13,800 → CNY 100,000 (CNY round-trip: exact when rate used consistently)
  // USD 1,000 → CNY 7,246.4... also added; total > 100,000
  assert.ok(payload.overview.totalNetWorth > 100_000);
});

test('buildNetWorthPayload CNY base: stays zero when only USD cash and FX missing', () => {
  const payload = buildNetWorthPayload({
    cashComponents: [{ id: 'b', currency: 'USD', name: 'USD Cash', balance: 1000 }],
    positions: [],
    history: [],
    stockQuotes: {},
    cryptoQuotes: {},
    fxRatesOverride: {},
    baseCurrency: 'CNY',
  });

  assert.ok(Math.abs(payload.overview.totalNetWorth) < 1e-9);
});

test('buildCashUsdDetailForApi maps balances and USD values', () => {
  const rows = buildCashUsdDetailForApi(mockCashComponents(), { SGD: 0.75, USD: 1, CNY: 0.14 });
  assert.strictEqual(rows.length, 3);
  const usdRow = rows.find((r) => r.currency === 'USD');
  assert.ok(usdRow);
  assert.strictEqual(usdRow.valueUsd, 7000);
  assert.strictEqual(usdRow.fxComplete, true);
});

// --- Max drawdown (spec: docs/specs/max-drawdown.md, cases A1–A8) ---

function historyOf(values) {
  // Use netWorthUsd with base USD: a plain `netWorth` field is read as legacy CNY.
  return values.map((netWorthUsd, i) => ({
    date: `2024-01-${String(i + 1).padStart(2, '0')}`,
    netWorthUsd,
  }));
}

function maxDrawdownOf(values) {
  const payload = buildNetWorthPayload({ history: historyOf(values), baseCurrency: 'USD' });
  return payload.performance.summary.maxDrawdown;
}

test('maxDrawdown A1: empty history is null', () => {
  assert.strictEqual(maxDrawdownOf([]), null);
});

test('maxDrawdown A2: a single snapshot is null', () => {
  assert.strictEqual(maxDrawdownOf([100]), null);
});

test('maxDrawdown A3: flat history is 0 with peak and trough on the same snapshot', () => {
  const dd = maxDrawdownOf([100, 100, 100]);
  assert.strictEqual(dd.pct, 0);
  assert.strictEqual(dd.peak.date, dd.trough.date);
});

test('maxDrawdown A4: always rising is 0', () => {
  const dd = maxDrawdownOf([100, 110, 120]);
  assert.strictEqual(dd.pct, 0);
  assert.strictEqual(dd.peak.date, dd.trough.date);
});

test('maxDrawdown A5: worked example 100,120,90,130,110 is -25% and recovered', () => {
  const dd = maxDrawdownOf([100, 120, 90, 130, 110]);
  assert.strictEqual(dd.pct, -25);
  assert.deepStrictEqual(dd.peak, { date: '2024-01-02', netWorth: 120 });
  assert.deepStrictEqual(dd.trough, { date: '2024-01-03', netWorth: 90 });
  assert.strictEqual(dd.recovered, true);
});

test('maxDrawdown A6: a bounce below the old peak is not recovered', () => {
  const dd = maxDrawdownOf([100, 50, 60]);
  assert.strictEqual(dd.pct, -50);
  assert.strictEqual(dd.peak.netWorth, 100);
  assert.strictEqual(dd.trough.netWorth, 50);
  assert.strictEqual(dd.recovered, false);
});

test('maxDrawdown A7: ties report the earlier fall', () => {
  const dd = maxDrawdownOf([100, 80, 100, 80]);
  assert.strictEqual(dd.pct, -20);
  assert.strictEqual(dd.peak.date, '2024-01-01');
  assert.strictEqual(dd.trough.date, '2024-01-02');
  assert.strictEqual(dd.recovered, true);
});

test('maxDrawdown A8: non-positive values are skipped as peaks', () => {
  const dd = maxDrawdownOf([0, -10, 50, 25]);
  assert.strictEqual(dd.pct, -50);
  assert.strictEqual(dd.peak.netWorth, 50);
  assert.strictEqual(dd.trough.netWorth, 25);
  assert.strictEqual(dd.recovered, false);
});

test('maxDrawdown A9: no fall counts as recovered', () => {
  assert.strictEqual(maxDrawdownOf([100, 110, 120]).recovered, true);
});

test('maxDrawdown A10: all non-positive history is 0 on the first snapshot', () => {
  const dd = maxDrawdownOf([-10, -20]);
  assert.strictEqual(dd.pct, 0);
  assert.strictEqual(dd.peak.date, '2024-01-01');
  assert.strictEqual(dd.trough.date, '2024-01-01');
});

test('cash row fxRate is quoted in the display base currency', () => {
  const payload = buildNetWorthPayload({
    cashComponents: [
      { id: 'a', name: 'CNY', currency: 'CNY', balance: 100 },
      { id: 'b', name: 'SGD', currency: 'SGD', balance: 100 },
      { id: 'c', name: 'USDC', currency: 'USDC', balance: 100 },
    ],
    fxRatesOverride: { CNY: 0.15, SGD: 0.75 },
    baseCurrency: 'CNY',
  });
  const rates = payload.overview.cashRows.map((row) => Number(row.fxRate.toFixed(6)));
  assert.deepEqual(rates, [1, 5, 6.666667]);
});
