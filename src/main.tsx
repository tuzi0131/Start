import './registry-foundation.css';
import './components/ui/theme.css';
import {HugeiconsIcon} from '@hugeicons/react';
import {Book02Icon,Folder01Icon,GridIcon,Home01Icon,PlusSignIcon,Search01Icon,Settings02Icon,SidebarLeftIcon} from './lib/hugeicons';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import{createRoot}from'react-dom/client';
import{Toast,Tooltip}from'@douyinfe/semi-ui';
import '../assets/theme.css';
import './style.css';
import './reference-style.css';
import './navigation.css';
import './home.css';
import './immersive.css';
import './workspace.css';
import './black-hole-home.css';
import {GravityVisual} from './GravityVisual';
import {StartHomeFollow} from './StartHomeFollow';
import {StartComposer} from './StartComposer';
import {ThinkingMark,ThinkingStatus} from './ThinkingStatus';
import './start-sidebar.css';
import {useStartSidebar} from './useStartSidebar';
import {Checks,type Inspection} from './Checks';
import {Catalog} from './Catalog';
import {StartProjects} from './StartProjects';
import {SidebarTasks,useDismissableMenus,type Library} from './task-folders';
import {StartSystems} from './StartSystems';
import {Breadcrumb,Button,Disclosure,SearchField,SelectField as Picker} from './components/ui';
import {ChatThread,ChatTurn,ChatUser,ChatReply,LiveText,ThoughtChain,FileChips,type ChatThought,type ChatFile} from './workspace-chat';
import {CodeView} from './CodeView';
import './studio-dark.css';
type Project={taskId?:string;taskTitle?:string;parentId?:string|null;inspection?:Inspection;designEvidence?:{family:string;semi:string;sourceUrl:string;currentNodeIds:string[];excludedLegacyIds:string[]}[];id:string;title:string;summary:string;code:string;html:string;assumptions:string[];updatedAt:string;prompt:string};
declare const __START_DEMO__:boolean;
const session=document.querySelector<HTMLMetaElement>('meta[name="session-token"]')?.content||'';
function demoApi(path:string){if(path==='projects'||path==='harness/tasks')return [];if(path==='status')return {connected:false,model:'演示副本',harness:false};if(path==='library')return {folders:[],placements:{}};if(path==='catalog')return {entries:[],coverage:{families:0,components:0,legacy:0,limitations:[]},exceptions:[]};throw Error('这是演示页面，不能调用本机 Agent。');}
async function api(path:string,body?:unknown,method?:'POST'|'DELETE'){if(__START_DEMO__)return demoApi(path);const verb=method||(body?'POST':'GET');const r=await fetch('/api/'+path,{method:verb,headers:{'Content-Type':'application/json','X-Session-Token':session},body:body?JSON.stringify(body):undefined});if(!r.ok)throw Error((await r.json().catch(()=>({error:'请求失败'}))).error);return r.json();}
const loadCatalog=()=>api('catalog');
const tabs=[['preview','页面预览'],['code','源代码'],['checks','检查与截图'],['catalog','组件规范']];
const toolCopy:Record<string,[string,string,boolean]>={lookup_component:['查阅组件','Semi 类型',false],compile_design:['编译页面','preview.html',true],typecheck_design:['类型检查','App.tsx',true],inspect_preview:['浏览器检查','桌面与手机',false]};
function toolView(step:HarnessTool,live:boolean):ChatThought{
 const [label,chip,mono]=toolCopy[step.tool]||['调用工具',step.tool,true];
 const stopped=!live&&step.status==='inProgress';
 const failed=!!step.failed||stopped;
 const described=step.tool==='lookup_component'&&step.subject?step.subject:chip;
 return {
  id:step.id,
  title:label,
  description:described,
  mono:step.tool==='lookup_component'&&!!step.subject?true:mono,
  status:failed?'error':step.status==='inProgress'?'loading':'success',
  footer:failed?(step.failed?'未通过':'已停止'):undefined,
  content:step.detail||undefined,
 };
}
const artifactTabs:Record<string,string>={'preview.html':'preview','App.tsx':'code','desktop.png':'checks','mobile.png':'checks'};
const producingTools=new Set(['compile_design','typecheck_design','inspect_preview']);
function fileSize(bytes:number){return bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':Math.max(1,Math.round(bytes/1024))+' KB';}
// Full-page destinations opened from the navigation rail. 组件规范 stays a task-workspace tab.
const sections:Record<string,string|undefined>={projects:'项目',systems:'设计规范',skills:'Skill',settings:'设置'};
const draftKey=(id?:string)=>'jf-draft-'+(id||'new');
function readDraft(id?:string){try{return localStorage.getItem(draftKey(id))||'';}catch{return '';}}
function saveDraft(text:string,id?:string){try{localStorage.setItem(draftKey(id),text);}catch{/* App remains usable when browser storage is unavailable. */}}
// The request being generated. It is shown as a conversation turn before the server has saved a version;
// the copy in localStorage lets a page reload return to the same conversation while the job is still running.
type PendingTurn={jobId?:string;prompt:string;parentId?:string;at:string};
type FollowUp={prompt:string;parentId?:string;bindToRunning:boolean;at:string};
type HarnessMessage={id:string;role:string;text:string;turnId:string|null;disposition:string|null;at:string};
type HarnessArtifact={name:string;mtime:number;bytes:number};
type HarnessTool={id:string;tool:string;subject?:string;status:string;failed:boolean;detail:string};
type HarnessVersion={turnId:string;at:string;files:HarnessArtifact[]};
type HarnessTask={id:string;threadId:string;status:string;stage:string;stream:string;replies?:Record<string,string>;tools?:Record<string,HarnessTool[]>;versions?:HarnessVersion[];activeTurnId:string|null;messages:HarnessMessage[];events:{at:string;type:string;turnId?:string;status?:string;tool?:string;itemType?:string}[];artifacts?:HarnessArtifact[];incompleteReason:string};
type HarnessPreview={id:string;turnId:string;html:string;code:string;desktop:string;mobile:string};
const pendingKey='jf-pending-turn';
function readPending():PendingTurn|null{try{const v=JSON.parse(localStorage.getItem(pendingKey)||'null');return v&&typeof v.prompt==='string'?v:null;}catch{return null;}}
function savePending(turn:PendingTurn|null){try{if(turn)localStorage.setItem(pendingKey,JSON.stringify(turn));else localStorage.removeItem(pendingKey);}catch{/* Only the reload recovery is lost. */}}
const provisionalTitle=(text:string)=>{const line=text.trim().split('\n')[0];return line.length>24?line.slice(0,24)+'…':line;};
function App(){
 useDismissableMenus();
 const[prompt,setPrompt]=useState(()=>readDraft()),[projects,setProjects]=useState<Project[]>([]),[active,setActive]=useState<Project|null>(null),[tab,setTab]=useState('preview'),[busy,setBusy]=useState(false),[stage,setStage]=useState(''),[error,setError]=useState(''),[connected,setConnected]=useState(false),[mobile,setMobile]=useState(false),[runtimeError,setRuntimeError]=useState(''),[exporting,setExporting]=useState(false),[notice,setNotice]=useState(''),[search,setSearch]=useState(''),[model,setModel]=useState(''),[projectsFolderId,setProjectsFolderId]=useState<string|null>(null);
 const[focused,setFocused]=useState(false);
 const[pendingTurn,setPendingTurn]=useState<PendingTurn|null>(null);
 const[followUp,setFollowUp]=useState<FollowUp[]>([]);
 const[harnessOn,setHarnessOn]=useState(false);
 const[harnessTask,setHarnessTask]=useState<HarnessTask|null>(null);
 const[harnessList,setHarnessList]=useState<HarnessTask[]>([]);
 const[library,setLibrary]=useState<Library>({folders:[],placements:{}});
 const[harnessPreview,setHarnessPreview]=useState<HarnessPreview>({id:'',turnId:'',html:'',code:'',desktop:'',mobile:''});
 const[previewOpen,setPreviewOpen]=useState(false);
 const[previewTurn,setPreviewTurn]=useState<string|null>(null);
 const previewUrls=useRef<string[]>([]);
 const sending=useRef(false);
 const fileIntoRef=useRef<string|null>(null);
 const harnessSendId=useRef<string|null>(null);
 const[stream,setStream]=useState('');
 const stopAsked=useRef(false);
 const promptRef=useRef(prompt);promptRef.current=prompt;
 const pendingTurnRef=useRef(pendingTurn);pendingTurnRef.current=pendingTurn;
 const[detached,setDetached]=useState(false);
 const detachedRef=useRef(false);detachedRef.current=detached;
 const followUpRef=useRef<FollowUp[]>([]);followUpRef.current=followUp;
 const activeRef=useRef<Project|null>(active);activeRef.current=active;
 const continuing=useRef(false);
 const sidebar=useStartSidebar();
 const [searchOpen,setSearchOpen]=useState(false);
 const searchButton=useRef<HTMLButtonElement>(null);
 const focusSearch=()=>requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.history-search input')?.focus());
 const openHistory=()=>{sidebar.reveal();setSearchOpen(true);focusSearch();};
 function toggleSearch(){if(searchOpen){setSearchOpen(false);setSearch('');searchButton.current?.focus();}else{setSearchOpen(true);focusSearch();}}
 const taskKey=(p:Project)=>p.taskId||p.id;
 const groups=Array.from(new Set(projects.map(taskKey))).map(id=>{const versions=projects.filter(p=>taskKey(p)===id).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));return {id,versions,latest:versions[0],title:versions.find(p=>p.taskTitle)?.taskTitle||versions[0].title,legacy:!versions.some(p=>p.taskId)};}).sort((a,b)=>b.latest.updatedAt.localeCompare(a.latest.updatedAt));
 const currentTask=active?groups.find(g=>g.id===taskKey(active)):null;
 function openHarnessTask(task:HarnessTask){fileIntoRef.current=null;interruptHarness(task.id);localStorage.setItem('jf-harness-task-id',task.id);setActive(null);setHarnessTask(task);setBusy(task.status==='running');setStage(task.stage||'');setStream(task.stream||'');setTab('preview');}
 const sidebarItems=[...(harnessOn?harnessList:[]).map(task=>{const text=task.messages[0]?.text||task.id;return {ref:'chat:'+task.id,title:text.slice(0,24),text,selected:harnessTask?.id===task.id,onOpen:()=>openHarnessTask(task)};}),...groups.map(g=>({ref:'task:'+g.id,title:g.title,text:[g.title,...g.versions.map(p=>p.prompt)].join(' '),detail:new Date(g.latest.updatedAt).toLocaleString('zh-CN')+' · '+(g.legacy?'历史记录':g.versions.length+' 个版本'),selected:!!active&&taskKey(active)===g.id,onOpen:()=>selectProject(g.latest)}))];
 const generationGroup=pendingTurn?.parentId?groups.find(g=>g.versions.some(v=>v.id===pendingTurn.parentId)):null;
 const showPending=!!pendingTurn&&!detached&&(pendingTurn.parentId?!!active&&!!generationGroup&&taskKey(active)===generationGroup.id:!active);
 const hasTask=!!harnessTask||!!active||showPending;
 const isHome=!hasTask&&tab==='preview';
 const taskTitle=harnessTask?.messages[0]?.text.slice(0,42)||currentTask?.title||active?.title||(pendingTurn?provisionalTitle(pendingTurn.prompt):'');
 const preview=harnessTask&&harnessPreview.id===harnessTask.id&&harnessPreview.turnId===(previewTurn||'')?harnessPreview:null;
 const conversationOnly=!!harnessTask&&!previewOpen;
 const harnessGroups=(()=>{const groups:{turnId:string|null;users:HarnessMessage[]}[]=[];for(const message of harnessTask?.messages||[]){const last=groups.at(-1);if(message.turnId&&last?.turnId===message.turnId)last.users.push(message);else groups.push({turnId:message.turnId,users:[message]});}return groups;})();
 const harnessVersions=harnessTask?.versions||[];
 const liveProducing=!!harnessTask&&harnessTask.status==='running'&&!!harnessTask.activeTurnId&&!harnessVersions.some(item=>item.turnId===harnessTask.activeTurnId)&&(harnessTask.tools?.[harnessTask.activeTurnId]||[]).some(step=>producingTools.has(step.tool))&&(harnessTask.artifacts||[]).length>0;
 const shownTurn=previewTurn??(liveProducing?null:harnessVersions.at(-1)?.turnId??null);
 const viewingNumber=previewTurn?harnessVersions.findIndex(item=>item.turnId===previewTurn)+1:0;
 const conversationVersions=(currentTask?.versions||[]).slice().reverse();
 const visibleVersions:Project[]=[];
 const seenVersions=new Set<string>();
 for(let cursor:Project|undefined=active||undefined;cursor&&!seenVersions.has(cursor.id);cursor=cursor.parentId?projects.find(p=>p.id===cursor?.parentId):undefined){visibleVersions.unshift(cursor);seenVersions.add(cursor.id);}
 const sectionLabel=sections[tab],isSection=!!sectionLabel;
 const projectOpenId=tab==='projects'?projectsFolderId:null;
 const projectFolder=projectOpenId&&projectOpenId!=='loose'?library.folders.find(folder=>folder.id===projectOpenId)||null:null;
 const trail:import('./components/ui').BreadcrumbItem[]=[{label:'工作空间',onClick:()=>{selectProject(null);setTab('preview');}}];
 if(sectionLabel&&sectionLabel!=='项目')trail.push({label:sectionLabel});
 if(sectionLabel==='项目'){trail.push(projectOpenId?{label:'项目',onClick:()=>setProjectsFolderId(null)}:{label:'项目'});if(projectOpenId)trail.push({label:projectFolder?.name||'未归入项目'});}
 else if(!sectionLabel)trail.push({label:taskTitle||'新建任务'});
 useLayoutEffect(()=>{document.body.classList.toggle('studio-on',!isHome);if(isHome)document.body.removeAttribute('theme-mode');else document.body.setAttribute('theme-mode','dark');},[isHome]);
 const feed=useRef<HTMLDivElement>(null),streamBox=useRef<HTMLPreElement>(null);
 useEffect(()=>{setPreviewOpen(false);setPreviewTurn(null);},[harnessTask?.id]);
 useEffect(()=>{if(streamBox.current)streamBox.current.scrollTop=streamBox.current.scrollHeight;if(feed.current)feed.current.scrollTop=feed.current.scrollHeight;},[active?.id,pendingTurn,followUp,stream,harnessTask?.messages.length,harnessTask?.stream]);
 const pending=useRef(false);const submittedProject=useRef<string|undefined>(undefined);
 const editPrompt=(value:string)=>{setPrompt(value);saveDraft(value,active?.id);};
 const focusPrompt=()=>document.querySelector<HTMLTextAreaElement>('textarea[aria-label="产品需求"]')?.focus();
 useEffect(()=>{const pointer=()=>document.documentElement.dataset.inputMode='pointer';const keyboard=()=>document.documentElement.dataset.inputMode='keyboard';document.addEventListener('pointerdown',pointer);document.addEventListener('keydown',keyboard);return()=>{document.removeEventListener('pointerdown',pointer);document.removeEventListener('keydown',keyboard);};},[]);
 useEffect(()=>{const loaded:Promise<Project[]>=api('projects').then(list=>{setProjects(list);return list;}).catch(e=>{setError(e.message);return [];});api('status').then(async s=>{setConnected(s.connected);setModel(String(s.model||''));if(s.harness){setHarnessOn(true);const saved=localStorage.getItem('jf-harness-task-id');if(saved){try{const task:HarnessTask=await api('harness/tasks/'+saved);setHarnessTask(task);setBusy(task.status==='running');setStage(task.stage||'');setStream(task.stream||'');}catch{localStorage.removeItem('jf-harness-task-id');}}return;}const stored=readPending();if(s.job?.status!=='running'){if(stored)savePending(null);return;}pending.current=true;setBusy(true);setStage(s.job.stage);setStream(s.job.stream||'');if(!stored||stored.jobId!==s.job.id)return;const parent=stored.parentId?(await loaded).find(p=>p.id===stored.parentId):undefined;if(stored.parentId&&!parent)return;if(parent){setActive(parent);setPrompt(readDraft(parent.id));}submittedProject.current=stored.parentId;setPendingTurn(stored);}).catch(e=>setError(e.message));},[]);
 function rememberFollowUp(next:FollowUp[]){followUpRef.current=next;setFollowUp(next);}
 function restoreStopped(turn:PendingTurn|null){
  const list=followUpRef.current;rememberFollowUp([]);
  const here=list.filter(item=>item.bindToRunning),elsewhere=list.filter(item=>!item.bindToRunning);
  if(elsewhere.length){const text=elsewhere.map(item=>item.prompt).join('\n\n');saveDraft(text,elsewhere[0].parentId);if(!promptRef.current.trim()&&activeRef.current?.id===elsewhere[0].parentId){promptRef.current=text;setPrompt(text);}}
  if(here.length){const text=[turn?.prompt,...here.map(item=>item.prompt)].filter(Boolean).join('\n\n');saveDraft(text,turn?.parentId);if(!detachedRef.current&&!promptRef.current.trim()){promptRef.current=text;setPrompt(text);}return;}
  if(!detachedRef.current&&!promptRef.current.trim()&&turn){promptRef.current=turn.prompt;setPrompt(turn.prompt);saveDraft(turn.prompt,turn.parentId);}
 }
 async function startGeneration(text:string,parentId?:string){
  stopAsked.current=false;pending.current=true;submittedProject.current=parentId;
  const turn:PendingTurn={prompt:text,parentId,at:new Date().toISOString()};
  setPendingTurn(turn);setBusy(true);setStream('');setStage('准备设计资产');setError('');
  try{const job=await api('generate',{prompt:text,parentId});if(stopAsked.current){await api('cancel',{}).catch(()=>{});return;}savePending({...turn,jobId:job.id});}
  catch(e){pending.current=false;setBusy(false);setPendingTurn(null);setError(String(e));if(!promptRef.current.trim()){promptRef.current=text;setPrompt(text);saveDraft(text,parentId);}}
 }
 useEffect(()=>{if(!harnessOn||!harnessTask?.id)return;let disposed=false;let timer=0;const id=harnessTask.id;const tick=async()=>{if(disposed)return;let wait=800;try{const task:HarnessTask=await api('harness/tasks/'+id);if(disposed)return;wait=task.status==='running'?100:800;setHarnessTask(task);setBusy(task.status==='running');setStage(task.stage||'');setStream(task.stream||'');}catch{wait=800;}if(!disposed)timer=window.setTimeout(tick,wait);};timer=window.setTimeout(tick,0);return()=>{disposed=true;window.clearTimeout(timer);};},[harnessOn,harnessTask?.id,harnessTask?.status]);
 useEffect(()=>{if(!harnessOn)return;api('harness/tasks').then(setHarnessList).catch(()=>{});},[harnessOn,harnessTask?.id,harnessTask?.status]);
 useEffect(()=>{api('library').then(setLibrary).catch(()=>{});},[]);
 const artifactStamp=(harnessTask?.artifacts||[]).map(item=>item.name+':'+item.mtime).join('|');
 const previewStamp=previewTurn||artifactStamp;
 useEffect(()=>{
  if(!harnessOn||!harnessTask?.id)return;
  const id=harnessTask.id;
  const turn=previewTurn;
  const listed=turn?harnessVersions.find(item=>item.turnId===turn)?.files:harnessTask.artifacts;
  const names=new Set((listed||[]).map(item=>item.name));
  let cancelled=false;
  const headers={'X-Session-Token':session};
  const query=turn?'?version='+encodeURIComponent(turn):'';
  (async()=>{
   const text=async(name:string)=>{if(!names.has(name))return '';const response=await fetch('/api/harness/tasks/'+id+'/artifacts/'+name+query,{headers});return response.ok?response.text():'';};
   const image=async(name:string)=>{if(!names.has(name))return '';const response=await fetch('/api/harness/tasks/'+id+'/artifacts/'+name+query,{headers});if(!response.ok)return '';return URL.createObjectURL(await response.blob());};
   const [html,code,desktop,mobile]=await Promise.all([text('preview.html'),text('App.tsx'),image('desktop.png'),image('mobile.png')]);
   if(cancelled){[desktop,mobile].filter(Boolean).forEach(url=>URL.revokeObjectURL(url));return;}
   previewUrls.current.forEach(url=>URL.revokeObjectURL(url));
   previewUrls.current=[desktop,mobile].filter(Boolean);
   setHarnessPreview({id,turnId:turn||'',html,code,desktop,mobile});
  })();
  return()=>{cancelled=true;};
 },[harnessOn,harnessTask?.id,previewStamp]);
 useEffect(()=>{if(!busy||harnessOn)return;let disposed=false,polling=false;const timer=setInterval(async()=>{if(polling||continuing.current)return;polling=true;try{const s=await api('status');if(disposed)return;setStage(s.job?.stage||'');setStream(typeof s.job?.stream==='string'?s.job.stream:'');if(s.job?.status!=='running')savePending(null);if(s.job?.status==='done'){const pendingLater=followUpRef.current;const next=pendingLater[0];if(next&&s.job.project){continuing.current=true;rememberFollowUp(pendingLater.slice(1));try{const list:Project[]=await api('projects');const finished=s.job.project as Project;setProjects(list.some(p=>p.id===finished?.id)?list:[finished,...list].filter(Boolean));const parentId=next.bindToRunning?finished.id:next.parentId;const activeNow=activeRef.current;const sameTask=!!next.parentId&&!!activeNow&&(activeNow.id===next.parentId||list.some(p=>p.id===next.parentId&&(p.taskId||p.id)===(activeNow.taskId||activeNow.id)));const stillThere=next.bindToRunning?!detachedRef.current:!next.parentId?!activeNow:sameTask;if(next.bindToRunning&&stillThere){setActive(finished);setTab('preview');}setDetached(!stillThere);const draft=promptRef.current;if(draft.trim()&&stillThere)saveDraft(draft,parentId);setStream('');setError('');setNotice('');await startGeneration(next.prompt,parentId);}catch(e){pending.current=false;setBusy(false);setError(String(e));}finally{continuing.current=false;}return;}const follow=promptRef.current;const stay=!detachedRef.current;pending.current=false;setBusy(false);setStream('');setPendingTurn(null);setDetached(false);setProjects(await api('projects'));if(stay){setActive(s.job.project);setTab('preview');setPrompt(follow);saveDraft(follow,s.job.project.id);if(submittedProject.current!==s.job.project.id)saveDraft('',submittedProject.current);setRuntimeError('');setError('');setNotice('新版本已保存，可预览、检查截图或继续修改。');}else setNotice('生成已完成，可以在任务列表里打开。');}else if(s.job?.status==='cancelled'){const turn=pendingTurnRef.current;pending.current=false;setBusy(false);setStream('');setPendingTurn(null);setDetached(false);restoreStopped(turn);setNotice('已停止生成。需求还在输入框里，可以再试。');}else if(s.job?.status==='error'){const turn=pendingTurnRef.current;pending.current=false;setBusy(false);restoreStopped(turn);setError(s.job.error);}else if(!s.job){pending.current=false;setBusy(false);restoreStopped(pendingTurnRef.current);setPendingTurn(null);setError('服务已重启，任务记录不可用。你的需求草稿仍保留，可以重试。');}}catch(e){if(!disposed)setError('暂时无法读取进度，正在重新连接。需求草稿已保留。');}finally{polling=false;}},400);return()=>{disposed=true;clearInterval(timer);};},[busy,harnessOn]);
 useEffect(()=>{const handler=(e:MessageEvent)=>{if(e.source===document.querySelector('iframe')?.contentWindow&&e.data?.type==='preview-error')setRuntimeError(String(e.data.message));};window.addEventListener('message',handler);return()=>window.removeEventListener('message',handler);},[]);
 async function run(){const text=prompt.trim();if(!text||sending.current)return;if(harnessOn){sending.current=true;const creating=!harnessTask;const folderId=creating?fileIntoRef.current:null;const clientMessageId=harnessSendId.current||crypto.randomUUID();harnessSendId.current=clientMessageId;setBusy(true);setStage('正在建立会话');setError('');try{const task:HarnessTask=await api(harnessTask?'harness/tasks/'+harnessTask.id+'/messages':'harness/tasks',{text,clientMessageId});harnessSendId.current=null;fileIntoRef.current=null;promptRef.current='';setPrompt('');localStorage.setItem('jf-harness-task-id',task.id);setHarnessTask(task);setBusy(task.status==='running');setStage(task.stage||'');setStream(task.stream||'');if(creating&&folderId){try{await changeLibrary({action:'move',ref:'chat:'+task.id,folderId});}catch{/* The conversation is kept even if filing it fails. */}}}catch(e){setBusy(false);setStage('');setError(e instanceof Error?e.message:String(e));}finally{sending.current=false;}return;}if(pending.current){const next:FollowUp={prompt:text,parentId:showPending?undefined:active?.id,bindToRunning:showPending,at:new Date().toISOString()};const current=followUpRef.current;const same=!current.length||(current[0].bindToRunning===next.bindToRunning&&current[0].parentId===next.parentId);rememberFollowUp(same?[...current,next]:[next]);promptRef.current='';setPrompt('');saveDraft('',showPending?pendingTurn?.parentId:active?.id);return;}promptRef.current='';setPrompt('');saveDraft('',active?.id);setDetached(false);setNotice('');await startGeneration(text,active?.id);}
 async function stop(){if(harnessOn&&harnessTask){const task:HarnessTask=await api('harness/tasks/'+harnessTask.id+'/interrupt',{});setHarnessTask(task);setBusy(task.status==='running');setStage(task.stage||'');return;}if(!pending.current)return;stopAsked.current=true;try{await api('cancel',{});}catch{/* The running job may not have been registered yet. */}}
 function interruptHarness(nextId?:string){const leaving=harnessTask;if(!harnessOn||!leaving||leaving.id===nextId||leaving.status!=='running')return;void api('harness/tasks/'+leaving.id+'/interrupt',{}).catch(()=>{});}
 async function changeLibrary(body:Record<string,unknown>){const next:Library=await api('library',body);setLibrary(next);}
 function selectProject(p:Project|null){fileIntoRef.current=null;sidebar.dismiss();if(harnessOn){interruptHarness();setHarnessTask(null);localStorage.removeItem('jf-harness-task-id');setBusy(false);setStage('');setStream('');}const turn=pendingTurnRef.current;if(pending.current&&turn){const group=turn.parentId?groups.find(g=>g.versions.some(v=>v.id===turn.parentId)):null;setDetached(!(turn.parentId&&!!p&&!!group&&taskKey(p)===group.id));}else{setDetached(false);setPendingTurn(null);if(!harnessOn)setStream('');}setActive(p);if(!p)setFocused(false);setPrompt(readDraft(p?.id));setRuntimeError('');setError('');setNotice('');setTab('preview');}
 function openRunning(){const turn=pendingTurnRef.current;if(!turn)return;setDetached(false);setTab('preview');setRuntimeError('');setError('');setNotice('');if(turn.parentId){const parent=projects.find(p=>p.id===turn.parentId);if(parent){setActive(parent);setPrompt(readDraft(parent.id));}}else{setActive(null);setFocused(false);setPrompt(readDraft());}}
 async function removeTask(ref:string){
   const id=ref.replace(/^(chat|task):/,'');
   if(ref.startsWith('task:')){
     await api('projects/'+id,undefined,'DELETE');
     // Drop every version file of that task and leave the view if it was open.
     if(active&&taskKey(active)===id)selectProject(null);
     setProjects(current=>current.filter(project=>taskKey(project)!==id));
     return;
   }
   await api('harness/tasks/'+id,undefined,'DELETE');
   if(harnessTask?.id===id){selectProject(null);}
   setHarnessList(current=>current.filter(task=>task.id!==id));
 }
 async function download(){if(!active||exporting)return;setExporting(true);try{const r=await fetch('/api/export/'+active.id,{headers:{'X-Session-Token':session}});if(!r.ok)throw Error('导出失败，请重试');const a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download='jf-'+active.id+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);Toast.success('源码、检查报告和截图已导出');}catch(e){setError(String(e));}finally{setExporting(false);}}
 function tabKey(e:React.KeyboardEvent,index:number){const next=e.key==='ArrowRight'?(index+1)%tabs.length:e.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:-1;if(next<0)return;e.preventDefault();setTab(tabs[next][0]);document.getElementById('tab-'+tabs[next][0])?.focus();}
 return <div className={"shell "+(sidebar.collapsed?"sidebar-collapsed ":"")+(sidebar.peeking?"sidebar-peeking ":"")+(isHome?"immersive-home ":"studio-workspace ")+(focused&&active&&!isSection?"preview-focused":"")}>
  <nav className="primary-nav" aria-label="主导航"><Tooltip content="首页与任务" motion={false} position="right"><Button variant="bare" ref={sidebar.trigger} className="rail-home" aria-label="首页与任务" aria-expanded={sidebar.visible} aria-controls="start-task-sidebar" data-sidebar-trigger onPointerEnter={sidebar.enter} onPointerLeave={sidebar.leave} onKeyDown={e=>{if(e.key==='ArrowRight'){e.preventDefault();sidebar.reveal();requestAnimationFrame(()=>searchButton.current?.focus());}if(e.key==='Escape')sidebar.dismiss(true);}} onClick={()=>{selectProject(null);sidebar.reveal();}}><HugeiconsIcon icon={Home01Icon} strokeWidth={1.5} aria-hidden="true"/></Button></Tooltip><span className="rail-divider" aria-hidden="true"/>{[{id:'projects',label:'项目',icon:<HugeiconsIcon icon={Folder01Icon} strokeWidth={1.5} aria-hidden="true"/>},{id:'systems',label:'设计规范',icon:<HugeiconsIcon icon={Book02Icon} strokeWidth={1.5} aria-hidden="true"/>},{id:'skills',label:'Skill',icon:<HugeiconsIcon icon={GridIcon} strokeWidth={1.5} aria-hidden="true"/>},{id:'settings',label:'设置',icon:<HugeiconsIcon icon={Settings02Icon} strokeWidth={1.5} aria-hidden="true"/>,className:'rail-settings'}].map(item=><Tooltip key={item.id} content={item.label} position="right" motion={false} closeOnEsc><Button variant="bare" className={item.className} aria-label={item.label} aria-current={tab===item.id?'page':undefined} onClick={()=>{sidebar.dismiss();setTab(item.id);}}>{item.icon}</Button></Tooltip>)}</nav>
  {sidebar.collapsed&&<button className="sidebar-hover-edge" aria-label="打开任务侧栏" aria-expanded={sidebar.visible} aria-controls="start-task-sidebar" data-sidebar-trigger onPointerEnter={sidebar.enter} onPointerLeave={sidebar.leave} onClick={sidebar.reveal} onKeyDown={e=>{if(e.key==='Escape')sidebar.dismiss(true);}}/>}
  {sidebar.visible&&<button className="sidebar-scrim" aria-label="关闭任务侧栏" onClick={()=>sidebar.collapsed?sidebar.dismiss(true):sidebar.collapse()}/>}
  <aside ref={sidebar.panel} id="start-task-sidebar" className="sidebar" aria-label="任务侧栏" hidden={!sidebar.visible} onPointerEnter={sidebar.enter} onPointerLeave={sidebar.leave} onFocusCapture={sidebar.cancelTimers} onBlurCapture={sidebar.blur} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(searchOpen){setSearchOpen(false);setSearch('');searchButton.current?.focus();}else if(sidebar.collapsed)sidebar.dismiss(true);else sidebar.collapse();}}}>
   <div className="sidebar-heading"><div className="brand"><img className="brand-logo" src="/jf-studio-logo.svg" alt=""/>Start</div><div className="sidebar-heading-actions"><Button variant="bare" ref={searchButton} className="sidebar-icon" aria-label="搜索任务" title="搜索任务" aria-expanded={searchOpen} aria-controls="sidebar-history-search" onClick={toggleSearch}><HugeiconsIcon icon={Search01Icon} strokeWidth={1.5} aria-hidden="true"/></Button><Button variant="bare" className="sidebar-icon" aria-label={sidebar.collapsed?'固定任务侧栏':'收起任务侧栏'} title={sidebar.collapsed?'固定任务侧栏':'收起任务侧栏'} aria-pressed={!sidebar.collapsed} onClick={()=>sidebar.collapsed?sidebar.pin():sidebar.collapse()}><HugeiconsIcon icon={SidebarLeftIcon} strokeWidth={1.5} aria-hidden="true"/></Button></div></div>
   <Button variant="bare" className="sidebar-new" onClick={()=>{selectProject(null);focusPrompt();}}><HugeiconsIcon icon={PlusSignIcon} strokeWidth={1.5} aria-hidden="true"/><span>新建任务</span></Button>
   <label id="sidebar-history-search" className="history-search" hidden={!searchOpen}>搜索历史<SearchField label="搜索任务历史" placeholder="按标题或需求搜索" value={search} onChange={setSearch}/></label>
   <SidebarTasks folders={library.folders} placements={library.placements} items={sidebarItems} query={search} onCreate={(name,description)=>changeLibrary({action:'create',name,description})} onRename={(id,name)=>changeLibrary({action:'rename',id,name})} onDelete={id=>changeLibrary({action:'delete',id})} onMove={(ref,folderId)=>changeLibrary({action:'move',ref,folderId})} onRemoveTask={removeTask}>{busy&&!harnessOn&&<button type="button" className="running-task" onClick={openRunning}><span className="dot"/> {pendingTurn&&!pendingTurn.parentId?'正在生成新任务':'正在生成'} · 返回查看</button>}</SidebarTasks>
   <div className="sidebar-bottom"><div className="user"><span>个</span>个人工作空间 <small>本机</small></div></div>
  </aside>
  <main>{!isHome&&<header><Breadcrumb className="breadcrumb" items={trail}/><div>{active&&!isSection&&<Button size="sm" aria-pressed={focused} onClick={()=>setFocused(v=>!v)}>{focused?'返回对话':'专注预览'}</Button>}</div></header>}
   <div className="mobile-projects"><Picker label="选择任务" value={active?taskKey(active):""} onChange={value=>selectProject(groups.find(g=>g.id===value)?.latest||null)} options={[{value:'',label:'新建任务'},...groups.map(g=>({value:g.id,label:g.title+(g.legacy?' · 历史记录':'')}))]}/><Button size="sm" onClick={()=>{selectProject(null);focusPrompt();}}>＋ 新建任务</Button></div><div className={"workspace "+(isHome?"home-workspace":isSection?"information-workspace":"task-workspace")+(conversationOnly?" conversation-only":"")} tabIndex={isHome?0:undefined} role="region" aria-label={isHome?"开始新任务":"当前任务工作区"}>{isHome&&<GravityVisual/>}<section className="conversation" tabIndex={isHome?undefined:0} aria-label="任务对话">{!hasTask&&<h1><span className="welcome-title">让想法，自成宇宙。</span><span className="welcome-subtitle">描述你想要的页面，开始下一次创造。</span></h1>}
    {hasTask&&<div className="conversation-heading"><div><span className="conversation-kicker">设计对话</span><h1 title={taskTitle}>{taskTitle}</h1></div>{active&&<Disclosure key={taskKey(active)} className="task-details" label="版本与任务信息"><div className="version-bar"><label htmlFor="version-select">查看版本</label><Picker id="version-select" label="查看版本" value={active.id} onChange={value=>selectProject(projects.find(p=>p.id===value)||null)} options={(currentTask?.versions||[active]).map((p,i,all)=>({value:p.id,label:(p.taskId?'版本 '+(all.length-i):'原始记录')+' · '+new Date(p.updatedAt).toLocaleString('zh-CN')}))}/><small>{currentTask?.legacy?'旧记录没有任务关联，独立保留。':'每次生成保留独立版本，可从任一版本继续修改。'}</small></div><p>设计上下文 · JF Matrix / Semi Design</p></Disclosure>}</div>}
    {hasTask&&<div ref={feed} className={'conversation-feed'+(harnessTask?' is-chat':'')} role="region" aria-label="需求与结果记录" tabIndex={0} key={harnessTask?.id||active?.id||'pending'}><ChatThread>{harnessGroups.map((group,index)=>{const reply=group.turnId?harnessTask?.replies?.[group.turnId]||'':'';const live=!!harnessTask&&harnessTask.activeTurnId===group.turnId&&harnessTask.status==='running';const steps=(group.turnId&&harnessTask?.tools?.[group.turnId])||[];const last=index===harnessGroups.length-1;const note=last&&!live&&!reply?harnessTask?.incompleteReason:'';const version=group.turnId?harnessVersions.find(item=>item.turnId===group.turnId):undefined;const ownFiles=version?.files||(liveProducing&&group.turnId===harnessTask?.activeTurnId?harnessTask?.artifacts||[]:[]);const files:ChatFile[]=ownFiles.map(item=>({name:item.name,meta:fileSize(item.bytes),current:previewOpen&&tab===artifactTabs[item.name]&&(version?version.turnId:null)===shownTurn,onOpen:()=>{setPreviewTurn(version?version.turnId:null);setPreviewOpen(true);setTab(artifactTabs[item.name]||'preview');}}));return <ChatTurn key={group.turnId||group.users[0].id}>{group.users.map(message=><ChatUser key={message.id} time={message.at?new Date(message.at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):undefined}>{message.text}</ChatUser>)}{(reply||live||steps.length>0||!!note||files.length>0)&&<ChatReply label="Start" meta={live?(harnessTask?.stage||'正在回复'):undefined}>{steps.length>0&&<ThoughtChain defaultOpen={live} header={steps.length+' 次工具调用'} steps={steps.map(step=>toolView(step,live))}/>}{reply?<LiveText text={reply} streaming={live}/>:live?<ThinkingStatus label="正在回复…"/>:note?<p className="ui-chat-text">{note}</p>:null}{files.length>0&&<FileChips label={version?'版本 '+(harnessVersions.indexOf(version)+1):'本轮产物'} files={files}/>}</ChatReply>}</ChatTurn>;})}{visibleVersions.map(p=><ChatTurn key={p.id}><ChatUser time={new Date(p.updatedAt).toLocaleString('zh-CN')}>{p.prompt}</ChatUser><ChatReply label="Start" meta={p.taskId?'版本 '+(conversationVersions.findIndex(v=>v.id===p.id)+1):'历史结果'}><p className="ui-chat-text">{p.summary}</p><div className="result-status"><i className="dot"/>构建已通过</div>{p.assumptions.length>0&&<Disclosure label={'需要留意的假设 · '+p.assumptions.length}><ul>{p.assumptions.map((a,j)=><li key={j}>{a}</li>)}</ul></Disclosure>}<button className="version-link" onClick={()=>{selectProject(p);setTab('preview');}}>{p.id===active?.id?'正在预览此版本':'查看此版本'} <span aria-hidden="true">↗</span></button></ChatReply></ChatTurn>)}{showPending&&pendingTurn&&<ChatTurn><ChatUser time={new Date(pendingTurn.at).toLocaleString('zh-CN')}>{pendingTurn.prompt}</ChatUser><ChatReply label="Start" meta={busy?'生成中':'未完成'}>{busy?<div className="agent-thinking" role="status" aria-live="polite" aria-atomic="true"><ThinkingStatus label="思考中…"/><div className="progress"><div>{stage}<small>生成 → 类型与构建 → 双尺寸截图检查</small></div></div></div>:<p className="ui-chat-text">这次生成没有完成，没有保存新版本。需求已放回输入框，可以修改后重试。</p>}{stream&&<pre ref={streamBox} className="agent-stream" aria-label="模型输出">{stream.length>8000?'…\n'+stream.slice(-8000):stream}</pre>}</ChatReply></ChatTurn>}{showPending&&followUp.filter(item=>item.bindToRunning).map((item,index)=><ChatTurn key={item.at+index}><ChatUser time={new Date(item.at).toLocaleString('zh-CN')}>{item.prompt}</ChatUser></ChatTurn>)}</ChatThread></div>}
    {isHome&&<StartHomeFollow groups={groups} disabled={false} onChoose={text=>{editPrompt(text);focusPrompt();}} onOpen={group=>selectProject(group.latest)} onAll={()=>setTab('projects')}/>}
    <div className="composer-dock"><StartComposer value={prompt} busy={busy} connected={connected} placeholder={busy?(showPending?'写下下一句并发送':'正在生成其他任务，你可以先写在这里'):isHome?undefined:hasTask?'继续描述你想调整的地方…':undefined} submitLabel={busy?'正在生成':active?'生成修改版本':'开始生成'} specLabel="JF Matrix" onChange={editPrompt} onSubmit={()=>void run()} onStop={()=>void stop()} onCatalog={()=>setTab('systems')} onSpec={()=>setTab('systems')} onProjects={()=>setTab('projects')} onHistory={openHistory}/>
    <p id="prompt-help" className="footnote">{__START_DEMO__?'演示页面只展示界面，不能调用本机 Agent。':'⌘ / Ctrl + Enter 生成 · 草稿自动保存在本机'}</p>
    <div className="progress-slot" role="status" aria-live="polite" aria-atomic="true">{busy&&!showPending&&!harnessOn?<div className="agent-thinking"><ThinkingStatus label="思考中…"/><div className="progress"><div>{stage}<small>生成仍在进行，可以从左侧返回查看</small></div></div></div>:notice?<p className="completion-notice">{notice}</p>:null}</div>
    {error&&<div role="alert" className="error">{error}{!busy&&<Button size="sm" onClick={run} disabled={!prompt.trim()}>使用保留的需求重试</Button>}</div>}
    </div></section>
   <section className="canvas">{isSection&&<div className={'section-page'+(tab==='projects'?' start-projects-page':'')+(tab==='systems'?' start-systems-page':'')}>{tab==='projects'?<StartProjects groups={groups} chats={(harnessOn?harnessList:[]).map(task=>({id:task.id,title:(task.messages[0]?.text||'未命名对话').slice(0,24),text:task.messages[0]?.text||'',at:task.messages[0]?.at||''}))} busy={busy} activeId={active?taskKey(active):undefined} folders={library.folders} placements={library.placements} openId={projectsFolderId} onOpenChange={setProjectsFolderId} onOpen={selectProject} onOpenChat={id=>{const task=harnessList.find(item=>item.id===id);if(task)openHarnessTask(task);}} onNew={folderId=>{selectProject(null);fileIntoRef.current=folderId;requestAnimationFrame(focusPrompt);}} onCreateFolder={(name,description)=>changeLibrary({action:'create',name,description})} onRenameFolder={(id,name)=>changeLibrary({action:'rename',id,name})} onDeleteFolder={id=>changeLibrary({action:'delete',id})} onMove={(ref,folderId)=>changeLibrary({action:'move',ref,folderId})} onRemoveTask={removeTask}/>:tab==='systems'?<StartSystems load={loadCatalog}/>:tab==='settings'?<><h1>设置</h1><h2>生成模型</h2><p>{model?model+' · 通过本机 Codex CLI 调用':'正在读取…'}</p><p className="muted">模型在启动服务前由 AGENT_MODEL 环境变量指定，界面内暂不支持切换。</p><h2>模型连接</h2><p>{!model?'正在读取连接状态…':connected?'Codex CLI 已登录。':'未检测到 Codex 登录。'}</p>{!!model&&!connected&&<p className="muted">在项目目录运行 <code>./node_modules/.bin/codex login</code> 后刷新页面。</p>}<h2>本机数据</h2><p>{groups.length} 个任务、{projects.length} 个版本保存在本机 data/ 目录，不随源码同步，需要单独备份。</p><h2>已接入设计资产</h2><p>JF Matrix · 506 个变量 · 8 个集合</p><p>Semi Design · 38 个组件家族映射</p><Button onClick={()=>setTab('systems')}>查看设计规范</Button><p className="muted">资料上传、文件管理与检索尚未接入。</p></>:<><h1>Skill</h1><h2>尚未接入</h2><p>工作台尚未提供 Skill 的安装、管理或执行接口。</p><p>本次开发使用的本机技能，不代表已安装为此应用的能力。</p></>}</div>}<div className="toolbar"><div role="tablist" aria-label="工作区视图">{tabs.map(([id,label],i)=><Button variant="bare" key={id} id={'tab-'+id} role="tab" aria-selected={tab===id} aria-controls={'panel-'+id} tabIndex={tab===id?0:-1} className={tab===id?'active':''} onKeyDown={e=>tabKey(e,i)} onClick={()=>setTab(id)}>{label}</Button>)}</div><div role="group" aria-label="预览尺寸"><Button variant="bare" aria-pressed={!mobile} className={!mobile?'active':''} onClick={()=>setMobile(false)}>桌面</Button><Button variant="bare" aria-pressed={mobile} className={mobile?'active':''} onClick={()=>setMobile(true)}>手机</Button></div>{previewOpen&&viewingNumber>0&&previewTurn!==harnessVersions.at(-1)?.turnId&&<Button variant="bare" onClick={()=>setPreviewTurn(null)}>{'版本 '+viewingNumber+' · 查看最新'}</Button>}{previewOpen&&<Button variant="bare" onClick={()=>setPreviewOpen(false)}>关闭预览</Button>}{active&&!isSection&&<Button size="sm" disabled={exporting} loading={exporting} onClick={download}>{exporting?'正在打包':'导出源码 ↓'}</Button>}</div>
    {!isSection&&currentTask&&<div className="version-strip" role="list" aria-label="版本">{currentTask.versions.map((version,index,all)=>{const shot=version.inspection?.screenshots.desktop;const label=version.taskId?'版本 '+(all.length-index):'原始记录';return <button key={version.id} type="button" role="listitem" className="version-thumb" aria-current={active?.id===version.id?'true':undefined} title={new Date(version.updatedAt).toLocaleString('zh-CN')} onClick={()=>selectProject(version)}><span className="version-thumb-shot">{shot?<img alt="" src={'data:image/png;base64,'+shot}/>:<span>无截图</span>}</span><span>{label}</span></button>;})}</div>}
    {runtimeError&&<div className="error" role="alert">运行错误：{runtimeError}<Button disabled={busy} onClick={()=>{editPrompt('请修复预览运行错误：'+runtimeError);focusPrompt();}}>带入修复需求</Button></div>}
    <div id="panel-preview" role="tabpanel" aria-labelledby="tab-preview" hidden={tab!=='preview'} className="content-panel preview-panel">{preview?.html?<div className="frame-area"><iframe title={viewingNumber?'生成页面预览，版本 '+viewingNumber:'生成页面预览'} sandbox="allow-scripts" style={{width:mobile?390:'100%'}} srcDoc={preview.html}/></div>:harnessTask?<div className="blank">{busy&&!viewingNumber&&<ThinkingMark label="正在生成页面"/>}<h2>{viewingNumber?'版本 '+viewingNumber:busy?'正在生成页面':'这一轮还没有页面'}</h2><p>{viewingNumber?(preview?'这一版没有预览页面':'正在读取这一版的预览'):busy?stage+' · 页面写入任务目录后会显示在这里':'生成或修改界面后，预览会显示在这里'}</p></div>:active?<div className="frame-area"><iframe title="生成页面预览" sandbox="allow-scripts" style={{width:mobile?390:'100%'}} srcDoc={active.html}/></div>:showPending?<div className="blank">{busy&&<ThinkingMark label="正在生成页面"/>}<h2>{busy?'正在生成页面':'这次生成没有完成'}</h2><p>{busy?stage+' · 完成后预览会显示在这里':'修改需求后可以重试'}</p></div>:<div className="blank"><span className="canvas-kicker">YOUR NEXT IDEA, MADE REAL</span><h2>你的下一个界面，从这里开始</h2><p>在左侧描述需求，生成的 React 页面将显示在这里</p><div className="steps"><span><b>01</b> 需求拆解</span><span><b>02</b> 组件生成</span><span><b>03</b> 构建检查</span></div></div>}</div>
    <div id="panel-code" role="tabpanel" aria-labelledby="tab-code" hidden={tab!=='code'} className="content-panel"><CodeView code={harnessTask?(preview?.code||''):(active?.code||'')} enabled={tab==='code'} placeholder={harnessTask?'生成页面后，这里会显示任务目录里的 App.tsx。':'生成页面后，这里会显示真实源码。'}/></div>
    <div id="panel-checks" role="tabpanel" aria-labelledby="tab-checks" hidden={tab!=='checks'} className="content-panel">{harnessTask?<div className="review-panel"><h3>任务目录里的检查截图</h3><p>截图来自这次会话的浏览器检查。没有截图时，表示检查还没完成或已被停止。</p>{preview?.desktop&&<article><h4>桌面</h4><img alt="桌面自动截图" src={preview.desktop}/></article>}{preview?.mobile&&<article><h4>手机</h4><img alt="手机自动截图" src={preview.mobile}/></article>}{!preview?.desktop&&!preview?.mobile&&<p>这一轮还没有截图。</p>}</div>:<Checks inspection={active?.inspection} evidence={active?.designEvidence}/>}</div>
    <div id="panel-catalog" role="tabpanel" aria-labelledby="tab-catalog" hidden={tab!=='catalog'} className="content-panel"><Catalog load={loadCatalog}/></div>
    <footer><span><i className="dot"/> {preview?.html||active?'真实 React + Semi 预览':showPending&&busy?'正在生成新页面':'等待新的设计想法'}</span><span>沙箱预览 · 外部请求受限</span></footer>
   </section></div>
  </main>
 </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
