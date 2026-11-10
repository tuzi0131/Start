import type {ReactNode} from 'react';

const pageTypes=[
  {id:'list',title:'列表',description:'搜索、筛选和表格',prompt:'做一个列表页，包含搜索、状态筛选、表格和新建操作',icon:<><rect x="4" y="5" width="16" height="3" rx="1"/><rect x="4" y="11" width="16" height="3" rx="1"/><rect x="4" y="17" width="10" height="3" rx="1"/></>},
  {id:'form',title:'表单',description:'分组字段和提交',prompt:'做一个表单页，包含分组字段、必填校验和提交操作',icon:<><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></>},
  {id:'detail',title:'详情',description:'概要信息和相关操作',prompt:'做一个详情页，包含概要信息、分区内容和相关操作',icon:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/></>},
  {id:'workbench',title:'工作台',description:'待处理、进行中、已完成',prompt:'做一个工作台，区分待处理、进行中和已完成，并提供主要操作',icon:<><rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/></>},
  {id:'dashboard',title:'仪表盘',description:'指标、趋势和筛选',prompt:'做一个仪表盘，展示关键指标、趋势和日期筛选',icon:<path d="M4 19V5m0 14h16M8 15v-4m5 4V8m5 7v-3"/>},
];

type RecentTask={id:string;title:string;latest:{id:string;updatedAt:string;inspection?:{screenshots?:Record<string,string>}}};
const formatTime=(value:string)=>new Date(value).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});

function Icon({children}:{children:ReactNode}){
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>;
}

/** Content under the home composer: B端 page types, the current spec, and recent tasks. */
export function StartHomeFollow<T extends RecentTask>({disabled,groups,onChoose,onSpec,onOpen,onAll}:{disabled:boolean;groups:T[];onChoose:(prompt:string)=>void;onSpec:()=>void;onOpen:(group:T)=>void;onAll:()=>void}){
  const recent=groups.slice(0,4);
  return <div className="start-home-follow">
    <section className="home-types" aria-label="页面类型">
      {pageTypes.map((item,index)=><button key={item.id} type="button" className="home-type" disabled={disabled} onClick={()=>onChoose(item.prompt)}>
        <span className="home-type-top"><Icon>{item.icon}</Icon><span>{String(index+1).padStart(2,'0')}</span></span>
        <strong>{item.title}</strong>
        <span>{item.description}</span>
      </button>)}
    </section>
    <button type="button" className="home-spec" disabled={disabled} onClick={onSpec}>
      <span><strong>当前设计规范 · JF Matrix</strong><small>映射到 Semi Design。生成页面时使用这套规范。</small></span>
      <span aria-hidden="true">查看 ↗</span>
    </button>
    <section className="home-recent" aria-labelledby="home-recent-title">
      <div className="home-recent-head"><h2 id="home-recent-title">最近任务</h2>{groups.length>0&&<button type="button" onClick={onAll}>查看全部</button>}</div>
      {recent.length===0?<p className="home-recent-empty">完成首次生成后，任务会显示在这里。</p>:<ul>{recent.map(group=>{
        const shot=group.latest.inspection?.screenshots?.desktop;
        return <li key={group.id}><button type="button" disabled={disabled} onClick={()=>onOpen(group)}>
          <span className="home-recent-shot">{shot?<img src={'data:image/png;base64,'+shot} alt=""/>:<span>暂无截图</span>}</span>
          <strong title={group.title}>{group.title}</strong>
          <time dateTime={group.latest.updatedAt}>{formatTime(group.latest.updatedAt)}</time>
        </button></li>;
      })}</ul>}
    </section>
  </div>;
}
