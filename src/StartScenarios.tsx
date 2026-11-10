import {RailButton} from './beautiful-ui/controls';

const scenarios=[
  {id:'customers',title:'客户管理',description:'让每一次跟进，都有迹可循',prompt:'做一个客户管理页面，包含搜索、状态筛选和新增客户弹窗',icon:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m3 9v-2a6 6 0 0 0-3-5"/></>},
  {id:'approvals',title:'审批工作台',description:'把复杂流程，整理得井井有条',prompt:'设计一个审批工作台，区分待审批、已处理和抄送我',icon:<><path d="m8 12 3 3 6-7"/><rect x="3" y="3" width="18" height="18" rx="4"/></>},
  {id:'analytics',title:'数据概览',description:'从数据里，看见下一步',prompt:'创建一个数据概览页面，展示关键指标、趋势和日期筛选',icon:<path d="M4 4v16h16M8 15v-4m5 4V7m5 8v-6"/>},
  {id:'tasks',title:'任务管理',description:'聚焦当下，让协作向前',prompt:'设计一个任务管理页面，支持搜索、状态切换和新建任务',icon:<><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></>},
];

export function StartScenarios({disabled,onChoose}:{disabled:boolean;onChoose:(prompt:string)=>void}){
  return <section className="starter start-scenarios" aria-labelledby="start-scenarios-title">
    <div className="scenario-heading"><h2 id="start-scenarios-title">或者，从一个场景开始</h2><span>为工作而设计</span></div>
    {scenarios.map((scene,index)=><RailButton className="scenario-card" disabled={disabled} key={scene.id} onClick={()=>onChoose(scene.prompt)}>
      <span className="scene-top"><svg className="scenario-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{scene.icon}</svg><span aria-hidden="true">{String(index+1).padStart(2,'0')}</span></span>
      <strong>{scene.title}</strong><span className="scene-description">{scene.description}</span>
      <svg className="scene-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
    </RailButton>)}
  </section>;
}
