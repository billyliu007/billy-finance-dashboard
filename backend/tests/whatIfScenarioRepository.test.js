import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterExpectedPriceTargetsForExternalApi,
  lineOrderCreatedAtSql,
  mapTargetPricesToExpectedPrices,
  normalizeHypotheticalPurchaseInputRows,
  normalizeHypotheticalSaleInputRows,
} from '../src/repositories/whatIfScenarioRepository.js';

test('mapTargetPricesToExpectedPrices maps worst and exit; omits exit when second price is zero', () => {
  const out = mapTargetPricesToExpectedPrices([
    { symbol: 'AAPL', currency: 'USD', targetPrice: 100, targetPrice2: 0 },
    { symbol: 'XOM', currency: 'USD', targetPrice: 50, targetPrice2: 55 },
  ]);
  assert.equal(out.length, 2);
  assert.deepEqual(out[0], { symbol: 'AAPL', currency: 'USD', worstPrice: 100, exitPrice: null });
  assert.deepEqual(out[1], { symbol: 'XOM', currency: 'USD', worstPrice: 50, exitPrice: 55 });
});

test('mapTargetPricesToExpectedPrices handles non-array input', () => {
  assert.deepEqual(mapTargetPricesToExpectedPrices(null), []);
  assert.deepEqual(mapTargetPricesToExpectedPrices(undefined), []);
});

test('filterExpectedPriceTargetsForExternalApi drops zero-holding symbols without hypo buys', () => {
  const targets = [
    { symbol: 'AAPL', targetPrice: 1, targetPrice2: 0, currency: 'USD' },
    { symbol: 'DEAD', targetPrice: 2, targetPrice2: 0, currency: 'USD' },
  ];
  const purchases = [{ symbol: 'MSFT', qty: 1, buyPrice: 10, currency: 'USD' }];
  const tableRows = [{ symbol: 'AAPL', qty: 5 }];
  const out = filterExpectedPriceTargetsForExternalApi(targets, purchases, tableRows);
  assert.deepEqual(
    out.map((r) => r.symbol),
    ['AAPL'],
  );
});

test('filterExpectedPriceTargetsForExternalApi keeps row when hypo buy exists even with zero holding', () => {
  const targets = [{ symbol: 'MSFT', targetPrice: 1, targetPrice2: 0, currency: 'USD' }];
  const purchases = [{ symbol: 'MSFT', qty: 2, buyPrice: 10, currency: 'USD' }];
  const out = filterExpectedPriceTargetsForExternalApi(targets, purchases, []);
  assert.equal(out.length, 1);
  assert.strictEqual(out[0].symbol, 'MSFT');
});

test('filterExpectedPriceTargetsForExternalApi ignores hypo rows with zero qty', () => {
  const targets = [{ symbol: 'X', targetPrice: 1, targetPrice2: 0, currency: 'USD' }];
  const purchases = [{ symbol: 'X', qty: 0, buyPrice: 1, currency: 'USD' }];
  const out = filterExpectedPriceTargetsForExternalApi(targets, purchases, []);
  assert.equal(out.length, 0);
});

test('lineOrderCreatedAtSql offsets NOW() by the line index parameter', () => {
  assert.equal(lineOrderCreatedAtSql('$8'), "NOW() + ($8::int * INTERVAL '1 microsecond')");
});

test('normalizeHypotheticalPurchaseInputRows keeps an edited line in place with its filled flag', () => {
  const out = normalizeHypotheticalPurchaseInputRows([
    { symbol: 'btc', qty: '0.04346296', buyPrice: '48317', currency: 'usd', comment: ' first ', isFilled: true },
    { symbol: 'BTC', qty: 0.2, buyPrice: 41000, currency: 'USD', comment: 'edited line', isFilled: false },
    { symbol: 'BTC', qty: 0.1, buyPrice: 34689, currency: 'USD', comment: '', isFilled: false },
  ]);
  assert.deepEqual(out, [
    { symbol: 'BTC', qty: 0.04346296, buyPrice: 48317, currency: 'USD', comment: 'first', isFilled: true },
    { symbol: 'BTC', qty: 0.2, buyPrice: 41000, currency: 'USD', comment: 'edited line', isFilled: false },
    { symbol: 'BTC', qty: 0.1, buyPrice: 34689, currency: 'USD', comment: null, isFilled: false },
  ]);
});

test('normalizeHypotheticalPurchaseInputRows rejects invalid qty, price and sellPrice on buys', () => {
  assert.throws(
    () => normalizeHypotheticalPurchaseInputRows([{ symbol: 'BTC', qty: 0, buyPrice: 1 }]),
    /row 1: qty must be > 0/,
  );
  assert.throws(
    () => normalizeHypotheticalPurchaseInputRows([{ symbol: 'BTC', qty: 1, buyPrice: -1 }]),
    /buyPrice must be 0 or greater/,
  );
  assert.throws(
    () => normalizeHypotheticalPurchaseInputRows([{ symbol: 'BTC', qty: 1, buyPrice: 1, sellPrice: 2 }]),
    /sellPrice is not allowed/,
  );
  assert.throws(() => normalizeHypotheticalPurchaseInputRows([{ symbol: ' ', qty: 1, buyPrice: 1 }]), /symbol is required/);
});

test('normalizeHypotheticalSaleInputRows normalizes fee and comment and validates values', () => {
  const out = normalizeHypotheticalSaleInputRows([
    { symbol: 'eth', qty: '1.5', sellPrice: '4200', feeFlat: '', currency: 'usdt', comment: ' trim ' },
    { symbol: 'ETH', qty: 0.5, sellPrice: 5000, feeFlat: 3, currency: 'USDT', comment: null },
  ]);
  assert.deepEqual(out, [
    { symbol: 'ETH', qty: 1.5, sellPrice: 4200, feeFlat: null, currency: 'USDT', comment: 'trim' },
    { symbol: 'ETH', qty: 0.5, sellPrice: 5000, feeFlat: 3, currency: 'USDT', comment: null },
  ]);
  assert.throws(
    () => normalizeHypotheticalSaleInputRows([{ symbol: 'ETH', qty: -1, sellPrice: 1 }]),
    /qty must be > 0/,
  );
  assert.throws(
    () => normalizeHypotheticalSaleInputRows([{ symbol: 'ETH', qty: 1, sellPrice: -5 }]),
    /sellPrice must be 0 or greater/,
  );
  assert.throws(
    () => normalizeHypotheticalSaleInputRows([{ symbol: 'ETH', qty: 1, sellPrice: 5, feeFlat: -1 }]),
    /feeFlat must be 0 or greater/,
  );
});
