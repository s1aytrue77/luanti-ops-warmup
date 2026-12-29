import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { motion, useReducedMotion } from 'framer-motion';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Architecture } from './Architecture';
import { eventLabel, events, formatTime, incidents, metricsFor, ruleAt, type Zone } from './replay';
import './style.css';

const comparisons = incidents.map((incident) => ({
  name: incident.label, ...metricsFor(events.filter((event) => event.incidentId === incident.id)),
}));
const intervals = comparisons.flatMap(({ cloudTrail }) => cloudTrail === null ? [] : [cloudTrail]);
const average = intervals.length ? intervals.reduce((sum, duration) => sum + duration, 0) / intervals.length : null;
const ruleLabels: Record<string, string> = { present: '規則存在', missing: '規則缺失', unknown: '狀態未驗證' };

function App() {
  const [incidentId, setIncident] = useState(incidents[0].id);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [zone, setZone] = useState<Zone>('Asia/Taipei');
  const reducedMotion = useReducedMotion();
  const incident = incidents.find((item) => item.id === incidentId)!;
  const timeline = events.filter((item) => item.incidentId === incidentId);
  const event = timeline[index];
  const last = timeline.length - 1;
  const rule = ruleAt(events, event);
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
        <p>兩次 E3 防火牆規則變更 · ap-southeast-2</p></div>
      <label>事件時區 <select value={zone} onChange={(e) => setZone(e.target.value as Zone)}>
        <option value="Asia/Taipei">台灣時間 UTC+8</option><option value="UTC">UTC</option>
      </select></label>
    </header>
    <div className="workspace">
      <section className="panel">
        <div className="section-head"><h2>AWS 架構</h2><span className={`pill ${rule}`}>{ruleLabels[rule]}</span></div>
        <Architecture rule={rule} event={event} />
        <p className="note">虛線表示架構關係。安全群組徽章依最近的 Config 快照。{incident.player}。</p>
      </section>
      <section className="panel evidence">
        <h2>事件證據</h2>
        <motion.div key={event.eventId} initial={reducedMotion ? false : { opacity: 0.65, y: 4 }}
          animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
          <p className={`pill ${tone}`}>{event.source}</p>
          <h3>{eventLabel(event)}</h3>
          <dl>
            <dt>真實事件時間</dt><dd><time dateTime={event.timestamp}>{formatTime(event.timestamp, zone)}</time></dd>
            <dt>組態項目狀態</dt><dd>{evidence.status ?? '—'}</dd>
            <dt>API 操作結果</dt><dd>{event.source === 'CloudTrail' ? evidence.error ?? '成功' : '—'}</dd>
            {event.source === 'Lambda Logs' && <><dt>Lambda 執行結果</dt><dd>{event.eventType === 'lambda-start' ? '開始執行' : evidence.error ?? 'END 紀錄（不代表成功）'}</dd></>}
            {event.eventType === 'player-connected' && <><dt>連線證據</dt><dd>伺服器 joins game、Flow Logs ACCEPT；分鐘精度</dd></>}
            <dt>修復角色比對</dt><dd>{evidence.matchesRemediationRole === true ? '符合' : '未提供'}</dd>
            <dt>驗證狀態</dt><dd>{event.verificationStatus === 'time-match-only' ? '時間吻合 · Request ID 間的關聯待驗證' : event.verificationStatus === 'not-rechecked' ? '原始紀錄 · R6 尚未逐筆複核' : event.verificationStatus === 'review-confirmed' ? '組員查核回報' : '已確認此筆紀錄'}</dd>
            <dt>GitHub 通報</dt><dd className="unknown">{incident.github} <a href={incident.githubLog.source}>R6 證據</a></dd>
            <dt>通報日誌（台灣時間）</dt><dd>{incident.githubLog.timeTaipei} · {incident.githubLog.message}</dd>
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
    <section className="panel metrics">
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
    </section>
  </main>;
}

createRoot(document.getElementById('root')!).render(<App />);
