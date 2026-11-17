import {useEffect,useRef,useState} from 'react';
import {HugeiconsIcon} from '@hugeicons/react';
import {Analytics02Icon,File02Icon,Layout01Icon,NoteEditIcon,Table01Icon} from './lib/hugeicons';
import {Popover,PopoverContent,PopoverTrigger} from './components/ui';

const pageTypes=[
  {id:'list',title:'列表',description:'搜索、筛选和表格',prompt:'做一个列表页，包含搜索、状态筛选、表格和新建操作',icon:Table01Icon},
  {id:'form',title:'表单',description:'分组字段和提交',prompt:'做一个表单页，包含分组字段、必填校验和提交操作',icon:NoteEditIcon},
  {id:'detail',title:'详情',description:'概要信息和相关操作',prompt:'做一个详情页，包含概要信息、分区内容和相关操作',icon:File02Icon},
  {id:'workbench',title:'工作台',description:'待处理、进行中、已完成',prompt:'做一个工作台，区分待处理、进行中和已完成，并提供主要操作',icon:Layout01Icon},
  {id:'dashboard',title:'仪表盘',description:'指标、趋势和筛选',prompt:'做一个仪表盘，展示关键指标、趋势和日期筛选',icon:Analytics02Icon},
];

type RecentTask={id:string;title:string;legacy?:boolean;versions?:{prompt:string}[];latest:{id:string;updatedAt:string;inspection?:{screenshots?:Record<string,string>}}};
const formatTime=(value:string)=>new Date(value).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
/** Feed rows carry one line of context under the title. Prefer the prompt the
 * user actually typed; fall back to version facts when it is too short to read. */
const summarize=(group:RecentTask)=>{
  const prompt=(group.versions?.find(version=>version.prompt)?.prompt||'').replace(/\s+/g,' ').trim();
  if(prompt.length>6)return prompt;
  if(group.legacy)return '历史记录';
  const count=group.versions?.length||1;
  return count>1?`${count} 个版本`:'已完成的设计';
};
/** A sparkle marks a generated artifact, matching the feed reference. */
const Sparkle=()=><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 1.8c.5 2.9 2 4.4 4.9 4.9-2.9.5-4.4 2-4.9 4.9-.5-2.9-2-4.4-4.9-4.9 2.9-.5 4.4-2 4.9-4.9Z"/></svg>;

/** Keep a short grace period so the pointer can travel from the pill into the
 * preview without the popover collapsing on the way. */
const CLOSE_DELAY=140;

/** One pill plus its preview. Hover, focus and click all open the same popover
 * so pointer, keyboard and touch users reach the same card. */
function TypePill({item,disabled,activeId,onActivate,onDeactivate,onChoose}:{item:typeof pageTypes[number];disabled:boolean;activeId:string|null;onActivate:()=>void;onDeactivate:()=>void;onChoose:()=>void}){
  const open=activeId===item.id;
  const hovering=useRef(false);
  // Pointer-opened previews must not steal focus from the composer.
  const viaPointer=useRef(false);
  // Radix returns focus to the pill as the preview closes; that focus must not reopen it.
  const closedAt=useRef(0);
  const timer=useRef<number|undefined>(undefined);
  const cancel=()=>{if(timer.current!==undefined){window.clearTimeout(timer.current);timer.current=undefined;}};
  const show=(force?:boolean)=>{if(!force&&Date.now()-closedAt.current<250)return;cancel();onActivate();};
  // A pending close must never cancel a preview another pill has opened since.
  const close=()=>{closedAt.current=Date.now();cancel();hovering.current=false;onDeactivate();};
  // The preview is already visible while hovering, so a click keeps it open
  // instead of letting Radix toggle it shut under the pointer.
  const hide=(delay:number)=>{cancel();timer.current=window.setTimeout(()=>{
    timer.current=undefined;
    if(hovering.current)return;
    const active=document.activeElement as HTMLElement|null;
    // Focus inside the preview, or keyboard focus still on the pill, keeps it alive.
    if(active?.closest('[data-slot=popover-content]'))return;
    if(active?.classList.contains('home-pill')&&active.matches(':focus-visible'))return;
    close();
  },delay);};
  useEffect(()=>cancel,[]);
  return <Popover open={open} onOpenChange={next=>{if(!next){closedAt.current=Date.now();hovering.current=false;cancel();}onDeactivate();}}>
    <PopoverTrigger asChild>
      <button type="button" className={'home-pill'+(open?' is-open':'')} disabled={disabled}
        onPointerEnter={()=>{hovering.current=true;viaPointer.current=true;show(true);}}
        onPointerLeave={()=>{hovering.current=false;hide(CLOSE_DELAY);}}
        onFocus={event=>{if(!event.currentTarget.matches(':focus-visible'))return;viaPointer.current=false;show();}}
        onClick={event=>{event.preventDefault();show(true);}}
        onBlur={()=>hide(0)}>
        <HugeiconsIcon icon={item.icon} strokeWidth={1.5} aria-hidden="true"/>
        <span>{item.title}</span>
      </button>
    </PopoverTrigger>
    <PopoverContent align="center" side="top" sideOffset={10} className="home-pill-popover"
      onOpenAutoFocus={event=>{if(viaPointer.current)event.preventDefault();}}
      // Handing focus back to the pill after a pointer switch would reopen it.
      onCloseAutoFocus={event=>{if(viaPointer.current)event.preventDefault();}}
      onPointerEnter={()=>{hovering.current=true;show(true);}}
      onPointerLeave={()=>{hovering.current=false;hide(CLOSE_DELAY);}}
      onFocus={()=>show(true)}
      onBlur={()=>hide(0)}>
      <button type="button" className="home-type is-popover" disabled={disabled} onClick={onChoose}>
        <img className="home-type-art" src={`/images/home-cards/${item.id}.png`} alt="" width={1254} height={1254} draggable={false}/>
        <span className="home-type-copy"><strong>{item.title}<svg className="home-type-arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m6 3 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></strong><span>{item.description}</span></span>
      </button>
    </PopoverContent>
  </Popover>;
}

/** Content under the home composer: B端 page types and the recent task feed. */
export function StartHomeFollow<T extends RecentTask>({disabled,groups,onChoose,onOpen,onAll}:{disabled:boolean;groups:T[];onChoose:(prompt:string)=>void;onOpen:(group:T)=>void;onAll:()=>void}){
  const recent=groups.slice(0,4);
  const [openType,setOpenType]=useState<string|null>(null);
  return <div className="start-home-follow">
    <section className="home-types" aria-label="页面类型">
      {pageTypes.map(item=><TypePill key={item.id} item={item} disabled={disabled} activeId={openType}
        onActivate={()=>setOpenType(item.id)}
        onDeactivate={()=>setOpenType(current=>current===item.id?null:current)}
        onChoose={()=>{setOpenType(null);onChoose(item.prompt);}}/>)}
    </section>
    <section className="home-recent" aria-labelledby="home-recent-title">
      <div className="home-recent-head"><h2 id="home-recent-title">最近任务</h2>{groups.length>0&&<button type="button" onClick={onAll}>查看全部</button>}</div>
      {recent.length===0?<p className="home-recent-empty">完成首次生成后，任务会显示在这里。</p>:<ul>{recent.map(group=>{
        const shot=group.latest.inspection?.screenshots?.desktop;
        return <li key={group.id}><button type="button" disabled={disabled} onClick={()=>onOpen(group)}>
          <span className="home-recent-shot">{shot?<img src={'data:image/png;base64,'+shot} alt=""/>:<span>暂无截图</span>}</span>
          <span className="home-recent-copy">
            <span className="home-recent-title"><strong title={group.title}><Sparkle/>{group.title}</strong><time dateTime={group.latest.updatedAt}>{formatTime(group.latest.updatedAt)}</time></span>
            <span className="home-recent-meta" title={summarize(group)}>{summarize(group)}</span>
          </span>
          <svg className="home-recent-go" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 3 5 5-5 5"/></svg>
        </button></li>;
      })}</ul>}
    </section>
  </div>;
}
