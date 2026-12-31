import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { motion, useReducedMotion } from 'framer-motion';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Architecture } from './Architecture';
import { backupAt, e4Metrics, eventLabel, events, formatTime, incidents, metricsFor, ruleAt, type Zone } from './replay';
import './style.css';
import { LiveDashboard } from './LiveDashboard';

const comparisons = incidents.filter(incident => incident.id.startsWith('E3')).map((incident) => ({
  name: incident.label, ...metricsFor(events.filter((event) => event.incidentId === incident.id)),
}));
const intervals = comparisons.flatMap(({ cloudTrail }) => cloudTrail === null ? [] : [cloudTrail]);
const average = intervals.length ? intervals.reduce((sum, duration) => sum + duration, 0) / intervals.length : null;
const ruleLabels: Record<string, string> = { present: '規則存在', missing: '規則缺失', unknown: '狀態未驗證' };

function ReplayDashboard() {
  const [incidentId, setIncident] = useState(incidents[0].id);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [zone, setZone] = useState<Zone>('Asia/Taipei');
  const reducedMotion = useReducedMotion();
  const incident = incidents.find((item) => item.id === incidentId)!;
  const timeline = events.filter((item) => item.incidentId === incidentId);
  const e4 = incidentId.startsWith('E4');
  const event = timeline[index];
  const last = timeline.length - 1;
  const rule = e4 ? backupAt(timeline, event) : ruleAt(events, event);
  const recovery = e4Metrics(timeline);
  const evidence = event.evidence;
  const tone = event.status === 'failed' ? 'failed' :
    event.source === 'AWS Config' ? 'config' : event.eventType === 'revoke' ? 'missing' : 'lambda';

  useEffect(() => {
    if (!playing || index >= last) return;
    const timer = window.setTimeout(() => {
      setIndex(index + 1);
      if (index + 1 === last) setPlaying(false);
    }, 1100 / speed);
    return () => window.clearTimeout(timer);
  }, [index, last, playing, speed]);

  function seek(next: number) {
    setPlaying(false);
    setIndex(next);
  }

  return <main>
    <header className="page-head">
      <div><p className="eyebrow">LUANTI / AWS AUDIT REPLAY</p><h1>Infrastructure Replay</h1>
        <p>E3 防火牆規則變更 · E4 備份自動還原 · ap-southeast-2</p></div>
      <label>事件時區 <select value={zone} onChange={(e) => setZone(e.target.value as Zone)}>
        <option value="Asia/Taipei">台灣時間 UTC+8</option><option value="UTC">UTC</option>
      </select></label>
    </header>
    <div className="workspace">
      <section className="panel">
        <div className="section-head"><h2>AWS 架構</h2><span className={`pill ${rule}`}>{e4 ? rule === 'missing' ? '備份不可用（推定）' : rule === 'present' ? '備份版本存在' : '狀態未驗證' : ruleLabels[rule]}</span></div>
        <Architecture rule={rule} event={event} />
        <p className="note">虛線表示架構關係。{e4 ? 'SNS 路由示意，無獨立送達時間；刪除標記推定備份不可用，未直接觀測 HEAD 失敗。' : '安全群組徽章依最近的 Config 快照。'}{incident.player}。</p>
      </section>
      <section className="panel evidence">
        <h2>事件證據</h2>
        <motion.div key={event.eventId} initial={reducedMotion ? false : { opacity: 0.65, y: 4 }}
          animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
          <p className={`pill ${tone}`}>{event.source}</p>
          <h3>{eventLabel(event)}</h3>
          <dl>
            <dt>真實事件時間</dt><dd><time dateTime={event.timestamp}>{formatTime(event.timestamp, zone)}</time></dd>
            {e4 ? <>
              <dt>事件結果</dt><dd>{event.status}</dd>
              <dt>證據來源</dt><dd>{evidence.sourceLink && <a href={evidence.sourceLink}>原始紀錄／組員驗證</a>}</dd>
              {evidence.bytes !== undefined && <><dt>備份大小</dt><dd>{evidence.bytes.toLocaleString('en-US')} bytes</dd></>}
              {event.eventType === 'restore-verified' && <><dt>完整性</dt><dd>原版本、大小、位元組、SHA-256 一致；DeleteMarker 已不存在；封存檔驗證成功</dd></>}
              {evidence.note && <><dt>證據限制</dt><dd>{evidence.note}</dd></>}
              <dt>驗證狀態</dt><dd>{event.verificationStatus === 'marker-confirmed-availability-inferred' ? '刪除標記已確認；不可用推定' : event.verificationStatus === 'r4-observation' ? 'R4 事後唯讀觀察' : '此筆紀錄已確認'}</dd>
              <dt>GitHub 通報</dt><dd>{timeline.slice(0, index + 1).some(item => item.eventType === 'issue-created') ? <a href={incident.githubLog.source}>已確認自動建立 #48</a> : '回放至此尚未出現通報證據'}</dd>
              <dt>操作者／Request ID</dt><dd>未逐筆驗證</dd>
            </> : <>
            <dt>組態項目狀態</dt><dd>{evidence.status ?? '—'}</dd>
            <dt>API 操作結果</dt><dd>{event.source === 'CloudTrail' ? evidence.error ?? '成功' : '—'}</dd>
            {event.source === 'Lambda Logs' && <><dt>Lambda 執行結果</dt><dd>{event.eventType === 'lambda-start' ? '開始執行' : evidence.error ?? 'END 紀錄（不代表成功）'}</dd></>}
            {event.eventType === 'player-connected' && <><dt>連線證據</dt><dd>伺服器 joins game、Flow Logs ACCEPT；分鐘精度</dd></>}
            <dt>修復角色比對</dt><dd>{evidence.matchesRemediationRole === true ? '符合' : '未提供'}</dd>
            <dt>驗證狀態</dt><dd>{event.verificationStatus === 'time-match-only' ? '時間吻合 · Request ID 間的關聯待驗證' : event.verificationStatus === 'not-rechecked' ? '原始紀錄 · R6 尚未逐筆複核' : event.verificationStatus === 'review-confirmed' ? '組員查核回報' : '已確認此筆紀錄'}</dd>
            <dt>GitHub 通報</dt><dd className="unknown">{incident.github} <a href={incident.githubLog.source}>R6 證據</a></dd>
            <dt>通報日誌（台灣時間）</dt><dd>{incident.githubLog.timeTaipei} · {incident.githubLog.message}</dd>
            </>}
          </dl>
          {event.source === 'AWS Config' && <p className="note">Config Item 狀態與規則合規評估分開記錄。</p>}
          {evidence.reviewSource && <p className="note"><a href={evidence.reviewSource}>組員審查來源</a></p>}
          <details><summary>去識別化 JSON</summary><pre>{JSON.stringify(evidence, null, 2)}</pre></details>
        </motion.div>
      </section>
    </div>
    <section className="panel transport">
      <div className="section-head"><h2>歷史回放</h2>
        <label>事故 <select aria-label="事故" value={incidentId} onChange={(e) => { setIncident(e.target.value); seek(0); }}>
          {incidents.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
      </div>
      <div className="controls">
        <button className="primary" onClick={() => { if (!playing && index === last) setIndex(0); setPlaying(!playing); }}>
          {playing ? '暫停' : '播放'}
        </button>
        <button onClick={() => seek(0)}>重設</button>
        <button disabled={index === 0} onClick={() => seek(index - 1)}>上一步</button>
        <button disabled={index === last} onClick={() => seek(index + 1)}>下一步</button>
        <label>速度 <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
          {[0.5, 1, 2, 4].map((value) => <option key={value} value={value}>{value}×</option>)}
        </select></label>
      </div>
      <label className="scrubber">回放進度 {index + 1} / {timeline.length}
        <input type="range" min={0} max={last} value={index} onChange={(e) => seek(Number(e.target.value))} />
      </label>
      <p className="note">等間隔播放，每步約 {(1.1 / speed).toFixed(3)} 秒。事件卡顯示原始時間換算，實際時間間隔以證據為準。</p>
      <div className="event-strip">
        {timeline.map((item, step) => <button key={item.eventId} aria-current={step === index ? 'step' : undefined}
          onClick={() => seek(step)}><small>{formatTime(item.timestamp, zone).split(' ')[1]}</small>{eventLabel(item)}</button>)}
      </div>
    </section>
    {e4 ? <section className="panel metrics">
      <h2>E4 備份可用性復原間隔</h2>
      <p className="note">由 DeleteMarker 事件、偵測及復原完成原始時間計算；不是玩家中斷或遊戲服務 RTO。</p>
      <div className="recovery-stats">{[['事件至偵測', recovery.detection], ['偵測至復原', recovery.remediation], ['事件至復原', recovery.total]].map(([label, value]) => <div key={String(label)}><small>{label}</small><strong>{typeof value === 'number' ? value.toFixed(3) : '—'} 秒</strong></div>)}</div>
      <p className="note">後續驗證：原始版本、大小、位元組及 SHA-256 一致，DeleteMarker 已不存在。<a href={incident.githubLog.source}>事故 #48</a></p>
    </section> : <section className="panel metrics">
      <div className="section-head"><h2>移除至恢復的紀錄間隔</h2><span>CloudTrail 平均 <strong>{average ?? '—'} 秒</strong></span></div>
      <p className="note">CloudTrail 比較成功 API 操作，AWS Config 比較缺失與恢復的組態快照。玩家實際中斷時間仍待驗證。</p>
      <div className="chart"><ResponsiveContainer width="100%" height="100%">
        <BarChart data={comparisons} margin={{ top: 12, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#293850" vertical={false} /><XAxis dataKey="name" stroke="#aebdd3" />
          <YAxis unit=" 秒" stroke="#aebdd3" width={66} /><Tooltip contentStyle={{ background: '#101c30', borderColor: '#364762', color: '#fff' }} itemStyle={{ color: '#fff' }} />
          <Legend /><Bar name="CloudTrail" dataKey="cloudTrail" fill="#53adff" isAnimationActive={false} />
          <Bar name="AWS Config" dataKey="config" fill="#b596ff" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer></div>
      <table><thead><tr><th>事故</th><th>CloudTrail</th><th>AWS Config</th></tr></thead>
        <tbody>{comparisons.map((row) => <tr key={row.name}><th>{row.name}</th><td>{row.cloudTrail ?? '—'} 秒</td><td>{row.config ?? '—'} 秒</td></tr>)}</tbody>
      </table>
    </section>}
  </main>;
}

function App() {
  const [mode,setMode] = useState<'replay'|'live'>('replay');
  return <><nav className="mode-switch" aria-label="Dashboard mode"><button aria-pressed={mode==='replay'} onClick={()=>setMode('replay')}>歷史 Replay</button><button aria-pressed={mode==='live'} onClick={()=>setMode('live')}>當日 Live</button></nav>{mode==='live'?<LiveDashboard/>:<ReplayDashboard/>}</>;
}
createRoot(document.getElementById('root')!).render(<App />);
