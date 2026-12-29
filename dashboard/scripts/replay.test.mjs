import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { events, formatTime, metricsFor, ruleAt, incidents } from '../src/replay.ts';

test('every record survives conversion and events stay chronologically sorted', async () => {
  const read = async (name) => JSON.parse(await readFile(new URL(`../data/raw/${name}.json`, import.meta.url)));
  const [config, trail, lambda, player] = await Promise.all(['config', 'cloudtrail', 'lambda', 'player'].map(read));
  assert.equal(events.length, config.length + trail.length + lambda.length * 2 + player.length);
  for (const [index, event] of events.entries()) {
    if (index) assert.ok(Date.parse(events[index - 1].timestamp) <= Date.parse(event.timestamp));
    const originals = event.source === 'AWS Config' ? config : event.source === 'CloudTrail' ? trail : event.source === 'Team verification' ? player : lambda;
    assert.ok(originals.some((item) => JSON.stringify(item) === JSON.stringify(event.evidence)));
  }
  assert.equal(events.filter((event) => event.status === 'time-match' && event.eventType === 'lambda-start').length, 2);
});

test('review corrections preserve timestamps and distinguish evidence types', () => {
  assert.equal(events.length, 35);
  assert.deepEqual(events.filter(e => e.eventType === 'lambda-end' && e.status === 'failed').map(e => e.timestamp),
    ['2026-12-28T13:40:27Z','2026-12-28T13:41:34Z','2026-12-28T13:42:14Z']);
  assert.equal(events.filter(e => e.eventType === 'lambda-start' && e.evidence.reportedStartTaipei).length, 2);
  assert.equal(events.filter(e => e.verificationStatus === 'not-rechecked').length, 3);
  const connection = events.find(e => e.eventType === 'player-connected');
  assert.equal(connection.incidentId, 'E3-1');
  assert.equal(formatTime(connection.timestamp, 'Asia/Taipei'), '2026-12-28 21:53');
  assert.equal(formatTime(connection.timestamp, 'UTC'), '2026-12-28 13:53');
  assert.ok(incidents.every(i => i.githubLog.message === 'github token not set yet'));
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
