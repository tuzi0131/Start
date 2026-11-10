import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {openHarness} from '../server/harness.mjs';

const turnBudget=4;
const turnTimeoutMs=180000;
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'start-app-server-'));
process.env.START_INSPECTION_ROOT=dir;
const runtime=await openHarness({dir});
const evidence={codex:'0.166.0',dir,turns:0,checks:[]};
function note(name,ok,detail){evidence.checks.push({name,ok,detail});console.log((ok?'PASS ':'FAIL ')+name+'\n'+detail+'\n');}
async function wait(taskId,predicate){
  const start=Date.now();
  while(Date.now()-start<turnTimeoutMs){
    const task=await runtime.read(taskId);
    if(predicate(task))return task;
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  return runtime.read(taskId);
}
try{
  const created=await runtime.createTask();
  evidence.taskId=created.id;
  evidence.threadId=created.threadId;
  evidence.turns++;
  await runtime.send(created.id,'用一句话确认：页面只用中文，主按钮使用 Semi Button。不要生成代码，也不要调用工具。','discuss');
  const discussed=await wait(created.id,task=>task.status==='completed'||task.status==='failed');
  const discussedTools=discussed.events.filter(event=>event.tool);
  note('普通讨论不生成',discussed.status==='completed'&&discussedTools.length===0&&/中文|Button/.test(discussed.stream),JSON.stringify({status:discussed.status,stream:discussed.stream.slice(0,400),tools:discussedTools}));
  evidence.turns++;
  await runtime.send(created.id,'按刚才的约束生成页面。任务 id 是 '+created.id+'。不要使用 shell。顺序必须是：1. 调用 lookup_component，name 为 Button。2. 调用 typecheck_design，taskId 使用这个任务 id，code 必须原样包含类型错误 const label: number = "提交"; 并使用 Semi Button。3. 只根据第 2 步工具返回的真实错误修改，去掉这个错误，再调用 typecheck_design，最多 2 次。4. 调用 compile_design。5. 调用 inspect_preview。','generate');
  const steeredAt=Date.now();
  const withTool=await wait(created.id,task=>task.events.some(event=>event.type==='item/started'&&event.tool));
  let steer=null;
  if(withTool.status==='running'&&withTool.activeTurnId){
    steer=await runtime.send(created.id,'增加批量操作，放在标题旁边。这个补充必须进入当前正在执行的轮次。','steer');
  }
  const generated=await wait(created.id,task=>task.status!=='running');
  const toolEvents=generated.events.filter(event=>event.tool);
  const toolOrder=toolEvents.map(event=>event.type+':'+event.tool+':'+event.status);
  const checks=toolEvents.filter(event=>event.tool==='typecheck_design'&&event.type==='item/completed');
  const lookupOk=toolEvents.some(event=>event.tool==='lookup_component'&&event.type==='item/completed'&&event.status==='completed');
  const previewPath=path.join(dir,'tasks',created.id,'preview.html');
  const previewExists=await fs.access(previewPath).then(()=>true,()=>false);
  const blocked=toolEvents.some(event=>/requires approval|component-catalog/.test(event.error||''));
  const steered=generated.messages.find(message=>message.clientMessageId==='steer');
  note('运行中补充进入当前轮次',Boolean(steered&&steered.disposition==='steered'&&steered.turnId===generated.messages.find(message=>message.clientMessageId==='generate')?.turnId),JSON.stringify({disposition:steered?.disposition,turnId:steered?.turnId,elapsedMs:Date.now()-steeredAt,status:generated.status}));
  note('模型调用工具并继续',lookupOk&&checks.length>=2&&checks[0].status==='failed'&&checks.at(-1).status==='completed'&&previewExists&&!blocked,JSON.stringify({toolOrder,checks:checks.map(event=>({status:event.status,error:event.error})),previewExists,blocked,stream:generated.stream.slice(-800),status:generated.status}));
  if(generated.status==='running'){await runtime.interrupt(created.id);note('超时后停止',false,'超过 '+turnTimeoutMs+'ms，已请求中断');}
  evidence.turns++;
  await runtime.send(created.id,'请调用 lookup_component 查询 Button。查完后停在这一轮，等待停止。','interrupt-turn');
  const runningTool=await wait(created.id,task=>task.status==='running'&&task.events.some(event=>event.tool==='lookup_component'&&event.type==='item/started'));
  const interrupted=await runtime.interrupt(created.id);
  const stopped=await wait(created.id,task=>task.status==='interrupted'||task.status==='completed'||task.status==='failed');
  note('停止得到底座确认',stopped.status==='interrupted'&&!stopped.activeTurnId,JSON.stringify({status:stopped.status,stage:stopped.stage,activeTurnId:stopped.activeTurnId,requested:interrupted.status}));
  evidence.turns++;
  await runtime.send(created.id,'在同一会话用一句话复述刚才的批量操作约束。不要调用工具，不要生成代码。','continue');
  const continued=await wait(created.id,task=>task.status==='completed'||task.status==='failed');
  note('停止后同一会话继续',continued.threadId===created.threadId&&/批量/.test(continued.stream)&&continued.messages.filter(message=>message.clientMessageId==='continue').length===1,JSON.stringify({threadId:continued.threadId,stream:continued.stream.slice(-500),status:continued.status}));
  evidence.record={threadId:continued.threadId,status:continued.status,messages:continued.messages.map(message=>({clientMessageId:message.clientMessageId,turnId:message.turnId,disposition:message.disposition,text:message.text})),events:continued.events.filter(event=>event.type==='turn/completed'||event.tool).map(event=>({type:event.type,turnId:event.turnId,tool:event.tool,status:event.status})),artifacts:continued.artifacts};
}catch(error){
  evidence.failed=String(error.stack||error);
  console.error(evidence.failed);
}finally{
  await fs.writeFile(path.join(dir,'evidence.json'),JSON.stringify(evidence,null,2));
  console.log('evidence '+path.join(dir,'evidence.json'));
  console.log('turns '+evidence.turns+' / budget '+turnBudget);
  await runtime.close();
}
if(evidence.failed||evidence.checks.some(check=>!check.ok))process.exitCode=1;
