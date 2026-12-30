import eventData from '../data/timeline/events.json' with { type: 'json' };
import incidentData from '../data/raw/incidents.json' with { type: 'json' };

export type ReplayEvent = typeof eventData[number];
export const incidents = incidentData;
export const events = eventData;
export type Zone = 'UTC' | 'Asia/Taipei';

export function formatTime(timestamp: string, timeZone: Zone) {
  const formatted = new Intl.DateTimeFormat('sv-SE', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', ...(/T\d{2}:\d{2}(?:Z|[+-])/.test(timestamp) ? {} : { second: '2-digit' as const }), hourCycle: 'h23',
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

export function backupAt(timeline: ReplayEvent[], event: ReplayEvent) {
  return timeline.filter(item => ['backup-ready', 'delete-marker', 'restored', 'restore-verified', 'backup-followup'].includes(item.eventType) &&
    Date.parse(item.timestamp) <= Date.parse(event.timestamp)).at(-1)?.status ?? 'unknown';
}

export function e4Metrics(timeline: ReplayEvent[]) {
  const time = (type: string) => timeline.find(event => event.eventType === type)?.timestamp;
  const elapsed = (start: string, end: string) => {
    const a = time(start), b = time(end);
    return a && b ? (Date.parse(b) - Date.parse(a)) / 1000 : null;
  };
  return { detection: elapsed('delete-marker', 'detected'), remediation: elapsed('detected', 'restored'), total: elapsed('delete-marker', 'restored') };
}

export function eventLabel(event: ReplayEvent) {
  switch (event.eventType) {
    case 'configuration': return event.status === 'present' ? '組態記錄 · 規則存在' : '組態記錄 · 規則缺失';
    case 'revoke': return event.status === 'failed' ? '移除規則失敗' : '移除規則 API 成功';
    case 'authorize': return '新增規則 API 成功';
    case 'lambda-start': return 'Lambda START';
    case 'lambda-end': return event.status === 'failed' ? 'Lambda END · 執行失敗' : 'Lambda END';
    case 'player-connected': return '玩家連線成功（R3 驗證）';
    case 'backup-ready': return '原備份版本存在';
    case 'delete-request': return '受控刪除請求';
    case 'delete-marker': return 'DeleteMarker 建立';
    case 'detected': return 'Lambda 偵測';
    case 'restored': return 'S3 自動還原完成';
    case 'issue-created': return 'GitHub #48 已建立';
    case 'notification-log': return 'Lambda 通報日誌';
    case 'restore-verified': return '原備份完整性驗證';
    case 'backup-followup': return '後續備份存在';
    default: return event.eventType;
  }
}
