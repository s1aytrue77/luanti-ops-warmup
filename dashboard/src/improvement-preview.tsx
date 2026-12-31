import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { motion } from 'framer-motion';
import { stages, modules, projectAt, issueUrl, prUrl, type Stage } from './improvement-data';
import './evolution-preview.css';
import './improvement-preview.css';

const date = (s:string) => new Date(s).toLocaleString('sv-SE',{timeZone:'Asia/Taipei',hour12:false});
const short = (s:string) => date(s).slice(5,16);
const statusLabel: Record<Stage['status'],string> = {baseline:'基準紀錄',deployed:'部署回報',accepted:'驗收通過',review:'待驗收',pending:'待部署',rollback:'回滾'};
const offline = window.location.protocol==='file:';
const groups = [...new Set(modules.map(m=>m.group))];
const icons: Record<string,string> = {host:'▣',sg:'▤',s3:'▱',config:'◇',lambda:'λ',trail:'≋',budget:'＄',scheduler:'◷',monitor:'▥',sns:'⇄',slack:'#',github:'◎',replay:'▷',live:'◉'};

function Status({stage}: {stage:Stage}){return <span className={`im-status ${stage.status}`}>{statusLabel[stage.status]}</span>}

function ImprovementPreview(){
  const [index,setIndex]=useState(stages.length-1);
  const [playing,setPlaying]=useState(false);
  const [speed,setSpeed]=useState(1);
  const [showPending,setShowPending]=useState(true);
  const current=stages[index];
  const state=projectAt(index);
  const pending=new Map<string,{change:Stage['changes'][number];stage:Stage}>();
  for(const stage of stages.slice(0,index+1)) for(const c of stage.changes) {
    if(!c.applied && stage.status!=='rollback')pending.set(c.node,{change:c,stage});
  }
  const changed=new Set(current.changes.map(x=>x.node));
  const count=stages.slice(0,index+1).filter(x=>x.kind==='AWS'&&x.status!=='pending'&&x.status!=='rollback'&&x.status!=='baseline').length;
  useEffect(()=>{if(!playing)return;const timer=window.setTimeout(()=>{if(index<stages.length-1)setIndex(i=>i+1);else setPlaying(false);},3100/speed);return()=>window.clearTimeout(timer);},[playing,index,speed]);
  function go(i:number){setPlaying(false);setIndex(Math.max(0,Math.min(stages.length-1,i)));}
  function toggle(){if(playing){setPlaying(false);return;}if(index===stages.length-1)setIndex(0);setPlaying(true);}
  return <main className="im-page">
    <header className="im-header">
      <div><nav>{!offline&&<a href="/">← Luanti Dashboard</a>}<a href="./evolution-preview.html">Config 原始快照</a></nav><h1>Infrastructure Improvement <span>改善歷程</span></h1></div>
      <div className="im-summary">
        <div><small>改善階段</small><strong>{index+1}<span> / {stages.length}</span></strong></div>
        <div><small>已納入功能群</small><strong>{state.size}<span> / {modules.length}</span></strong></div>
        <div><small>AWS 改善紀錄</small><strong>{count}<span> 筆</span></strong></div>
      </div>
    </header>
    <div className="im-layout">
      <section className="im-panel im-map">
        <div className="im-panel-heading"><div><h2>基礎設施改善成果圖</h2><small>Luanti · ap-southeast-2 · 功能分組示意</small></div><label className="im-toggle"><input type="checkbox" checked={showPending} onChange={e=>setShowPending(e.target.checked)}/> 顯示待整合</label></div>
        <div className="im-cloud">{groups.map(group=><div className="im-group" key={group}><h3>{group}</h3><div className="im-nodes">{modules.filter(m=>m.group===group).map(m=>{const entry=state.get(m.id);const pendingEntry=showPending?pending.get(m.id):undefined;const full=entry?.change.after??'尚無階段證據';return <motion.article layout key={m.id} className={`im-node ${entry?'known':'unknown'} ${changed.has(m.id)?'changed':''} ${pendingEntry?'planned':''}`} title={full+(pendingEntry?'｜待整合 #'+pendingEntry.stage.issues[0]+'：'+pendingEntry.change.after:'')}>
            <div className="im-node-heading"><span className="im-node-icon" aria-hidden="true">{icons[m.id]}</span><strong>{m.label}</strong></div>
            <motion.p key={entry?.stage.id??'unknown'} initial={{opacity:0,y:2}} animate={{opacity:1,y:0}}>{full}</motion.p>
            <div className="im-node-meta">{entry?<><span className="im-known-dot"/>#{entry.stage.issues[0]} · {statusLabel[entry.stage.status]}</>:<span>未有紀錄</span>}{pendingEntry&&<span className="im-node-pending">待整合 #{pendingEntry.stage.issues[0]}</span>}{changed.has(m.id)&&<span className="im-node-change">本步</span>}</div>
          </motion.article>})}</div></div>)}</div>
        <div className="im-key"><span><i className="im-known-dot"/> 已有證據</span><span><i className="im-pending-dot"/> 待整合</span><span><i className="im-unknown-dot"/> 尚無紀錄</span><span>藍框：本步變更或提案</span></div>
      </section>
      <aside className="im-panel im-detail">
        <div className="im-panel-heading"><h2>本階段改善</h2><Status stage={current}/></div>
        <motion.div className="im-detail-body" key={current.id} initial={{opacity:0,x:5}} animate={{opacity:1,x:0}}>
          <div className="im-detail-title"><span className="im-kind">{current.kind} · {current.role} · {date(current.at)} TW</span><h3>{current.title}</h3><div className="im-issue-links">{current.issues.map(n=><a href={issueUrl(n)} key={n} target="_blank" rel="noreferrer">Issue #{n} ↗</a>)}{current.prs.map(pr=><a href={prUrl(pr.n)} key={pr.n} target="_blank" rel="noreferrer">PR #{pr.n} · {pr.state==='merged'?'已合併':'開啟中'} ↗</a>)}</div></div>
          <p className="im-why">{current.why}</p>
          <div className="im-diffs">{current.changes.map(c=><div className="im-diff" key={c.node}><strong>{modules.find(m=>m.id===c.node)?.label??c.node}</strong><div className="im-diff-pair"><div className="im-before"><small>Before</small>{c.before}</div><div className={c.applied?'im-after':'im-proposed'}><small>{c.applied?'After':current.status==='rollback'?'回滾結果':'待整合'}</small>{c.after}</div></div></div>)}</div>
        </motion.div>
      </aside>
    </div>
    <section className="im-panel im-transport">
      <div className="im-transport-head"><div className="im-now"><h2>改善時間軸</h2><small>{current.title} · {index+1} / {stages.length} · {current.anchor==='merge'?'合併':'回報'}時間</small></div><div className="im-controls"><button onClick={()=>go(0)}>重設</button><button onClick={()=>go(index-1)} disabled={index===0} aria-label="上一步">‹</button><button className="ev-primary" onClick={toggle}>{playing?'暫停':'播放'}</button><button onClick={()=>go(index+1)} disabled={index===stages.length-1} aria-label="下一步">›</button><select value={speed} aria-label="速度" onChange={e=>setSpeed(Number(e.target.value))}><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option></select></div></div>
      <div className="im-steps">{stages.map((s,i)=><button key={s.id} title={short(s.at)+' · '+s.title+' · '+statusLabel[s.status]} aria-label={`${i+1} ${s.title} ${statusLabel[s.status]}`} aria-current={i===index?'step':undefined} className={`im-step ${s.status} ${i<index?'past':''}`} onClick={()=>go(i)}><strong>{String(i+1).padStart(2,'0')}</strong><small>#{s.issues[0]}</small></button>)}</div>
      <input className="ev-range" aria-label="改善階段" type="range" min={0} max={stages.length-1} value={index} onChange={e=>go(Number(e.target.value))}/>
    </section>
    <footer>12/28–12/30 · GitHub / CloudFormation / AWS Config（EC2、SG）· 時間為回報或合併時間，非精確部署時間；尚未取得上次驗收基準。</footer>
  </main>;
}

createRoot(document.getElementById('root')!).render(<ImprovementPreview/>);
