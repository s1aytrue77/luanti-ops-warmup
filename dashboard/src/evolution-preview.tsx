import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { motion, AnimatePresence } from 'framer-motion';
import { historicalEvents, liveEvents, latestResource, getDiff, stateLabel, tone, type ConfigEvent, type LiveSnapshot, type Resource } from './evolution-model';
import './evolution-preview.css';

const offline = window.location.protocol==='file:';
const localTime = (s: string) => new Date(s).toLocaleString('sv-SE', {timeZone:'Asia/Taipei',hour12:false,fractionalSecondDigits:3,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const taiwanDay = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'});
const display = (e?: ConfigEvent) => stateLabel[e?.value.state ?? 'UNKNOWN'];

function ResourceNode({resource, event, selected}: {resource: Resource; event?: ConfigEvent; selected: boolean}) {
  return <motion.div layout className={`ev-node ${tone(event?.value.state)} ${selected?'ev-selected':''}`}>
    <div className="ev-node-top"><span className="ev-resource-icon" aria-hidden="true">{resource === 'Security Group' ? '▤' : '▣'}</span><div><strong>{resource}</strong><small>{resource === 'Security Group' ? '遊戲防火牆' : 'Luanti 遊戲主機'}</small></div></div>
    <AnimatePresence mode="wait"><motion.div key={event?.id ?? 'unknown'} initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-4}} className="ev-node-state"><span className="ev-dot"/>{display(event)}</motion.div></AnimatePresence>
    <div className="ev-node-bottom"><span>{resource === 'Security Group' ? 'UDP 30000' : 'Instance state'}</span><span>{event ? 'Config 紀錄' : '未取得'}</span></div>
    {event && <small className="ev-node-time">{localTime(event.timestamp)}</small>}
  </motion.div>;
}

function DiffCard({title,event,after}: {title:string;event?:ConfigEvent;after?:boolean}) {
  return <div className={`ev-diff-card ${after?'ev-after':''}`}><span className="ev-muted">{title}</span><strong className={`ev-state ${tone(event?.value.state)}`}>{display(event)}</strong>
    <dl><dt>State</dt><dd>{event?.value.state ?? 'UNKNOWN'}</dd>
    {event?.resource === 'Security Group' && <><dt>Inbound 規則數</dt><dd>{event.value.ingressRules ?? '未取得'}</dd></>}
    {event?.value.itemStatus && <><dt>Config Item status</dt><dd>{event.value.itemStatus}</dd></>}
    <dt>擷取時間 (UTC+8)</dt><dd>{event ? localTime(event.timestamp) : '無對應前版'}</dd></dl>
  </div>;
}

function EvolutionPreview() {
  const [mode,setMode] = useState<'history'|'live'>('history');
  const [snapshot,setSnapshot] = useState<LiveSnapshot|null>(null);
  const [failed,setFailed] = useState(false);
  const [selected,setSelected] = useState<string|null>(historicalEvents[0]?.id ?? null);
  const [playing,setPlaying] = useState(false);
  const [speed,setSpeed] = useState(1);
  const [follow,setFollow] = useState(false);
  const [now,setNow] = useState(Date.now());
  useEffect(()=>{
    if(mode!=='live'||offline)return;
    let active=true;
    async function refresh() {
      try {
        const response=await fetch('/api/live',{cache:'no-store'});
        if (!response.ok) throw new Error();
        const data=await response.json() as LiveSnapshot;
        if(data.schema!==1 || !Array.isArray(data.events) || !data.health || !Number.isFinite(Date.parse(data.updatedAt))) throw new Error();
        if(active){setSnapshot(data);setFailed(false);}
      } catch {if(active)setFailed(true);}
      if(active)setNow(Date.now());
    }
    void refresh(); const timer=window.setInterval(()=>void refresh(),3000);
    return()=>{active=false;window.clearInterval(timer);};
  },[mode]);
  const rows=mode==='history'?historicalEvents:snapshot?liveEvents(snapshot):[];
  const selectedIndex=rows.findIndex(e=>e.id===selected);
  const index=mode==='live'&&follow?rows.length-1:selectedIndex>=0?selectedIndex:rows.length?0:-1;
  const current=rows[index];
  const diff=getDiff(rows,index);
  const sg=latestResource(rows,index,'Security Group');
  const ec2=latestResource(rows,index,'EC2 Instance');
  const stale=!snapshot||failed||snapshot.day!==taiwanDay()||now-Date.parse(snapshot.updatedAt)>90000;
  const nextId=rows[index+1]?.id;
  useEffect(()=>{
    if(!playing)return;
    const timer=window.setTimeout(()=>{if(nextId)setSelected(nextId);else setPlaying(false);},1800/speed);
    return()=>window.clearTimeout(timer);
  },[playing,nextId,speed,index]);
  function choose(i:number){setPlaying(false);setFollow(false);setSelected(rows[i]?.id??null);}
  function changeMode(next:'history'|'live') {setMode(next);setSelected(next==='history'?historicalEvents[0]?.id??null:null);setFollow(next==='live');setPlaying(false);}
  function togglePlay(){if(playing){setPlaying(false);return;}setFollow(false);if(index===rows.length-1)setSelected(rows[0]?.id??null);else setSelected(current?.id??null);setPlaying(true);}
  const changed=diff?.previous ? diff.current.value.state !== diff.previous.value.state || diff.current.value.ingressRules !== diff.previous.value.ingressRules : false;
  return <main className="ev-page">
    <header className="ev-header"><div><a className="ev-back" href="./improvement-preview.html">← 改善歷程</a><div className="ev-heading"><h1>Configuration Evolution</h1><span className="ev-preview">PREVIEW</span></div><p>AWS Config 資源組態演變 · 台灣時間 UTC+8</p></div><div className="ev-tabs" role="group" aria-label="資料來源"><button aria-pressed={mode==='history'} onClick={()=>changeMode('history')}>歷史 Config</button><button disabled={offline} aria-pressed={mode==='live'} onClick={()=>changeMode('live')}>當日 Config</button></div></header>
    <div className="ev-source"><div><span className={`ev-source-dot ${mode==='live'&&!stale?'good':''}`}/><strong>{mode==='history'?'歷史資料 · 2026/12/28–29':stale?'資料未更新／過期':'本機來源查詢中'}</strong><small>{mode==='history'?'5 筆已去識別化 Security Group 快照':snapshot?`快照 ${snapshot.day} · ${localTime(snapshot.updatedAt)}`:'尚未取得 live collector 快照'}</small></div><span>{rows.length} 個 Configuration 紀錄</span></div>
    <div className="ev-workspace">
      <section className="ev-panel ev-topology"><div className="ev-panel-head"><div><h2>資源拓撲</h2><p>{current?localTime(current.timestamp):'等待 Config 紀錄'}</p></div><span className="ev-tag">組態回放</span></div>
        <div className="ev-cloud"><div className="ev-cloud-label"><span>▧ AWS Cloud</span><small>ap-southeast-2</small></div><div className="ev-vpc"><div className="ev-vpc-label">Luanti VPC <span>架構示意</span></div><div className="ev-resources"><ResourceNode resource="Security Group" event={sg} selected={current?.resource==='Security Group'}/><div className="ev-link"><div className="ev-link-line"/><small>示意關聯</small></div><ResourceNode resource="EC2 Instance" event={ec2} selected={current?.resource==='EC2 Instance'}/></div></div><div className="ev-collector"><div className="ev-collector-line"/><div><span className="ev-config-icon">◈</span><div><strong>AWS Config</strong><small>Configuration Recorder</small></div><span className="ev-tag">{current?'已擷取快照':'等待資料'}</span></div></div></div>
        <div className="ev-legend"><span><i className="ev-dot good"/>正常組態</span><span><i className="ev-dot bad"/>規則缺失／主機停止</span><span><i className="ev-dot neutral"/>未取得／其他狀態</span></div><p className="ev-note">拓撲連線是專案架構示意；目前沒有 Config relationship 原始證據。規則存在不代表玩家可連線，主機停止也可能為預定停機。</p>
      </section>
      <section className="ev-panel ev-evidence"><div className="ev-panel-head"><div><h2>組態差異</h2><p>{current?.resource??'尚無紀錄'}</p></div><span className="ev-tag">{!diff?.previous?'缺少前版':changed?'欄位變更':'欄位未變'}</span></div><div className="ev-diffs"><DiffCard title="變更前 · Previous" event={diff?.previous}/><DiffCard title="目前快照 · Current" event={diff?.current} after/></div>
        {current&&<details className="ev-raw"><summary>檢視去識別化 Config 證據</summary><pre>{JSON.stringify({timestamp:current.timestamp,source:current.source,resource:current.resource,...current.value,...(current.reviewStatus?{reviewStatus:current.reviewStatus}:{})},null,2)}</pre></details>}
        <p className="ev-note">只對照同一資源的上一筆紀錄，未取得的欄位不補值。Config Item status OK 不等於規則 COMPLIANT；此原型尚未擷取合規歷史。</p>
      </section>
    </div>
    <section className="ev-panel ev-timeline"><div className="ev-panel-head"><div><h2>Configuration Timeline</h2><p>依原始擷取時間排序 · {index>=0?`${index+1} / ${rows.length}`:'0 / 0'}</p></div><div className="ev-controls">{mode==='live'&&<button aria-pressed={follow} onClick={()=>{setPlaying(false);setFollow(!follow);setSelected(current?.id??null);}}>跟隨最新</button>}<button onClick={()=>choose(0)} disabled={!rows.length}>重設</button><button onClick={()=>choose(index-1)} disabled={index<=0}>上一步</button><button className="ev-primary" onClick={togglePlay} disabled={!rows.length}>{playing?'暫停':'播放'}</button><button onClick={()=>choose(index+1)} disabled={index<0||index>=rows.length-1}>下一步</button><select aria-label="回放速度" value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option></select></div></div>
      <input className="ev-range" type="range" aria-label="回放位置" disabled={!rows.length} min={0} max={Math.max(0,rows.length-1)} value={Math.max(0,index)} onChange={e=>choose(Number(e.target.value))}/>
      {rows.length?<div className="ev-events">{rows.map((e,i)=><button key={e.id} className={`ev-event ${tone(e.value.state)}`} aria-current={i===index?'step':undefined} onClick={()=>choose(i)}><span>{localTime(e.timestamp)}</span><strong>{display(e)}</strong><small>{e.resource}</small></button>)}</div>:<p className="ev-note">尚未取得 AWS Config 事件，沒有以其他來源或假資料填補。</p>}
      <p className="ev-note">回放為壓縮時間，每步間隔不代表真實事故耗時。當日模式每 3 秒讀取既有本機快照，不直接呼叫 AWS。</p>
    </section><footer>Configuration Evolution · 本機預覽，不變更 AWS 資源。</footer>
  </main>;
}

createRoot(document.getElementById('root')!).render(<EvolutionPreview/>);
