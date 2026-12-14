import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboardBuckets } from '../src/features/finance/dashboard-period.ts';

test('dashboard periods cover calendar intervals without gaps', () => {
  const now = new Date(2026, 1, 15, 12);
  for (const [period, count] of [['daily', 24], ['weekly', 7], ['monthly', 28], ['yearly', 12]]) {
    const buckets = dashboardBuckets(period, now, '', '');
    assert.equal(buckets.length, count);
    for (let i = 1; i < buckets.length; i++) assert.equal(buckets[i].start.getTime(), buckets[i - 1].end.getTime() + 1);
  }
});

test('custom period includes both days, rejects incomplete and reversed ranges, and limits bucket count', () => {
  const now = new Date(2026, 0, 1);
  assert.deepEqual(dashboardBuckets('custom', now, '', ''), []);
  assert.deepEqual(dashboardBuckets('custom', now, '2026-02-02', '2026-02-01'), []);
  const buckets = dashboardBuckets('custom', now, '2026-01-01', '2026-12-31');
  assert.ok(buckets.length <= 12);
  assert.equal(buckets[0].start.getDate(), 1);
  assert.equal(buckets.at(-1).end.getDate(), 31);
  assert.equal(buckets.at(-1).end.getMonth(), 11);
});
