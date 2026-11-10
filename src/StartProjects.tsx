import {useEffect,useState} from 'react';
import {Picker,RailButton,SearchField,ActionButton as Button} from './beautiful-ui/controls';
import './start-projects.css';

type Version={id:string;prompt:string;updatedAt:string;inspection?:{report:{status:string};screenshots:Record<string,string>}};
type Group<T extends Version>={id:string;title:string;latest:T;versions:T[];legacy:boolean};
type Props<T extends Version>={groups:Group<T>[];busy:boolean;activeId?:string;onOpen:(version:T)=>void;onNew:()=>void};
type View='grid'|'list';
const viewKey='start-projects-view';
// Only report what the saved inspection actually says; older tasks have no record.
const statusLabel:Record<string,string>={passed:'检查通过',warnings:'检查有提示',failed:'检查失败'};
function readView():View{try{return localStorage.getItem(viewKey)==='list'?'list':'grid';}catch{return 'grid';}}
const formatTime=(value:string)=>new Date(value).toLocaleString('zh-CN',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});

/** Task overview for the 项目 page: one card per task, using the latest version's desktop screenshot. */
export function StartProjects<T extends Version>({groups,activeId,onOpen,onNew}:Props<T>){
  const [query,setQuery]=useState(''),[sort,setSort]=useState('recent'),[view,setView]=useState<View>(readView);
  useEffect(()=>{try{localStorage.setItem(viewKey,view);}catch{/* View preference is optional. */}},[view]);
  const needle=query.trim().toLocaleLowerCase();
  const matched=groups.filter(g=>!needle||[g.title,...g.versions.map(v=>v.prompt)].join(' ').toLocaleLowerCase().includes(needle));
  // `groups` arrives sorted by latest update; only the name order needs a copy.
  const shown=sort==='name'?[...matched].sort((a,b)=>a.title.localeCompare(b.title,'zh-CN')):matched;
  return <div className="start-projects">
    <div className="sp-header">
      <div><h1>项目</h1><p>{groups.length} 个已保存任务，保存在本机。当前只有一个本地工作空间，尚未提供多项目创建与切换。</p></div>
      <Button theme="solid" onClick={onNew}>＋ 新建任务</Button>
    </div>
    {groups.length>0&&<div className="sp-toolbar">
      <SearchField label="搜索任务" placeholder="按标题或需求搜索" value={query} onChange={setQuery}/>
      <Picker label="排序方式" value={sort} onChange={setSort} options={[{value:'recent',label:'最近更新'},{value:'name',label:'按名称'}]}/>
      <div className="sp-view" role="group" aria-label="视图">
        <button type="button" aria-label="网格视图" title="网格视图" aria-pressed={view==='grid'} onClick={()=>setView('grid')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/></svg></button>
        <button type="button" aria-label="列表视图" title="列表视图" aria-pressed={view==='list'} onClick={()=>setView('list')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg></button>
      </div>
    </div>}
    {groups.length===0?<div className="sp-empty"><strong>还没有任务</strong><p>完成首次生成后，任务会显示在这里。</p></div>
    :shown.length===0?<div className="sp-empty" role="status"><p>没有匹配的任务。试试其他关键词。</p></div>
    :<ul className={'sp-list is-'+view}>{shown.map(g=>{
      const shot=g.latest.inspection?.screenshots.desktop,status=g.latest.inspection?.report.status;
      const statusText=status?statusLabel[status]||status:'无检查记录',versions=g.legacy?'历史记录':g.versions.length+' 个版本';
      return <li key={g.id}><RailButton className="sp-card" aria-current={activeId===g.id?'true':undefined} aria-label={g.title+'，'+versions+'，'+statusText} onClick={()=>onOpen(g.latest)}>
        <span className="sp-thumb">{shot?<img src={'data:image/png;base64,'+shot} alt="" loading="lazy" decoding="async"/>:<span className="sp-thumb-empty">暂无截图</span>}</span>
        <span className="sp-body">
          <strong title={g.title}>{g.title}</strong>
          <span className="sp-prompt">{g.latest.prompt}</span>
          <span className="sp-meta"><span className={'sp-status is-'+(status||'none')}>{statusText}</span><span>{versions}</span><time dateTime={g.latest.updatedAt}>{formatTime(g.latest.updatedAt)}</time></span>
        </span>
      </RailButton></li>;
    })}</ul>}
  </div>;
}
