import {useEffect,useState} from 'react';
import {SearchField,Spinner} from './components/ui';
import './start-systems.css';

type Entry={id:string;name:string;status:string;sourceUrl:string;statusEvidence:string;notes:{id:string;text:string}[];components:{id:string;name:string;status:string}[];semi:null|{exportName:string;version:string;mappingLevel:string;declarations:{path:string}[]}};
type CatalogData={entries:Entry[];coverage:{families:number;components:number;legacy:number;limitations:string[]}};
const statusLabel:Record<string,string>={'current-candidate':'现行候选',legacy:'Legacy','draft-reference':'参考，非强制'};
const knownStatus=(status:string)=>statusLabel[status]||'';

/** The one local design spec: JF Matrix mapped to Semi. Families on the left, the selected family on the right. */
export function StartSystems({load}:{load:()=>Promise<CatalogData>}){
  const [data,setData]=useState<CatalogData|null>(null),[error,setError]=useState(''),[query,setQuery]=useState(''),[selected,setSelected]=useState('');
  useEffect(()=>{let gone=false;load().then(next=>{if(gone)return;setData(next);setSelected(current=>current&&next.entries.some(entry=>entry.id===current)?current:next.entries[0]?.id||'');}).catch(reason=>{if(!gone)setError(String(reason));});return()=>{gone=true;};},[load]);
  const needle=query.trim().toLocaleLowerCase();
  const entries=(data?.entries||[]).filter(entry=>!needle||entry.name.toLocaleLowerCase().includes(needle)||entry.components.some(item=>item.name.toLocaleLowerCase().includes(needle)));
  const current=data?.entries.find(entry=>entry.id===selected)||entries[0];
  return <div className="start-systems">
    <div className="sys-intro">
      <h1>设计规范</h1>
      <p className="sys-desc">JF Matrix · 506 个变量 · 8 个集合。生成页面时使用这套规范，并映射到 Semi Design。目前只有这一套。<a className="sys-source" href="https://www.figma.com/design/dNrmUgy4BvaHbY8UxRNqDG" target="_blank" rel="noreferrer">打开 Figma 设计资产 ↗</a></p>
      {data&&<p className="sys-coverage">{data.coverage.families} 个家族 · {data.coverage.components} 个结构 · {data.coverage.legacy} 个 Legacy</p>}
    </div>
    {error&&<p role="alert">{error}</p>}
    {!data&&!error&&<p className="sys-coverage is-loading" role="status"><Spinner className="mr-2 inline"/>正在读取本机组件目录…</p>}
    {data&&<div className="sys-layout">
      <div className="sys-list">
        <SearchField label="搜索组件家族" placeholder="搜索家族或组件" value={query} onChange={setQuery}/>
        {entries.length===0?<p className="sys-empty">没有匹配的组件家族。</p>:<ul>{entries.map(entry=><li key={entry.id}><button type="button" aria-current={current?.id===entry.id?'true':undefined} onClick={()=>setSelected(entry.id)}><strong>{entry.name}</strong><span>{[entry.semi?entry.semi.exportName:'未建立代码映射',knownStatus(entry.status)].filter(Boolean).join(' · ')}</span></button></li>)}</ul>}
      </div>
      <article className="sys-detail" aria-live="polite">
        {!current?<p>选择左侧的组件家族。</p>:<>
          <h2>{current.name}</h2>
          <p className="sys-mapping">{current.semi?<>映射到 Semi {current.semi.exportName} · {current.semi.version}</>:<>尚未建立 Semi 代码映射。</>}</p>
          <p>{[knownStatus(current.status),current.statusEvidence].filter(Boolean).join(' · ')}</p>
          <p><a href={current.sourceUrl} target="_blank" rel="noreferrer">查看 Figma 来源 ↗</a></p>
          {current.notes.length>0&&<div className="sys-notes">{current.notes.map(note=><p key={note.id}>{note.text}</p>)}</div>}
          <h3>组件</h3>
          <ul className="sys-components">{current.components.map(item=><li key={item.id}><span>{item.name}</span><span>{item.status==='legacy'?'Legacy，生成排除':knownStatus(item.status)}</span></li>)}</ul>
          {current.semi&&<><h3>类型声明</h3><ul className="sys-files">{current.semi.declarations.map(file=><li key={file.path}>{file.path.split('/').slice(-2).join('/')}</li>)}</ul></>}
          <p className="sys-note">家族对应不等于属性与行为完全等价。任务工作区里的组件规范仍可查看原始声明。</p>
          {data.coverage.limitations.length>0&&<ul className="sys-limits">{data.coverage.limitations.map(item=><li key={item}>{item}</li>)}</ul>}
        </>}
      </article>
    </div>}
  </div>;
}
