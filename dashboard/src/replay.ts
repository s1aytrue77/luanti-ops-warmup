import eventData from '../data/timeline/events.json' with { type: 'json' };
import incidentData from '../data/raw/incidents.json' with { type: 'json' };

export type ReplayEvent = typeof eventData[number];
export const incidents = incidentData;
export const events = eventData;
export type Zone = 'UTC' | 'Asia/Taipei';

export function formatTime(timestamp: string, timeZone: Zone) {
  const formatted = new Intl.DateTimeFormat('sv-SE', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).format(Date.parse(timestamp));
  return formatted + (timestamp.match(/\.\d+/)?.[0] ?? '');
}

export function ruleAt(timeline: ReplayEvent[], event: ReplayEvent) {
  return timeline.filter((item) => item.eventType === 'configuration' &&
    Date.parse(item.timestamp) <= Date.parse(event.timestamp)).at(-1)?.status ?? 'unknown';
}

export function metricsFor(timeline: ReplayEvent[]) {
  const revoke = timeline.find((event) => event.eventType === 'revoke' && event.status === 'succeeded');
  const missing = timeline.find((event) => event.eventType === 'configuration' && event.status === 'missing');
  const after = (start: ReplayEvent | undefined, test: (event: ReplayEvent) => boolean) =>
    start ? timeline.find((event) => Date.parse(event.timestamp) > Date.parse(start.timestamp) && test(event)) : undefined;
  const elapsed = (start?: ReplayEvent, end?: ReplayEvent) =>
    start && end ? (Date.parse(end.timestamp) - Date.parse(start.timestamp)) / 1000 : null;
  return {
    cloudTrail: elapsed(revoke, after(revoke, (event) => event.eventType === 'authorize' && event.status === 'succeeded')),
    config: elapsed(missing, after(missing, (event) => event.eventType === 'configuration' && event.status === 'present')),
  };
}

export function eventLabel(event: ReplayEvent) {
  switch (event.eventType) {
    case 'configuration': return event.status === 'present' ? '組態記錄 · 規則存在' : '組態記錄 · 規則缺失';
    case 'revoke': return event.status === 'failed' ? '移除規則失敗' : '移除規則 API 成功';
    case 'authorize': return '新增規則 API 成功';
    case 'lambda-start': return 'Lambda START';
    case 'lambda-end': return 'Lambda END';
    default: return event.eventType;
  }
}
