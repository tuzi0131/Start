import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {startAppServer} from './codex-app-server.mjs';

const model=()=>process.env.AGENT_MODEL||'gpt-6-astra';
const instructions=`你是 Start 的 B 端设计对话代理。普通讨论直接回答，不要为了回答而生成页面。
只有用户明确要求生成或修改界面时，才使用 design_tools。先 lookup_component 读取 Semi 的公开类型，再用 compile_design 和 typecheck_design。类型或编译失败时，只根据工具返回的错误修改，然后再次检查，最多 2 次。需要预览证据时调用 inspect_preview。
不要使用 shell，不要读取工作区以外的文件，不要索取公司组件原始说明。任务产物只能写进工具给出的任务目录。`;

const safeId=/^[A-Za-z0-9_-]{1,80}$/;
export function retryableOpen(start){
  let pending=null;
  const open=()=>{
    if(pending)return pending;
    const current=Promise.resolve().then(start).catch(error=>{if(pending===current)pending=null;throw error;});
    pending=current;
    return current;
  };
  open.current=()=>pending;
  return open;
}
function taskDirective(id){return '任务 id 是 '+id+'。compile_design、typecheck_design、inspect_preview 的 taskId 必须使用这个值。';}
const artifactNames=['preview.html','App.tsx','desktop.png','mobile.png'];
const artifactTypes={'preview.html':'text/html; charset=utf-8','App.tsx':'text/plain; charset=utf-8','desktop.png':'image/png','mobile.png':'image/png'};
const producingTools=new Set(['compile_design','typecheck_design','inspect_preview']);
function producingTurn(task,turnId){return (task.tools?.[turnId]||[]).some(step=>producingTools.has(step.tool)&&!step.failed&&step.status!=='inProgress');}
function latestProducingTurn(task){
  const ids=[];
  for(const message of task.messages||[])if(message.turnId&&!ids.includes(message.turnId))ids.push(message.turnId);
  for(const id of Object.keys(task.tools||{}))if(!ids.includes(id))ids.push(id);
  for(let index=ids.length-1;index>=0;index-=1)if(producingTurn(task,ids[index]))return ids[index];
  return null;
}
function toolStep(item,fallbackStatus){
  const detail=item.error?.message||(Array.isArray(item.result?.content)?item.result.content.map(part=>part.text||'').join(' '):'');
  const args=typeof item.arguments==='string'?(()=>{try{return JSON.parse(item.arguments);}catch{return {};}})():item.arguments||{};
  return {id:item.id,tool:item.tool||item.name||item.server||'tool',subject:typeof args.name==='string'?args.name.slice(0,60):'',status:item.status||fallbackStatus,failed:!!item.error||item.result?.isError===true||item.status==='failed',detail:detail?String(detail).slice(0,500):''};
}
function upsertTool(task,turnId,step){
  if(!turnId||!step.id)return;
  task.tools=task.tools||{};
  const list=task.tools[turnId]||(task.tools[turnId]=[]);
  const index=list.findIndex(item=>item.id===step.id);
  if(index<0)list.push(step);else list[index]={...list[index],...step,detail:step.detail||list[index].detail};
  if(list.length>40)list.splice(0,list.length-40);
}
const publicTask=(task)=>({id:task.id,threadId:task.threadId,status:task.status,stage:task.stage,activeTurnId:task.activeTurnId,stream:task.stream,replies:task.replies||{},tools:task.tools||{},versions:(task.versions||[]).map(item=>({turnId:item.turnId,at:item.at,files:item.files||[]})),messages:task.messages,events:task.events.slice(-80),artifacts:[],incompleteReason:task.incompleteReason||'',recoveredTurns:task.recoveredTurns||[]});

function emptyTask(id,threadId){
  return {id,threadId,status:'idle',stage:'会话已建立',activeTurnId:null,stream:'',replies:{},repliesReady:false,tools:{},toolsReady:false,versions:[],versionsReady:false,messages:[],events:[],artifacts:[],incompleteReason:'',recoveredTurns:[],interruptRequested:false};
}

export async function openHarness({dir,codexArgs=[],env,bin}={}){
  const root=path.resolve(dir||process.env.START_HARNESS_DIR||path.resolve('data/harness'));
  await fs.mkdir(path.join(root,'tasks'),{recursive:true});
  await fs.mkdir(path.join(root,'abort'),{recursive:true});
  const mcp=path.resolve('server/design-tools-mcp.mjs');
  const server=startAppServer(codexArgs.length?codexArgs:[
    '-c',`mcp_servers.design_tools.command=${JSON.stringify(process.execPath)}`,
    '-c',`mcp_servers.design_tools.args=${JSON.stringify([mcp,root])}`,
    '-c','mcp_servers.design_tools.required=true',
    '-c','mcp_servers.design_tools.default_tools_approval_mode="approve"'
  ],env,bin);
  try{return await attach(server);}catch(error){try{server.close();}catch{/* The child has already exited. */}throw error;}
  async function attach(server){
  const fileOf=(id)=>path.join(root,'tasks',id+'.json');
  async function snapshotVersion(task,turnId){
    if(!turnId||!safeId.test(turnId)||(task.versions||[]).some(item=>item.turnId===turnId&&item.files?.length))return;
    const source=path.join(root,'tasks',task.id);
    const dest=path.join(source,'versions',turnId);
    const files=[];
    for(const name of artifactNames){
      try{
        const stat=await fs.lstat(path.join(source,name));
        if(!stat.isFile())continue;
        await fs.mkdir(dest,{recursive:true});
        await fs.copyFile(path.join(source,name),path.join(dest,name));
        const copied=await fs.stat(path.join(dest,name));
        files.push({name,bytes:copied.size,mtime:copied.mtimeMs});
      }catch{/* This turn did not leave that file. */}
    }
    if(!files.length)return;
    const previous=(task.versions||[]).at(-1);
    if(previous&&previous.files?.length===files.length&&files.every(file=>previous.files.some(item=>item.name===file.name&&item.bytes===file.bytes))){
      let identical=true;
      for(const file of files){
        try{
          const [next,prior]=await Promise.all([fs.readFile(path.join(dest,file.name)),fs.readFile(path.join(source,'versions',previous.turnId,file.name))]);
          if(!next.equals(prior)){identical=false;break;}
        }catch{identical=false;break;}
      }
      if(identical){await fs.rm(dest,{recursive:true,force:true});return;}
    }
    task.versions=task.versions||[];
    const at=new Date().toISOString();
    const existing=task.versions.find(item=>item.turnId===turnId);
    if(existing){existing.at=at;existing.files=files;}else task.versions.push({turnId,at,files});
  }
  async function read(id){
    if(!safeId.test(id||''))throw Error('无效的任务');
    return JSON.parse(await fs.readFile(fileOf(id),'utf8'));
  }
  async function write(task){await fs.writeFile(fileOf(task.id),JSON.stringify(task));}
  function remember(task,event){task.events.push({at:new Date().toISOString(),...event});if(task.events.length>200)task.events.splice(0,task.events.length-200);}
  server.notify(message=>{
    const params=message.params||{};
    const threadId=params.threadId||params.turn?.threadId||params.item?.threadId||params.thread?.id;
    applyNotification(threadId,message).catch(()=>{});
  });
  const threads=new Map();
  const tails=new Map();
  function locked(id,work){const previous=tails.get(id)||Promise.resolve();const current=previous.catch(()=>{}).then(work);tails.set(id,current);return current;}
  async function applyNotification(threadId,message){
    if(!threadId)return;
    const id=threads.get(threadId);
    if(!id)return;
    await locked(id,()=>applyLocked(id,message));
  }
  async function applyLocked(id,message){
    const task=await read(id);
    const params=message.params||{};
    if(message.method==='item/agentMessage/delta'){
      const delta=params.delta||'';
      task.stream=(task.stream+delta).slice(-24000);
      if(params.turnId){task.replies=task.replies||{};task.replies[params.turnId]=((task.replies[params.turnId]||'')+delta).slice(-24000);}
    }
    if(message.method==='turn/started'){task.activeTurnId=params.turn?.id||task.activeTurnId;task.status='running';task.stage='正在执行';}
    if(message.method==='turn/completed'){
      const turnId=params.turn?.id;
      const status=params.turn?.status;
      if(turnId&&task.activeTurnId===turnId)task.activeTurnId=null;
      if(!task.activeTurnId){
        task.status=status==='interrupted'?'interrupted':status==='failed'?'failed':'completed';
        task.stage=task.status==='interrupted'?'底座已确认停止':task.status==='failed'?'执行失败':'这一轮已完成';
        if(status==='failed')task.incompleteReason=params.turn?.error?.message||'这一轮失败';
      }
      if(status==='completed'&&turnId&&producingTurn(task,turnId))await snapshotVersion(task,turnId);
      remember(task,{type:'turn/completed',turnId,status});
    }
    if(message.method==='item/started'||message.method==='item/completed'){
      const item=params.item||{};
      const resultText=item.error?.message||(Array.isArray(item.result?.content)?item.result.content.map(part=>part.text||'').join(' '):'');
      remember(task,{type:message.method,turnId:params.turnId,itemType:item.type,itemId:item.id,tool:item.tool||item.name||item.server,status:item.status,error:resultText?String(resultText).slice(0,500):undefined});
      if(item.type==='mcpToolCall')upsertTool(task,params.turnId,toolStep(item,message.method==='item/completed'?'completed':'inProgress'));
      if(item.type==='mcpToolCall'||/tool/i.test(item.type||''))task.stage=message.method==='item/completed'?'已收到工具结果':'正在调用工具';
    }
    await write(task);
  }
  await server.request('initialize',{clientInfo:{name:'start',title:'Start',version:'1.0.0'}});
  server.notifyMessage('initialized',{});

  async function recover(){
    const names=(await fs.readdir(path.join(root,'tasks'))).filter(name=>name.endsWith('.json'));
    for(const name of names){
      const task=JSON.parse(await fs.readFile(path.join(root,'tasks',name),'utf8'));
      threads.set(task.threadId,task.id);
      if(task.status!=='running')continue;
      try{
        const resumed=await server.request('thread/resume',{threadId:task.threadId,excludeTurns:true});
        const page=await server.request('thread/turns/list',{threadId:task.threadId,limit:20,sortDirection:'desc',itemsView:'summary'});
        task.recoveredTurns=(page.turns||page.data||[]).map(turn=>turn.id).filter(Boolean);
        const live=resumed.thread?.status==='running'||Boolean(resumed.thread?.activeTurn);
        if(!live){
          task.status='incomplete';
          task.activeTurnId=null;
          task.incompleteReason='服务重启时没有确认仍在执行的轮次，不能从工具调用中间恢复。可以安全重试。';
          task.stage='未完成，需要重试';
        }
      }catch(error){
        task.status='incomplete';
        task.activeTurnId=null;
        task.incompleteReason='恢复会话失败：'+String(error.message||error).slice(0,500);
      }
      remember(task,{type:'recovered',status:task.status});
      await write(task);
    }
  }
  await recover();

  function inactive(error){return error?.code===-32600||/active turn|expectedTurnId|no active/i.test(String(error?.message||''));}
  async function createTask(){
    const id=crypto.randomUUID();
    const started=await server.request('thread/start',{model:model(),cwd:root,approvalPolicy:'never',sandbox:'read-only',developerInstructions:instructions+'\n'+taskDirective(id),serviceName:'start',ephemeral:false});
    const threadId=started.thread?.id;
    if(!threadId)throw Error('App Server 没有返回会话 id');
    const task=emptyTask(id,threadId);
    threads.set(threadId,id);
    remember(task,{type:'thread/start',threadId});
    await write(task);
    return task;
  }
  async function send(id,text,clientMessageId){return locked(id,()=>sendLocked(id,text,clientMessageId));}
  async function sendLocked(id,text,clientMessageId){
    const body=String(text||'').trim();
    if(!body||body.length>12000)throw Error('需求须为 1–12000 字');
    const key=clientMessageId||crypto.randomUUID();
    const task=await read(id);
    let message=task.messages.find(item=>item.clientMessageId===key);
    if(message?.turnId)return task;
    if(!message){
      message={id:crypto.randomUUID(),clientMessageId:key,role:'user',text:body,turnId:null,disposition:null,at:new Date().toISOString()};
      task.messages.push(message);
    }else message.text=body;
    await write(task);
    const input=[{type:'text',text:body+'\n\n'+taskDirective(task.id)}];
    if(task.activeTurnId){
      try{
        const steered=await server.request('turn/steer',{threadId:task.threadId,expectedTurnId:task.activeTurnId,input,clientUserMessageId:key});
        message.turnId=steered.turnId;
        message.disposition='steered';
        remember(task,{type:'turn/steer',turnId:steered.turnId,clientMessageId:key});
        await write(task);
        return task;
      }catch(error){
        if(!inactive(error))throw error;
        message.disposition='steer-missed';
        remember(task,{type:'turn/steer-missed',clientMessageId:key});
      }
    }
    const started=await server.request('turn/start',{threadId:task.threadId,input,clientUserMessageId:key});
    const turnId=started.turn?.id;
    if(!turnId)throw Error('App Server 没有返回轮次 id');
    task.activeTurnId=turnId;
    task.status='running';
    task.stage='正在执行';
    message.turnId=turnId;
    message.disposition=message.disposition==='steer-missed'?'next-turn':'new-turn';
    remember(task,{type:'turn/start',turnId,clientMessageId:key,disposition:message.disposition});
    await write(task);
    return task;
  }
  async function interrupt(id){return locked(id,()=>interruptLocked(id));}
  async function interruptLocked(id){
    const task=await read(id);
    await fs.mkdir(path.join(root,'abort'),{recursive:true});
    await fs.writeFile(path.join(root,'abort',id),'1');
    if(!task.activeTurnId){task.interruptRequested=true;remember(task,{type:'interrupt-without-turn'});await write(task);return task;}
    await server.request('turn/interrupt',{threadId:task.threadId,turnId:task.activeTurnId});
    task.interruptRequested=true;
    remember(task,{type:'turn/interrupt',turnId:task.activeTurnId});
    await write(task);
    return task;
  }
  async function list(){
    const names=(await fs.readdir(path.join(root,'tasks'))).filter(name=>name.endsWith('.json'));
    const tasks=await Promise.all(names.map(async name=>JSON.parse(await fs.readFile(path.join(root,'tasks',name),'utf8'))));
    return tasks.sort((a,b)=>String(b.events.at(-1)?.at||'').localeCompare(String(a.events.at(-1)?.at||'')));
  }
  /** Removes one conversation and everything it left on disk. Refuses while it runs. */
  async function remove(id){
    if(!safeId.test(id||''))throw Error('无效的任务');
    let task;
    try{task=await read(id);}catch{throw Error('任务不存在或已被删除');}
    if(task.status==='running')throw Error('任务正在生成，先停止再删除');
    threads.delete(task.threadId);
    await fs.rm(fileOf(id),{force:true});
    await fs.rm(path.join(root,'tasks',id),{recursive:true,force:true});
    return {id};
  }
  async function artifacts(id){
    if(!safeId.test(id||''))throw Error('无效的任务');
    const dir=path.join(root,'tasks',id);
    const found=[];
    for(const name of artifactNames){
      const file=path.join(dir,name);
      try{
        const stat=await fs.lstat(file);
        if(!stat.isFile())continue;
        found.push({name,mtime:stat.mtimeMs,bytes:stat.size});
      }catch{/* This task has not produced the file yet. */}
    }
    return found;
  }
  async function readArtifact(id,name,version){
    if(!safeId.test(id||'')||!Object.hasOwn(artifactTypes,name))throw Error('无效的产物');
    let file=path.join(root,'tasks',id,name);
    if(version){
      if(!safeId.test(version))throw Error('无效的版本');
      const task=await read(id);
      if(!(task.versions||[]).some(item=>item.turnId===version))throw Error('版本不存在');
      file=path.join(root,'tasks',id,'versions',version,name);
    }
    const resolved=path.resolve(file);
    const base=path.resolve(root,'tasks',id)+path.sep;
    if(!resolved.startsWith(base))throw Error('无效的产物');
    const stat=await fs.lstat(file);
    if(!stat.isFile())throw Error('产物不存在');
    return {type:artifactTypes[name],body:await fs.readFile(file)};
  }
  async function ensureVersions(task){
    if(task.versionsReady||task.status==='running')return task;
    await locked(task.id,async()=>{
      const fresh=await read(task.id);
      if(fresh.versionsReady||fresh.status==='running'){task.versions=fresh.versions||[];task.versionsReady=fresh.versionsReady;return;}
      const turnId=latestProducingTurn(fresh);
      if(turnId)await snapshotVersion(fresh,turnId);
      fresh.versionsReady=true;
      await write(fresh);
      task.versions=fresh.versions||[];
      task.versionsReady=true;
    });
    return task;
  }
  async function ensureReplies(task){
    if((task.repliesReady&&task.toolsReady)||task.status==='running')return task;
    const replies={...(task.replies||{})};
    const needReplies=!task.repliesReady&&!Object.keys(replies).length;
    const needTools=!task.toolsReady&&!Object.keys(task.tools||{}).length;
    if((needReplies||needTools)&&task.threadId){
      try{
        await server.request('thread/resume',{threadId:task.threadId,excludeTurns:true});
        const page=await server.request('thread/turns/list',{threadId:task.threadId,limit:50,sortDirection:'asc',itemsView:'full'});
        for(const turn of page.data||page.turns||[]){
          const items=turn.items||[];
          const text=items.filter(item=>item.type==='agentMessage').map(item=>item.text||'').join('');
          if(needReplies&&turn.id&&text)replies[turn.id]=text;
          if(needTools)for(const item of items)if(item.type==='mcpToolCall')upsertTool(task,turn.id,toolStep(item,'completed'));
        }
      }catch{return task;}
    }
    task.replies=replies;
    task.repliesReady=true;
    task.toolsReady=true;
    await write(task);
    return task;
  }
  async function present(task){await ensureReplies(task);await ensureVersions(task);const view=publicTask(task);view.artifacts=await artifacts(task.id);return view;}
  return {root,createTask,send,interrupt,read,list,remove,publicTask,artifacts,readArtifact,present,close:()=>server.close()};
  }
}
