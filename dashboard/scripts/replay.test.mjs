import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { events, formatTime, metricsFor, ruleAt } from '../src/replay.ts';

test('every record survives conversion and events stay chronologically sorted', async () => {
  const read = async (name) => JSON.parse(await readFile(new URL(`../data/raw/${name}.json`, import.meta.url)));
  const [config, trail, lambda] = await Promise.all(['config', 'cloudtrail', 'lambda'].map(read));
  assert.equal(events.length, config.length + trail.length + lambda.length * 2);
  for (const [index, event] of events.entries()) {
    if (index) assert.ok(Date.parse(events[index - 1].timestamp) <= Date.parse(event.timestamp));
    const originals = event.source === 'AWS Config' ? config : event.source === 'CloudTrail' ? trail : lambda;
    assert.ok(originals.some((item) => JSON.stringify(item) === JSON.stringify(event.evidence)));
  }
  assert.equal(events.filter((event) => event.status === 'time-match' && event.eventType === 'lambda-start').length, 2);
});

test('Config state, UTC+8 and measured intervals follow the evidence', () => {
  const first = events.filter((event) => event.incidentId === 'E3-1');
  const second = events.filter((event) => event.incidentId === 'E3-2');
  const metrics = [first, second].map(metricsFor);
  assert.deepEqual(metrics, [{ cloudTrail: 67, config: 127.46 }, { cloudTrail: 52, config: 135.591 }]);
  assert.equal((metrics[0].cloudTrail + metrics[1].cloudTrail) / 2, 59.5);
  const failed = second.find((event) => event.status === 'failed');
  assert.equal(ruleAt(events, failed), 'present');
  assert.deepEqual(events.filter((event) => event.source === 'AWS Config').map((event) => ruleAt(events, event)),
    ['present', 'missing', 'present', 'missing', 'present']);
  assert.equal(formatTime(first[0].timestamp, 'Asia/Taipei'), '2026-12-28 21:37:16.025000');
  assert.equal(formatTime('2026-12-28T23:59:59Z', 'Asia/Taipei'), '2026-12-29 07:59:59');
});
