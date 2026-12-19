// Spec: docs/specs/max-drawdown.md, "Amount display acceptance" (E1–E5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDrawdownSubtitle } from './drawdownSubtitle.js';

const fall = {
  pct: -25,
  peak: { date: '2024-02-01', netWorth: 120000 },
  trough: { date: '2024-03-01', netWorth: 90000 },
  recovered: false,
};

test('drawdown subtitle E1: SGD amounts', () => {
  const s = buildDrawdownSubtitle(fall, { baseCurrency: 'SGD', locale: 'en-US' });
  assert.equal(s.amounts, 'S$120,000 -> S$90,000');
  assert.equal(s.dates, '02/01/2024 -> 03/01/2024');
  assert.equal(s.recovered, false);
});

test('drawdown subtitle E2: USD amounts', () => {
  const s = buildDrawdownSubtitle(fall, { baseCurrency: 'USD', locale: 'en-US' });
  assert.equal(s.amounts, '$120,000.00 -> $90,000.00');
});

test('drawdown subtitle E3: hidden values hide only the amounts', () => {
  const s = buildDrawdownSubtitle(fall, { baseCurrency: 'SGD', hideValues: true, locale: 'en-US' });
  assert.equal(s.amounts, 'Hidden');
  assert.equal(s.dates, '02/01/2024 -> 03/01/2024');
  assert.equal(s.recovered, false);
});

test('drawdown subtitle E4: no fall means no subtitle', () => {
  assert.equal(buildDrawdownSubtitle({ ...fall, pct: 0 }, { baseCurrency: 'SGD' }), null);
});

test('drawdown subtitle E5: no data means no subtitle', () => {
  assert.equal(buildDrawdownSubtitle(null, { baseCurrency: 'SGD' }), null);
});
