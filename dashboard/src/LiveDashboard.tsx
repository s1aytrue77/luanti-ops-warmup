import { useEffect, useState } from 'react';

type Status = {state:string; source:string; observedAt:string; sourceTime?:string; bytes?:number};
type Entry = {id:string; type:string; source:string; state:string; timestamp:string; kind:string; issue?:number; observedAt?:string};
type Snapshot = {schema:number; day:string; updatedAt:string; state:Record<string,Status>; health:Record<string,string>; events:Entry[]};
const types = ['E1','E2','E3','E4'];
const names: Record<string,string> = { E1:'EC2 主機', E2:'記憶體告警', E3:'遊戲防火牆', E4:'S3 世界備份' };
const labels: Record<string,string> = { running:'執行中', stopped:'已停止', pending:'啟動中', stopping:'停止中', terminated:'已終止', 'shutting-down':'終止中', OK:'告警正常', ALARM:'告警觸發', INSUFFICIENT_DATA:'資料不足', PRESENT:'遊戲規則存在', MISSING:'遊戲規則缺失', AVAILABLE:'非空備份版本存在', EMPTY:'備份為空', DELETE_MARKER:'目前為刪除標記', UNKNOWN:'未確認', restored:'Lambda 記錄復原成功', verification_mismatch:'復原驗證不符', unconfirmed:'復原未確認', invalid_marker:'標記無效', stale_or_unresolved:'略過過期或未解事件', REPORTED:'已建立通報' };
Object.assign(labels, {
  SSM_PENDING: 'SSM 待執行', SSM_INPROGRESS: 'SSM 執行中', SSM_DELAYED: 'SSM 延遲',
  SSM_SUCCESS: 'SSM 命令回報成功（服務未驗證）', SSM_CANCELLED: 'SSM 已取消',
  SSM_TIMEDOUT: 'SSM 逾時', SSM_FAILED: 'SSM 失敗', SSM_CANCELLING: 'SSM 取消中', SSM_UNKNOWN: 'SSM 狀態未確認',
});
const label = (state:string) => labels[state] ?? '未確認';
const tone = (state:string) => ['running','OK','PRESENT','AVAILABLE','restored'].includes(state) ? 'good' : ['stopped','ALARM','MISSING','DELETE_MARKER','EMPTY','terminated','verification_mismatch'].includes(state) ? 'bad' : 'neutral';
const time = (date:string) => new Date(date).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false});
const kind = (k:string) => k === 'command' ? '命令請求時間' : k === 'observed' ? '輪詢觀測' : k === 'notification' ? '通報時間' : '來源紀錄';
export function LiveDashboard() {
  const [snapshot,setSnapshot] = useState<Snapshot|null>(null);
  const [failed,setFailed] = useState(false);
  const [now,setNow] = useState(Date.now());
  const [selected,setSelected] = useState<string|null>(null);
  const [playing,setPlaying] = useState(false);
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const response = await fetch('/api/live',{cache:'no-store'});
        if (!response.ok) throw new Error();
        const data = await response.json() as Snapshot;
        if (data.schema !== 1 || !data.state || !Array.isArray(data.events) || !Number.isFinite(Date.parse(data.updatedAt))) throw new Error();
        if (active) {setSnapshot(data);setFailed(false);}
      } catch {if (active) setFailed(true);}
      if (active) setNow(Date.now());
    }
    void refresh();
    const timer = window.setInterval(() => {void refresh();},3000);
    return () => {active=false;window.clearInterval(timer);};
  },[]);
  const events = snapshot?.events ?? [];
  const index = events.findIndex(e => e.id === selected);
  const active = index >= 0 ? events[index] : null;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (index+1 < events.length) setSelected(events[index+1].id);
      else setPlaying(false);
    },1100);
    return () => window.clearTimeout(timer);
  },[playing,index,events]);
  const stale = !snapshot || failed || now-Date.parse(snapshot.updatedAt)>90000;
  return <main className="live-page">
    <header className="page-head"><div><p className="eyebrow">LUANTI / ACCEPTANCE MONITOR</p><h1>Infrastructure Live</h1><p>當日 AWS 觀測與事故證據 · 台灣時間</p></div><div className={'live-status '+(stale?'neutral':'good')}><span className="live-dot"/>{stale?'收集器未連線／資料過期':'收集器已連線'}<small>{snapshot ? '最後同步 '+time(snapshot.updatedAt):'尚無資料'}</small></div></header>
    <section className="panel"><div className="section-head"><h2>目前資源狀態</h2><span className="note">唯讀 · {snapshot?.day ?? '等待資料'}</span></div>
      <div className="live-grid">{types.map(type=>{const s=snapshot?.state[type]; const current=stale?'UNKNOWN':s?.state??'UNKNOWN';return <article key={type} className={'live-resource '+tone(current)+(active?.type===type?' live-focus':'')}><small>{type} · {s?.source??'等待來源'}</small><h2>{names[type]}</h2><strong>{label(current)}</strong>{s&&<small>{stale?'上次狀態：'+label(s.state):'觀測：'+time(s.observedAt)}</small>}{s?.sourceTime&&<small>來源時間：{time(s.sourceTime)}</small>}{typeof s?.bytes==='number'&&<small>{s.bytes.toLocaleString()} bytes</small>}</article>;})}</div>
      <p className="note">EC2 running 不代表玩家可連線；告警 OK 不代表應用程式正常；非空 S3 版本不等於遊戲世界完整性。E3 僅檢查 UDP 30000 公開規則。</p>
    </section>
    <div className="live-flow panel"><div><small>AWS Config / CloudWatch / S3</small><strong>觀測與事件</strong></div><span aria-hidden="true">→</span><div className={active?.source==='Remediation Lambda'?'live-focus':''}><small>Remediation Lambda</small><strong>修復證據</strong></div><span aria-hidden="true">→</span><div className={active?.source==='GitHub Issues'?'live-focus':''}><small>GitHub Issues</small><strong>通報證據</strong></div><p className="note">架構示意；亮框代表所選真實紀錄，非因果關聯或即時修復保證。</p></div>
    <section className="panel transport"><div className="section-head"><h2>今日事件回放</h2><span>{events.length} 筆來源紀錄</span></div><div className="controls"><button className="primary" disabled={!events.length} onClick={()=>{if(playing){setPlaying(false);return;}if(index<0||index===events.length-1)setSelected(events[0].id);setPlaying(true);}}>{playing?'暫停':'播放'}</button><button disabled={index<=0} onClick={()=>{setPlaying(false);setSelected(events[index-1].id);}}>上一步</button><button disabled={index>=events.length-1} onClick={()=>{setPlaying(false);setSelected(events[index+1].id);}}>下一步</button><button onClick={()=>{setPlaying(false);setSelected(null);}}>回到目前</button></div>
      {events.length>0&&<label className="scrubber">回放位置 {index+1} / {events.length}<input type="range" min={0} max={events.length-1} value={Math.max(0,index)} onChange={e=>{setPlaying(false);setSelected(events[Number(e.target.value)].id);}}/></label>}
      <div className="live-evidence">{active?<><h3>{active.type} · {label(active.state)}</h3><p>{time(active.timestamp)} · {active.source} · {kind(active.kind)}</p>{active.kind === 'command' && <><p>狀態觀測：{active.observedAt ? time(active.observedAt) : '未確認'}</p><p className="note">與 E2 修復命令格式相符；無法確認由 Lambda 發出。SSM Success 不代表容器重啟成功（命令包含 || true）。</p></>}{active.issue&&<a href={'https://github.com/s1aytrue77/luanti-ops-warmup/issues/'+active.issue} target="_blank" rel="noreferrer">Issue #{active.issue}</a>}<p className="note">紀錄時間可能晚於實際事故。GitHub 通報不代表修復已驗證。</p></>:<p className="note">{events.length?'選擇事件以檢查證據。':'沒有當日事件紀錄，或來源尚未取得。'}</p>}</div>
      <div className="live-events">{[...events].reverse().map(e=><button key={e.id} aria-pressed={selected===e.id} onClick={()=>{setPlaying(false);setSelected(e.id);}}><small>{time(e.timestamp)}</small><strong>{e.type} · {label(e.state)}</strong><small>{e.source} / {kind(e.kind)}</small></button>)}</div>
    </section>
    <section className="panel transport"><h2>來源連線</h2><div className="live-grid">{Object.entries(snapshot?.health??{}).map(([source,status])=><div key={source} className={'source-health '+(!stale&&status==='OK'?'good':'neutral')}><small>{source}</small><strong>{stale?'未確認':status==='OK'?'查詢成功':'查詢失敗'}</strong></div>)}</div><p className="note">只讀當日有限筆數，可能有服務延遲或遺漏。未找到 GitHub Issue 不代表未通報。</p></section>
  </main>;
}
