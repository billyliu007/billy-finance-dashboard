import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanStance,
  extractPivotReason,
  resolveBenCowenLedger,
  resolveBenCowenSummary,
} from '../src/services/benCowenService.js';

test('extractPivotReason drops the status prefix', () => {
  assert.equal(extractPivotReason('NO — apathy supports existing thesis'), 'apathy supports existing thesis');
  assert.equal(extractPivotReason('YES: now bullish'), 'now bullish');
  assert.equal(extractPivotReason('NO'), '');
  assert.equal(extractPivotReason('Notable shift'), 'Notable shift');
  assert.equal(extractPivotReason(null), '');
});

test('cleanStance drops the pivot marker and bold, nothing else', () => {
  assert.equal(cleanStance('⚠️ EXPLICIT PIVOT: Ben admits'), 'Ben admits');
  assert.equal(cleanStance('⚠️ PIVOT: Declares'), 'Declares');
  assert.equal(cleanStance('Post-pivot; **base case** holds'), 'Post-pivot; base case holds');
  assert.equal(cleanStance('"Quoted" start'), '"Quoted" start');
});

test('resolveBenCowenLedger replaces pivotText with pivotReason and keeps order', async () => {
  const listVideos = async () => [
    { videoId: 'bbbbbbbbbbb', pivotStatus: 'YES', pivotText: 'YES — reversal', stance: '⚠️ PIVOT: up' },
    { videoId: 'aaaaaaaaaaa', pivotStatus: 'NO', pivotText: 'NO', stance: 'same' },
  ];
  assert.deepEqual(await resolveBenCowenLedger({ listVideos }), {
    videos: [
      { videoId: 'bbbbbbbbbbb', pivotStatus: 'YES', stance: 'up', pivotReason: 'reversal' },
      { videoId: 'aaaaaaaaaaa', pivotStatus: 'NO', stance: 'same', pivotReason: '' },
    ],
  });
});

test('a database without the ledger gives 503; other errors pass through', async () => {
  const failWith = (code) => async () => {
    throw Object.assign(new Error('db'), { code });
  };
  await assert.rejects(resolveBenCowenLedger({ listVideos: failWith('42P01') }), { statusCode: 503 });
  await assert.rejects(resolveBenCowenLedger({ listVideos: failWith('22P02') }), { code: '22P02' });
});

test('resolveBenCowenSummary validates the id before querying and 404s on unknown videos', async () => {
  let calls = 0;
  const findSummary = async () => {
    calls += 1;
    return null;
  };
  await assert.rejects(resolveBenCowenSummary('bad id', { findSummary }), { statusCode: 400 });
  assert.equal(calls, 0);
  await assert.rejects(resolveBenCowenSummary('xf7Fei3Tql8', { findSummary }), { statusCode: 404 });
});

test('resolveBenCowenSummary returns null summaries as they are', async () => {
  const row = { videoId: 'xf7Fei3Tql8', summaryEn: null, summaryZh: null };
  assert.deepEqual(await resolveBenCowenSummary(row.videoId, { findSummary: async () => row }), row);
});
