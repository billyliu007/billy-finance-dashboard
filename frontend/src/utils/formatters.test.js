// Run with: npm run test:unit --prefix frontend
// Spec: docs/specs/max-drawdown.md, "Date display acceptance" (D1–D4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDateOnly } from './formatters.js';

function inTimeZone(tz, fn) {
  const previous = process.env.TZ;
  process.env.TZ = tz;
  try {
    return fn();
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
}

test('formatDateOnly D1: en-US in Singapore shows the stored date', () => {
  assert.equal(inTimeZone('Asia/Singapore', () => formatDateOnly('2024-02-01', 'en-US')), '02/01/2024');
});

test('formatDateOnly D2: en-US in New York does not shift to the previous day', () => {
  assert.equal(inTimeZone('America/New_York', () => formatDateOnly('2024-02-01', 'en-US')), '02/01/2024');
});

test('formatDateOnly D3: en-GB uses day/month order', () => {
  assert.equal(formatDateOnly('2024-02-01', 'en-GB'), '01/02/2024');
});

test('formatDateOnly D4: empty or invalid input shows "-"', () => {
  for (const value of ['', null, undefined, 'not a date', '2024-13-40']) {
    assert.equal(formatDateOnly(value, 'en-US'), '-', `input: ${value}`);
  }
});
