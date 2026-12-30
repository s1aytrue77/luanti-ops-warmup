import { readFile, writeFile } from 'node:fs/promises';

const read = async (name) => JSON.parse(await readFile(new URL(`../data/raw/${name}.json`, import.meta.url)));
const [config, trail, lambda, incidents, player, e4] = await Promise.all(['config', 'cloudtrail', 'lambda', 'incidents', 'player', 'e4'].map(read));
const utc = (value) => value.replace(' ', 'T') + 'Z';
const events = [];

function add(source, timestamp, eventType, resourceAlias, status, evidence, verificationStatus = 'confirmed') {
  const incident = incidents.find((item) => item.day === timestamp.slice(0, 10));
  if (!incident || !Number.isFinite(Date.parse(timestamp))) throw new Error(`Unmapped event time: ${timestamp}`);
  events.push({
    eventId: `${source}:${eventType}:${timestamp}`,
    incidentId: incident.id, timestamp, source, eventType, resourceAlias, status, evidence, verificationStatus,
  });
}

for (const item of config) {
  add('AWS Config', item.time, 'configuration', 'sg', item.gamePortRulePresent ? 'present' : 'missing', item, item.reviewStatus ?? 'confirmed');
}
for (const item of trail) {
  const revoke = item.action === 'RevokeSecurityGroupIngress';
  add('CloudTrail', item.time, revoke ? 'revoke' : 'authorize', 'sg', item.error ? 'failed' : 'succeeded', item);
}
for (const item of lambda) {
  const start = utc(item.start);
  const end = utc(item.end);
  const matched = trail.some((entry) => entry.matchesRemediationRole && entry.error === null &&
    Date.parse(entry.time) >= Date.parse(start) && Date.parse(entry.time) <= Date.parse(end));
  const status = matched ? 'time-match' : 'observed';
  const verification = matched ? 'time-match-only' : item.reviewStatus ?? 'confirmed';
  add('Lambda Logs', start, 'lambda-start', 'lambda', status, item, verification);
  add('Lambda Logs', end, 'lambda-end', 'lambda', item.error ? 'failed' : status, item, verification);
}
for (const item of player) {
  add('Team verification', item.time, 'player-connected', 'players', item.result, item, 'review-confirmed');
}
for (const item of e4) {
  if (!incidents.some(incident => incident.id === item.incidentId) || !Number.isFinite(Date.parse(item.time))) throw new Error(`Invalid E4 event: ${item.time}`);
  if (item.epochMilliseconds !== undefined && Date.parse(item.time) !== item.epochMilliseconds) throw new Error(`Log timestamp mismatch: ${item.time}`);
  events.push({ eventId: `${item.source}:${item.eventType}:${item.time}`, incidentId: item.incidentId,
    timestamp: item.time, source: item.source, eventType: item.eventType, resourceAlias: item.resourceAlias,
    status: item.result, evidence: item, verificationStatus: item.eventType === 'delete-marker' ? 'marker-confirmed-availability-inferred' : item.eventType === 'backup-followup' ? 'r4-observation' : 'confirmed' });
}

events.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
if (new Set(events.map((event) => event.eventId)).size !== events.length) throw new Error('Duplicate event IDs');
await writeFile(new URL('../data/timeline/events.json', import.meta.url), JSON.stringify(events, null, 2) + '\n');
