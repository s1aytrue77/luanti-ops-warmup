import { Background, Controls, ReactFlow, type Edge, type Node } from '@xyflow/react';
import { useEffect, useState } from 'react';
import '@xyflow/react/dist/style.css';
import type { ReplayEvent } from './replay';

const layout = [
  ['players', 'Players', false, 0, 0],
  ['sg', 'Security Group', true, 200, 0],
  ['ec2', 'EC2 Luanti', false, 400, 0],
  ['backup', 'S3 Backup', false, 600, 0],
  ['cloudtrail', 'CloudTrail', true, 0, 130],
  ['config', 'AWS Config', true, 200, 130],
  ['bridge', 'EventBridge', false, 400, 130],
  ['lambda', 'Remediation Lambda', true, 400, 260],
  ['github', 'GitHub Issues', false, 600, 260],
] as const;
const edges: Edge[] = [
  ['players', 'sg'], ['sg', 'ec2'], ['ec2', 'backup'], ['sg', 'config'],
  ['cloudtrail', 'sg'], ['config', 'bridge'], ['bridge', 'lambda'], ['lambda', 'sg'], ['lambda', 'github'],
].map(([source, target]) => ({
  id: source + target, source, target,
  style: { stroke: '#70809b', strokeDasharray: '5 5' },
}));

const e4Layout = [
  ['players', 'Players', false, 0, 0], ['sg', 'Security Group', false, 200, 0],
  ['ec2', 'EC2 Luanti', false, 400, 0], ['backup', 'S3 Backup', true, 600, 0],
  ['cloudtrail', 'CloudTrail', false, 0, 130], ['config', 'AWS Config', false, 200, 130],
  ['bridge', 'EventBridge', false, 400, 130], ['sns', 'SNS', false, 600, 130],
  ['lambda', 'Remediation Lambda', true, 400, 260], ['github', 'GitHub Issues', true, 600, 260],
] as const;
const e4Edges: Edge[] = [ ['players','sg'], ['sg','ec2'], ['ec2','backup'], ['backup','sns'], ['sns','lambda'], ['lambda','backup'], ['lambda','github'] ].map(([source,target]) => ({
  id: source + target, source, target, style: { stroke: '#70809b', strokeDasharray: '5 5' },
}));

export function Architecture({ rule, event }: { rule: string; event: ReplayEvent }) {
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 720px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 720px)');
    const update = () => setCompact(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const e4 = event.incidentId.startsWith('E4');
  const active = e4 ? event.resourceAlias : event.source === 'AWS Config' ? 'config' : event.source === 'CloudTrail' ? 'cloudtrail' : event.resourceAlias === 'players' ? 'players' : 'lambda';
  const nodes: Node[] = (e4 ? e4Layout : layout).map(([id, label, evidence, x, y], index) => ({
    id, position: compact ? { x: (index % 2) * 185, y: Math.floor(index / 2) * 85 } : { x, y },
    data: { label: <><strong>{label}</strong><small>{e4 && id === 'sns' ? '路由示意 · 無送達時間' : e4 && id === 'backup' ? (rule === 'missing' ? '刪除標記 · 不可用推定' : rule === 'present' ? '備份版本存在' : '未驗證') : evidence ? '本次有證據' : id === 'github' ? '本次未開 Issue' : id === 'players' && event.incidentId === 'E3-1' ? '事故後連線已驗證' : '架構示意'}</small></> },
    className: `infra-node ${evidence ? 'sourced' : ''} ${id === active ? 'active' : ''} ${id === (e4 ? 'backup' : 'sg') ? rule : ''}`,
  }));
  return <div className="flow" aria-label="AWS 架構圖">
    <ReactFlow key={`${compact}-${e4}`} nodes={nodes} edges={e4 ? e4Edges : edges} fitView fitViewOptions={e4 ? { padding: 0.2, maxZoom: compact ? 0.76 : 0.95 } : { padding: 0.14 }}
      minZoom={0.25} nodesDraggable={false} nodesConnectable={false} zoomOnScroll={false}>
      <Background color="#24344e" gap={18} />
      {!(compact && e4) && <Controls showInteractive={false} />}
    </ReactFlow>
  </div>;
}
