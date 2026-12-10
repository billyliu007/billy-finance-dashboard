import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReplaceAllRows, normalizeSettingsImportPayload } from '../src/services/settingsDataTransferService.js';

function backup(overrides = {}) {
  return {
    version: 1,
    cash: [{ id: 'c1', currency: 'USD', name: 'Broker', balance: 100 }],
    netWorthHistory: [],
    holdings: [{ symbol: 'QQQM', category: 'stock', currency: 'USD', qty: 1, purchasePrice: 200 }],
    transactions: [
      { symbol: 'QQQM', type: 'BUY', txDate: '2026-12-01', qty: 1, avgCostPerUnit: 200, feeFlat: 0, deductCashId: 'c1' },
    ],
    positionArchives: [],
    scenarioPlanning: {
      scenarios: [
        { id: 's1', name: 'A', isActive: true, targetPrices: [{ symbol: 'QQQM', targetPrice: 250 }], hypotheticalPurchases: [], hypotheticalSales: [] },
        { name: 'B', isActive: false, targetPrices: [], hypotheticalPurchases: [{ symbol: 'BTC', qty: 0.1, buyPrice: 50000 }], hypotheticalSales: [] },
      ],
    },
    ...overrides,
  };
}

function counter() {
  let n = 0;
  return () => `id-${++n}`;
}

test('buildReplaceAllRows gives new ids and points transactions at the new cash ids', () => {
  const rows = buildReplaceAllRows(normalizeSettingsImportPayload(backup()), counter());
  assert.equal(rows.cash[0].id, 'id-1');
  assert.equal(rows.transactions[0].deductCashId, 'id-1');
  assert.equal(rows.transactions[0].creditCashId, null);
  assert.deepEqual(rows.scenarios.map((s) => [s.id, s.name]), [['id-2', 'A'], ['id-3', 'B']]);
  assert.equal(rows.targetPrices[0].scenarioId, 'id-2');
  assert.equal(rows.hypotheticalPurchases[0].scenarioId, 'id-3');
  assert.equal(rows.holdings.length, 1);
});

test('buildReplaceAllRows rejects a transaction linked to a cash id missing from the backup', () => {
  const input = backup();
  input.transactions[0].deductCashId = 'missing';
  assert.throws(() => buildReplaceAllRows(normalizeSettingsImportPayload(input), counter()), /deductCashId does not match/);
});
