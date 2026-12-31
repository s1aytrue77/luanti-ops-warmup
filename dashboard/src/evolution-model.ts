import history from '../data/raw/config.json';

export type Resource = 'Security Group' | 'EC2 Instance';
export type ConfigValue = { state: string; ingressRules?: number; itemStatus?: string };
export type ConfigEvent = { id: string; timestamp: string; resource: Resource; value: ConfigValue; source: string; reviewStatus?: string };
export type LiveSnapshot = { schema: number; day: string; updatedAt: string; health: Record<string, string>; events: unknown[] };

const sort = (rows: ConfigEvent[]) => [...rows].sort((a,b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
export const historicalEvents: ConfigEvent[] = sort(history.map((item, i) => ({
  id: `history-${i}`, timestamp: item.time, resource: 'Security Group', source: 'AWS Config / configuration history',
  value: { state: item.gamePortRulePresent ? 'PRESENT' : 'MISSING', ingressRules: item.ingressRules, itemStatus: item.status },
  reviewStatus: item.reviewStatus,
})));

export function liveEvents(snapshot: LiveSnapshot): ConfigEvent[] {
  const records: ConfigEvent[] = [];
  const seen = new Set<string>();
  for (const input of snapshot.events) {
    if (!input || typeof input !== 'object') continue;
    const e = input as Record<string, unknown>;
    if (e.source !== 'AWS Config' || e.kind !== 'record' || typeof e.timestamp !== 'string' || !Number.isFinite(Date.parse(e.timestamp)) || typeof e.state !== 'string') continue;
    const resource = e.type === 'E1' ? 'EC2 Instance' : e.type === 'E3' ? 'Security Group' : null;
    if (!resource || !(resource === 'EC2 Instance' ? ['running','stopped','stopping','pending','terminated','shutting-down'] : ['PRESENT','MISSING']).includes(e.state)) continue;
    const id = [resource, e.timestamp, e.state].join('|');
    if (seen.has(id)) continue;
    seen.add(id);
    records.push({ id, timestamp: e.timestamp, resource, value: { state: e.state }, source: 'AWS Config / local collector' });
  }
  return sort(records);
}

export function latestResource(rows: ConfigEvent[], index: number, resource: Resource): ConfigEvent | undefined {
  for (let i = Math.min(index, rows.length - 1); i >= 0; i--) if (rows[i].resource === resource) return rows[i];
}

export function getDiff(rows: ConfigEvent[], index: number) {
  const current = rows[index];
  if (!current) return null;
  const previous = latestResource(rows, index - 1, current.resource);
  return { current, previous };
}

export const stateLabel: Record<string,string> = {
  PRESENT: '遊戲規則存在', MISSING: '遊戲規則缺失', running: '執行中', stopped: '已停止',
  stopping: '停止中', pending: '啟動中', terminated: '已終止', 'shutting-down': '終止中', UNKNOWN: '無觀測資料',
};
export const tone = (state = 'UNKNOWN') => ['PRESENT','running'].includes(state) ? 'good' : ['MISSING','stopped','terminated'].includes(state) ? 'bad' : 'neutral';
