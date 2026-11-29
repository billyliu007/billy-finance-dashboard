import test from 'node:test';
import assert from 'node:assert/strict';
import { matchWebullTrades, parseCsv, parseWebullOrdersCsv, parseWebullTime } from '../src/lib/webullCsv.js';
import { createBrokerImportService } from '../src/services/brokerImportService.js';

const SAMPLE = `Symbol,Side,Status,Filled/Total Qty,Price/Avg Price,Time-in-Force,Placed Time,Filled Time
"QQQM
Invesco NASDAQ 100 ETF",BUY,Filled,200.00/200.00,"@MARKET
264.2658",DAY,2026/11/27 10:30:15 EST,2026/11/27 10:30:15 EST
"QQQM
Invesco NASDAQ 100 ETF",BUY,Filled,2/2,"@267.30
267.30",DAY,2026/11/23 10:08:43 EST,2026/11/23 11:38:07 EST
"QQQM
Invesco NASDAQ 100 ETF",BUY,Filled,200.00/200.00,"@MARKET
273.1456",DAY,2026/11/19 10:30:05 EST,2026/11/19 10:30:05 EST
"AAPL
Apple Inc",SELL,Cancelled,0/5,"@300.00
",DAY,2026/11/18 10:00:00 EST,
"QQQM
Invesco NASDAQ 100 ETF",BUY,Filled,2/2,"@MARKET
268.595",DAY,2026/11/05 11:02:40 EST,2026/11/05 11:02:40 EST
`;

test('parseCsv keeps quoted newlines inside one field', () => {
  const rows = parseCsv('a,b\n"x\ny",2\n');
  assert.deepStrictEqual(rows, [['a', 'b'], ['x\ny', '2']]);
});

test('parseWebullTime reads Eastern time', () => {
  const t = parseWebullTime('2026/11/27 10:30:15 EST');
  assert.strictEqual(t.date, '2026-11-27');
  assert.strictEqual(t.iso, '2026-11-27T15:30:15.000Z');
  assert.strictEqual(t.ref, '20261127103015');
});

test('parseWebullOrdersCsv: amount orders become shares, unfilled rows are skipped, oldest first', () => {
  const { trades, skipped } = parseWebullOrdersCsv(SAMPLE);
  assert.strictEqual(trades.length, 4);
  assert.strictEqual(skipped.length, 1);
  assert.strictEqual(skipped[0].reason, 'not_filled');
  assert.deepStrictEqual(trades.map((t) => t.txDate), ['2026-11-05', '2026-11-19', '2026-11-23', '2026-11-27']);
  const amount = trades[3];
  assert.strictEqual(amount.isAmountOrder, true);
  assert.strictEqual(amount.qty, 0.75681); // matches Webull's filled quantity
  assert.strictEqual(amount.amount, 200);
  assert.strictEqual(amount.price, 264.2658);
  assert.strictEqual(trades[1].qty, 0.73221);
  assert.strictEqual(trades[2].qty, 2);
  assert.strictEqual(trades[2].isAmountOrder, false);
  assert.strictEqual(trades[2].txDate, '2026-11-23');
  assert.strictEqual(trades[2].ref, 'WB20261123113807B');
  assert.strictEqual(trades[2].name, 'Invesco NASDAQ 100 ETF');
});

test('parseWebullOrdersCsv rejects other files', () => {
  assert.throws(() => parseWebullOrdersCsv('Date,Amount\n2026-01-01,5\n'), /Webull Order Records/);
});

test('matchWebullTrades: by reference first, then similarity', () => {
  const { trades } = parseWebullOrdersCsv(SAMPLE);
  const txs = [
    { id: 'a', symbol: 'QQQM', type: 'BUY', txDate: '2026-11-01', qty: 9, avgCostPerUnit: 1, notes: 'Webull WB20261127103015B' },
    { id: 'b', symbol: 'QQQM', type: 'BUY', txDate: '2026-11-23', qty: 2, avgCostPerUnit: 267.3, notes: null },
    { id: 'c', symbol: 'QQQM', type: 'BUY', txDate: '2026-11-05', qty: 2, avgCostPerUnit: 250, notes: null }, // price too far
    { id: 'd', symbol: 'QQQM', type: 'BUY', txDate: '2026-11-19', qty: 0.73221, avgCostPerUnit: 273.15, notes: null, isRecurring: true },
  ];
  const m = matchWebullTrades(trades, txs);
  assert.strictEqual(m.get(trades[3].key), 'a');
  assert.strictEqual(m.get(trades[2].key), 'b');
  assert.strictEqual(m.has(trades[0].key), false);
  assert.strictEqual(m.has(trades[1].key), false);
});

function fakeService({ transactions = [], holdings = {}, known = ['QQQM'] } = {}) {
  const recorded = [];
  const service = createBrokerImportService({
    repo: {
      getPositionHolding: async (_u, s) => holdings[s] || null,
      findUsStockSymbol: async (s) => (known.includes(s) ? { symbol: s } : null),
    },
    listTransactions: async () => transactions,
    tradeService: {
      recordTrade: async (_u, body) => {
        if (body.side === 'SELL') {
          const e = new Error('Cannot sell'); e.code = 'insufficient_holding'; throw e;
        }
        recorded.push(body);
        return { ok: true };
      },
    },
  });
  return { service, recorded };
}

test('preview marks recorded, new and unsupported trades', async () => {
  const csv = `${SAMPLE}"BTC\nBitcoin",BUY,Filled,1/1,"@MARKET\n90000",DAY,2026/11/20 10:00:00 EST,2026/11/20 10:00:00 EST\n`;
  const { service } = fakeService({
    transactions: [{ id: 'b', symbol: 'QQQM', type: 'BUY', txDate: '2026-11-23', qty: 2, avgCostPerUnit: 267.3 }],
    holdings: { BTC: { category: 'Crypto Assets' } },
  });
  const out = await service.preview('u1', csv);
  const byDate = Object.fromEntries(out.trades.map((t) => [`${t.symbol}:${t.txDate}`, t]));
  assert.strictEqual(byDate['QQQM:2026-11-23'].status, 'recorded');
  assert.strictEqual(byDate['QQQM:2026-11-27'].status, 'new');
  assert.strictEqual(byDate['QQQM:2026-11-27'].newAsset, true);
  assert.strictEqual(byDate['BTC:2026-11-20'].status, 'unsupported');
  assert.strictEqual(byDate['BTC:2026-11-20'].unsupportedReason, 'asset_type_mismatch');
});

test('importTrades records the chosen trades oldest first with the Webull reference', async () => {
  const { service, recorded } = fakeService({
    transactions: [{ id: 'b', symbol: 'QQQM', type: 'BUY', txDate: '2026-11-23', qty: 2, avgCostPerUnit: 267.3 }],
  });
  const { trades } = await service.preview('u1', SAMPLE);
  const keys = trades.map((t) => t.key); // includes the already-recorded one
  const out = await service.importTrades('u1', { csv: SAMPLE, keys, cashAccountId: 'cash-1' });
  assert.strictEqual(out.imported, 3);
  assert.strictEqual(out.failed, 1);
  assert.strictEqual(out.results.find((r) => !r.ok).code, 'already_recorded');
  assert.deepStrictEqual(recorded.map((r) => r.date), ['2026-11-05', '2026-11-19', '2026-11-27']);
  assert.strictEqual(recorded[2].qty, 0.75681);
  assert.strictEqual(recorded[2].notes, 'Webull WB20261127103015B');
  assert.strictEqual(recorded[2].cashAccountId, 'cash-1');
  assert.strictEqual(recorded[2].assetType, 'stock');
});
