import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecurringBuyService } from '../src/services/recurringBuyService.js';

const USER = 'user-1';
const PLAN_ID = '11111111-1111-1111-1111-111111111111';
const PLAN = { id: PLAN_ID, symbol: 'BTC', name: 'Binance BTC DCA', txDate: '2025-01-06', qty: 0.05, invested: 4000 };

function makeService({ plan = PLAN, updateError = null } = {}) {
  const updates = [];
  const svc = createRecurringBuyService({
    listPlans: async (userId, symbol) => [plan].filter((p) => p && (!symbol || p.symbol === symbol)),
    getPlan: async (userId, id) => (plan && id === plan.id ? { ...plan } : null),
    updatePlan: async (args) => {
      if (updateError) throw new Error(updateError);
      updates.push(args);
      return { id: args.transactionId };
    },
  });
  return { svc, updates };
}

test('list returns plans with totals and average cost, filtered by symbol', async () => {
  const { svc } = makeService();
  const all = await svc.list(USER);
  assert.deepEqual(all.recurringBuys, [{
    id: PLAN_ID, symbol: 'BTC', name: 'Binance BTC DCA', startDate: '2025-01-06', totalQty: 0.05, totalInvested: 4000, avgCostPerUnit: 80000,
  }]);
  assert.equal((await svc.list(USER, { symbol: 'eth' })).recurringBuys.length, 0);
  assert.equal((await svc.list(USER, { symbol: ' btc ' })).recurringBuys.length, 1);
});

test('setTotals keeps name and start date, and reports the cash difference', async () => {
  const { svc, updates } = makeService();
  const result = await svc.setTotals(USER, PLAN_ID, { totalQty: 0.06, totalInvested: 4850, cashAccountId: 'cash-1' });
  assert.equal(updates.length, 1);
  assert.equal(updates[0].transactionId, PLAN_ID);
  assert.equal(updates[0].buy.name, 'Binance BTC DCA');
  assert.equal(updates[0].buy.txDate, '2025-01-06');
  assert.equal(updates[0].buy.qty, 0.06);
  assert.equal(updates[0].buy.cashId, 'cash-1');
  assert.equal(result.before.totalInvested, 4000);
  assert.equal(result.after.totalQty, 0.06);
  assert.equal(result.after.totalInvested, 4850);
  assert.equal(result.cashDelta, -850);
});

test('setTotals without a cash account moves no cash', async () => {
  const { svc, updates } = makeService();
  const result = await svc.setTotals(USER, PLAN_ID, { totalQty: '0.07', totalInvested: '5600', name: 'BTC weekly', startDate: '2025-02-01' });
  assert.equal(updates[0].buy.cashId, null);
  assert.equal(updates[0].buy.name, 'BTC weekly');
  assert.equal(result.after.startDate, '2025-02-01');
  assert.equal(result.cashDelta, 0);
});

test('setTotals rejects missing totals, bad values and unknown plans with codes', async () => {
  const { svc, updates } = makeService();
  await assert.rejects(svc.setTotals(USER, PLAN_ID, { totalQty: 1 }), (e) => e.statusCode === 400 && e.code === 'invalid_input');
  await assert.rejects(svc.setTotals(USER, PLAN_ID, { totalQty: -1, totalInvested: 10 }), (e) => e.code === 'invalid_input');
  await assert.rejects(svc.setTotals(USER, PLAN_ID, { totalQty: 1, totalInvested: 10, startDate: '2025-13-01' }), (e) => e.code === 'invalid_input');
  await assert.rejects(svc.setTotals(USER, 'nope', { totalQty: 1, totalInvested: 10 }), (e) => e.statusCode === 404 && e.code === 'recurring_not_found');
  assert.equal(updates.length, 0);
});

test('repository refusals (cash, sold more than total) come back as update_rejected', async () => {
  const { svc } = makeService({ updateError: 'Cash currency mismatch: expected USDT or USDC for BTC.' });
  await assert.rejects(svc.setTotals(USER, PLAN_ID, { totalQty: 1, totalInvested: 10, cashAccountId: 'x' }), (e) => e.code === 'update_rejected' && /mismatch/.test(e.message));
  const sold = makeService({ updateError: 'This total is lower than the BTC you have already sold.' });
  await assert.rejects(sold.svc.setTotals(USER, PLAN_ID, { totalQty: 0.001, totalInvested: 10 }), (e) => e.code === 'update_rejected');
  const cashMissing = makeService({ updateError: 'Selected cash item not found.' });
  await assert.rejects(cashMissing.svc.setTotals(USER, PLAN_ID, { totalQty: 1, totalInvested: 10, cashAccountId: 'x' }), (e) => e.code === 'update_rejected');
});

function makeCreateService({ holding = { category: 'Crypto Assets' }, plans = [], createError = null } = {}) {
  const calls = [];
  const svc = createRecurringBuyService({
    listPlans: async () => plans,
    getPlan: async () => null,
    updatePlan: async () => { throw new Error('not used'); },
    getHolding: async () => holding,
    createPlan: async (args) => {
      calls.push(['create', args]);
      if (createError) throw new Error(createError);
      return { id: 'new-plan' };
    },
    removePosition: async (...args) => { calls.push(['remove', args]); },
    tradeService: { ensureAsset: async (_u, a) => { calls.push(['ensureAsset', a]); return !holding; } },
  });
  return { svc, calls };
}

const NOW = { now: new Date('2026-12-10T12:00:00Z') };
const NEW_PLAN = {
  assetType: 'crypto', symbol: 'btc', name: 'BTC Recurring Plan', totalQty: 0.034454, totalInvested: 1793.23814657,
  startDate: '2026-11-29', cashAccountId: 'cash-usdc',
};

test('setTotals dryRun reports the change without writing', async () => {
  const { svc, updates } = makeService();
  const result = await svc.setTotals(USER, PLAN_ID, { totalQty: 0.06, totalInvested: 4850, cashAccountId: 'cash-1', dryRun: true });
  assert.equal(updates.length, 0);
  assert.equal(result.dryRun, true);
  assert.equal(result.changed, true);
  assert.equal(result.cashDelta, -850);
  const same = await svc.setTotals(USER, PLAN_ID, { totalQty: 0.05, totalInvested: 4000, dryRun: true });
  assert.equal(same.changed, false);
});

test('create adds the asset and the plan; the full total leaves cash', async () => {
  const { svc, calls } = makeCreateService({ holding: null });
  const result = await svc.create(USER, NEW_PLAN, NOW);
  assert.deepEqual(calls.map((c) => c[0]), ['ensureAsset', 'create']);
  assert.equal(calls[0][1].symbol, 'BTC');
  assert.equal(calls[1][1].buy.txDate, '2026-11-29');
  assert.equal(result.assetCreated, true);
  assert.equal(result.plan.id, 'new-plan');
  assert.equal(result.plan.totalQty, 0.034454);
  assert.equal(result.cashDelta, -1793.23814657);
});

test('create dryRun writes nothing', async () => {
  const { svc, calls } = makeCreateService({ holding: null });
  const result = await svc.create(USER, { ...NEW_PLAN, dryRun: true }, NOW);
  assert.equal(calls.length, 0);
  assert.equal(result.dryRun, true);
  assert.equal(result.assetCreated, true);
});

test('create refuses a name already used (409 with the existing id) and a type mismatch', async () => {
  const { svc } = makeCreateService({ plans: [{ id: PLAN_ID, name: 'btc recurring plan' }] });
  await assert.rejects(svc.create(USER, NEW_PLAN, NOW), (e) => e.statusCode === 409 && e.code === 'recurring_exists' && e.details.id === PLAN_ID);
  const stock = makeCreateService({ holding: { category: 'US Stock Assets' } });
  await assert.rejects(stock.svc.create(USER, NEW_PLAN, NOW), (e) => e.code === 'asset_type_mismatch');
  await assert.rejects(svc.create(USER, { ...NEW_PLAN, assetType: 'bond' }, NOW), (e) => e.code === 'invalid_input');
  await assert.rejects(svc.create(USER, { ...NEW_PLAN, startDate: '2027-01-01' }, NOW), /future/);
});

test('a failed create removes the asset it just added', async () => {
  const { svc, calls } = makeCreateService({ holding: null, createError: 'Cash currency mismatch: expected USDT or USDC for BTC.' });
  await assert.rejects(svc.create(USER, NEW_PLAN, NOW), (e) => e.code === 'create_rejected');
  assert.deepEqual(calls.map((c) => c[0]), ['ensureAsset', 'create', 'remove']);
});
