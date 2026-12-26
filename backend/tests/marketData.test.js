import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { SwrCache } from '../src/lib/swrCache.js';
import { fetchFxRatesWithFallback } from '../src/lib/fx.js';
import { fetchCoinbaseQuote } from '../src/lib/coinbase.js';
import { crossRate } from '../src/services/cashTransferService.js';

const flush = () => new Promise((resolve) => setImmediate(resolve));

function setup(t, options = { ttlMs: 60_000, staleMs: 300_000 }) {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  return { cache: new SwrCache(options), tick: (ms) => t.mock.timers.tick(ms) };
}

test('fresh values are served without reloading; concurrent loads are shared', async (t) => {
  const { cache } = setup(t);
  const load = mock.fn(async () => 1);
  assert.deepEqual(await Promise.all([cache.getOrLoad('k', load), cache.getOrLoad('k', load)]), [1, 1]);
  assert.equal(await cache.getOrLoad('k', load), 1);
  assert.equal(load.mock.callCount(), 1);
});

test('a stale value is returned at once and refreshed in the background', async (t) => {
  const { cache, tick } = setup(t);
  await cache.getOrLoad('k', async () => 1);
  tick(61_000);
  assert.equal(await cache.getOrLoad('k', async () => 2), 1);
  await flush();
  assert.equal(await cache.getOrLoad('k', async () => 3), 2);
});

test('values older than the stale window are never served', async (t) => {
  const { cache, tick } = setup(t);
  await cache.getOrLoad('k', async () => 1);
  tick(361_000);
  assert.equal(await cache.getOrLoad('k', async () => 2), 2);
});

test('a failing provider keeps the last value only until the stale window ends', async (t) => {
  const { cache, tick } = setup(t);
  const fail = async () => { throw new Error('down'); };
  await cache.getOrLoad('k', async () => 1);
  for (let i = 0; i < 11; i += 1) {
    tick(31_000);
    assert.equal(await cache.getOrLoad('k', fail), 1);
    await flush();
  }
  tick(31_000); // 372s after the last good load
  assert.equal(await cache.getOrLoad('k', fail), null);
});

test('misses are remembered briefly, then retried', async (t) => {
  const { cache, tick } = setup(t);
  assert.equal(await cache.getOrLoad('k', async () => null), null);
  assert.equal(await cache.getOrLoad('k', async () => 1), null);
  tick(30_000);
  assert.equal(await cache.getOrLoad('k', async () => 1), 1);
});

test('with missStaleMs, retrying a miss does not block the caller', async (t) => {
  const { cache, tick } = setup(t, { ttlMs: 60_000, missStaleMs: 300_000 });
  await cache.getOrLoad('k', async () => null);
  tick(31_000);
  assert.equal(await cache.getOrLoad('k', async () => 1), null);
  await flush();
  assert.equal(await cache.getOrLoad('k', async () => 2), 1);
});

function mockFetch(t, handler) {
  return t.mock.method(globalThis, 'fetch', async (url) => {
    const body = handler(String(url));
    return new Response(JSON.stringify(body ?? {}), { status: body ? 200 : 503 });
  });
}

test('FX: gaps in Frankfurter are filled from open.er-api', async (t) => {
  mockFetch(t, (url) =>
    url.includes('frankfurter')
      ? { rates: { CNY: 8 } }
      : { rates: { CNY: 4, SGD: 2, EUR: 1, GBP: 1, JPY: 100, HKD: 8 } });
  const { rates, providersUsed } = await fetchFxRatesWithFallback();
  assert.equal(rates.USD, 1);
  assert.equal(rates.CNY, 0.125);
  assert.equal(rates.SGD, 0.5);
  assert.deepEqual(providersUsed, ['frankfurter', 'open.er-api']);
});

test('FX: total outage yields USD only, never invented rates', async (t) => {
  mockFetch(t, () => null);
  assert.deepEqual((await fetchFxRatesWithFallback()).rates, { USD: 1 });
});

test('Coinbase: falls back to other quote currencies', async (t) => {
  const fetchMock = mockFetch(t, (url) => (url.includes('ADA-USD/') ? { price: '0.4' } : null));
  assert.equal((await fetchCoinbaseQuote('ADA', 'ADA-USDC')).pair, 'ADA-USD');
  assert.equal(fetchMock.mock.callCount(), 3); // USDC, USDT, USD
});

test('cross rate converts through USD, including CNY (regression: CNY was treated as 1)', () => {
  const usdPerUnit = { USD: 1, CNY: 0.125, SGD: 0.75 };
  assert.equal(crossRate(usdPerUnit, 'USD', 'CNY'), 8);
  assert.equal(crossRate(usdPerUnit, 'CNY', 'USD'), 0.125);
  assert.equal(crossRate(usdPerUnit, 'SGD', 'CNY'), 6);
  assert.equal(crossRate({ USD: 1 }, 'USD', 'CNY'), null);
});
