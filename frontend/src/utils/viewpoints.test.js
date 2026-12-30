// Run with: npm run test:unit --prefix frontend
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, findMatches, nearestMark } from './viewpoints.js';

const row = (videoDate, pivotStatus = 'NO', title = 'Bitcoin') => ({
  videoDate, pivotStatus, title, stance: 'Gold too', pivotReason: '',
});
// Newest first, like the API.
const videos = [row('2026-12-30'), row('2026-12-06'), row('2026-12-06', 'YES'), row('2026-09-21', 'YES'), row('2026-04-17')];

test('turning points split the timeline into stretches', () => {
  const timeline = buildTimeline(videos, '2026-12-30');
  assert.deepEqual(timeline.turningPoints, [2, 3]);
  assert.equal(timeline.lastTurningPoint, 2);
  assert.deepEqual(timeline.stretches.map((s) => s.days), [157, 76, 24]);
  assert.deepEqual(timeline.stretches.map((s) => s.isCurrent), [false, false, true]);
});

test('a new pivot row adds a turning point by itself', () => {
  const timeline = buildTimeline([row('2027-01-04', 'YES'), ...videos], '2027-01-04');
  assert.deepEqual(timeline.stretches.map((s) => s.days), [157, 76, 29, 0]);
  assert.equal(timeline.lastTurningPoint, 0);
});

test('the running stretch counts up to today, but never ends before the newest video', () => {
  assert.equal(buildTimeline(videos, '2027-01-05').stretches.at(-1).days, 30);
  // The video dates are UTC+8, so the viewer's "today" can still be the day before.
  assert.equal(buildTimeline(videos, '2026-12-29').end, '2026-12-30');
});

test('without any pivot there is one stretch and no turning point', () => {
  const timeline = buildTimeline([row('2026-05-02'), row('2026-05-01', 'UNVERIFIED')], '2026-05-02');
  assert.equal(timeline.lastTurningPoint, null);
  assert.equal(timeline.stretches.length, 1);
  assert.equal(timeline.stretches[0].afterTurningPoint, false);
});

test('same-day videos stack, oldest at the bottom', () => {
  const { marks, levels } = buildTimeline(videos, '2026-12-30');
  assert.equal(levels, 2);
  assert.equal(marks[2].level, 0);
  assert.equal(marks[1].level, 1);
});

test('months cross the year end', () => {
  const { months } = buildTimeline([row('2027-01-04'), row('2026-11-15')], '2027-01-04');
  assert.deepEqual(months.map((m) => m.date), ['2026-12-01', '2027-01-01']);
});

test('nearestMark picks the closest date, then the closest level', () => {
  const { marks } = buildTimeline(videos, '2026-12-30');
  assert.equal(nearestMark(marks, 0, 3), 4);
  assert.equal(nearestMark(marks, marks[1].left, 1.2), 1);
  assert.equal(nearestMark(marks, marks[1].left, 0), 2);
});

test('findMatches needs every word and can keep only changes of mind', () => {
  assert.deepEqual(findMatches(videos, 'gold 2026-12', false), [0, 1, 2]);
  assert.deepEqual(findMatches(videos, '', true), [2, 3]);
  assert.deepEqual(findMatches(videos, 'silver', false), []);
});
