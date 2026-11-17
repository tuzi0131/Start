import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {openHarness,retryableOpen} from '../server/harness.mjs';

async function harness(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'start-harness-'));
  const runtime=await openHarness({dir,codexArgs:[],bin:path.resolve('tests/fixtures/fake-app-server.mjs'),env:{FAKE_APP_SERVER_STATE:path.join(dir,'fake-state.json')}});
  return {dir,runtime};
}
async function settled(runtime,id,status){
  for(let i=0;i<20;i++){
    const task=await runtime.read(id);
    if(task.status===status)return task;
    await new Promise(resolve=>setTimeout(resolve,20));
  }
  return runtime.read(id);
}

test('a task keeps one thread across turns and does not queue in the client',async()=>{
  const {runtime}=await harness();
  const created=await runtime.createTask();
  await runtime.send(created.id,'页面只用中文。','m1');
  const discussed=await settled(runtime,created.id,'completed');
  assert.equal(discussed.messages[0].disposition,'new-turn');
  assert.match(discussed.stream,/只讨论/);
  assert.equal(discussed.replies[discussed.messages[0].turnId],discussed.stream);
  await runtime.send(created.id,'把主按钮改成提交。','m2');
  const revised=await settled(runtime,created.id,'completed');
  assert.equal(revised.threadId,created.threadId);
  assert.equal(revised.messages.length,2);
  assert.notEqual(revised.messages[0].turnId,revised.messages[1].turnId);
  assert.equal(revised.messages.filter(message=>message.clientMessageId==='m2').length,1);
  await runtime.close();
});

test('an active turn receives steering on that same turn id',async()=>{
  const {dir,runtime}=await harness();
  const created=await runtime.createTask();
  await runtime.send(created.id,'保持运行','m1');
  const running=await runtime.read(created.id);
  assert.equal(running.status,'running');
  const steered=await runtime.send(created.id,'增加批量操作','m2');
  assert.equal(steered.messages[1].disposition,'steered');
  assert.equal(steered.messages[1].turnId,running.activeTurnId);
  const state=JSON.parse(await fs.readFile(path.join(dir,'fake-state.json'),'utf8'));
  assert.match(state.lastSteerText,new RegExp(created.id));
  await runtime.close();
});

test('a steer that misses the ending turn starts the next turn once',async()=>{
  const {runtime}=await harness();
  const created=await runtime.createTask();
  const first=await runtime.send(created.id,'竞态','m1');
  const again=await runtime.send(created.id,'竞态之后的补充','m2');
  assert.equal(again.messages.filter(message=>message.clientMessageId==='m2').length,1);
  assert.equal(again.messages[1].disposition,'next-turn');
  assert.notEqual(again.messages[1].turnId,first.messages[0].turnId);
  const duplicate=await runtime.send(created.id,'竞态之后的补充','m2');
  assert.equal(duplicate.messages.length,2);
  await runtime.close();
});

test('interrupt is confirmed by the server and stops the task',async()=>{
  const {dir,runtime}=await harness();
  const created=await runtime.createTask();
  await runtime.send(created.id,'保持运行','m1');
  await runtime.interrupt(created.id);
  const stopped=await settled(runtime,created.id,'interrupted');
  assert.equal(stopped.status,'interrupted');
  assert.equal(stopped.activeTurnId,null);
  assert.match(stopped.events.map(event=>event.type).join(','),/turn\/interrupt/);
  assert.match(stopped.events.map(event=>event.type).join(','),/turn\/completed/);
  await fs.access(path.join(dir,'abort',created.id));
  await runtime.close();
});

test('restart recovers history and marks an unfinished turn incomplete',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'start-harness-'));
  const env={FAKE_APP_SERVER_STATE:path.join(dir,'fake-state.json')};
  const bin=path.resolve('tests/fixtures/fake-app-server.mjs');
  const first=await openHarness({dir,codexArgs:[],env,bin});
  const created=await first.createTask();
  await first.send(created.id,'保持运行','m1');
  await first.close();
  const second=await openHarness({dir,codexArgs:[],env,bin});
  const restored=await second.read(created.id);
  assert.equal(restored.threadId,created.threadId);
  assert.equal(restored.messages[0].text,'保持运行');
  assert.equal(restored.status,'incomplete');
  assert.match(restored.incompleteReason,/不能从工具调用中间恢复/);
  assert.ok(restored.recoveredTurns.includes(restored.messages[0].turnId));
  await second.close();
});

test('tool events stay on the task that requested them',async()=>{
  const {runtime}=await harness();
  const first=await runtime.createTask();
  const second=await runtime.createTask();
  await runtime.send(first.id,'请使用工具检查类型。','m1');
  await runtime.send(second.id,'另一个任务只讨论。','m2');
  const checked=await settled(runtime,first.id,'completed');
  const other=await settled(runtime,second.id,'completed');
  assert.ok(checked.events.some(event=>event.tool==='typecheck_design'));
  assert.deepEqual(checked.tools[checked.messages[0].turnId].map(step=>[step.tool,step.status,step.failed]),[['typecheck_design','completed',false]]);
  assert.deepEqual(other.tools||{},{});
  assert.equal(other.events.some(event=>event.tool==='typecheck_design'),false);
  assert.equal(checked.threadId===other.threadId,false);
  await runtime.close();
});

test('the model receives the Start task id with the thread and every turn',async()=>{
  const {dir,runtime}=await harness();
  const created=await runtime.createTask();
  await runtime.send(created.id,'页面只用中文。','m-id');
  const state=JSON.parse(await fs.readFile(path.join(dir,'fake-state.json'),'utf8'));
  assert.match(state.lastDeveloperInstructions,new RegExp(created.id));
  assert.match(state.sessions[created.threadId].turns[0].text,new RegExp(created.id));
  assert.match(state.sessions[created.threadId].turns[0].text,/taskId/);
  const stored=await runtime.read(created.id);
  assert.equal(stored.messages[0].text,'页面只用中文。');
  await runtime.close();
});

test('a saved message without a turn starts again on the same client id',async()=>{
  const {runtime}=await harness();
  const created=await runtime.createTask();
  await assert.rejects(()=>runtime.send(created.id,'启动失败一次','m1'),/turn start failed once/);
  const stuck=await runtime.read(created.id);
  assert.equal(stuck.messages.length,1);
  assert.equal(stuck.messages[0].turnId,null);
  assert.equal(stuck.activeTurnId,null);
  const retried=await runtime.send(created.id,'启动失败一次，改为下一句','m1');
  assert.equal(retried.messages.length,1);
  assert.equal(retried.messages[0].text,'启动失败一次，改为下一句');
  assert.equal(retried.messages[0].disposition,'new-turn');
  assert.ok(retried.messages[0].turnId);
  await runtime.close();
});

test('a failed harness open can be retried and a successful one is reused',async()=>{
  let calls=0;
  const open=retryableOpen(async()=>{calls+=1;if(calls===1)throw Error('boot failed');return {ok:true};});
  const first=open();
  const second=open();
  await assert.rejects(first,/boot failed/);
  await assert.rejects(second,/boot failed/);
  assert.equal(calls,1);
  const started=await open();
  assert.deepEqual(started,{ok:true});
  assert.equal(await open(),started);
  assert.equal(calls,2);
});

test('each producing turn keeps the files it wrote after a later turn overwrites them',async()=>{
  const {dir,runtime}=await harness();
  const created=await runtime.createTask();
  const folder=path.join(dir,'tasks',created.id);
  await fs.mkdir(folder);
  await fs.writeFile(path.join(folder,'preview.html'),'<p>讨论时已有的页面</p>');
  await runtime.send(created.id,'只讨论，不生成。','talk');
  const talked=await settled(runtime,created.id,'completed');
  assert.deepEqual((await runtime.present(talked)).versions,[]);
  await fs.writeFile(path.join(folder,'preview.html'),'<p>第一版</p>');
  await fs.writeFile(path.join(folder,'App.tsx'),'export const first=1;\n');
  await runtime.send(created.id,'请使用工具检查第一版。','v1');
  const first=await settled(runtime,created.id,'completed');
  assert.equal(first.versions.length,1);
  assert.equal(first.versions[0].turnId,first.messages[1].turnId);
  await fs.writeFile(path.join(folder,'preview.html'),'<p>第一版</p>');
  await fs.writeFile(path.join(folder,'App.tsx'),'export const first=1;\n');
  await runtime.send(created.id,'请使用工具再检查同一版。','same');
  const unchanged=await settled(runtime,created.id,'completed');
  assert.equal(unchanged.versions.length,1);
  await fs.writeFile(path.join(folder,'preview.html'),'<p>第二版</p>');
  await fs.writeFile(path.join(folder,'App.tsx'),'export const second=2;\n');
  await runtime.send(created.id,'请使用工具检查第二版。','v2');
  const second=await settled(runtime,created.id,'completed');
  const view=await runtime.present(second);
  assert.deepEqual(view.versions.map(item=>item.files.map(file=>file.name)),[['preview.html','App.tsx'],['preview.html','App.tsx']]);
  const old=await runtime.readArtifact(created.id,'preview.html',view.versions[0].turnId);
  const latest=await runtime.readArtifact(created.id,'preview.html',view.versions[1].turnId);
  assert.match(old.body.toString(),/第一版/);
  assert.match(latest.body.toString(),/第二版/);
  assert.match((await runtime.readArtifact(created.id,'preview.html')).body.toString(),/第二版/);
  await assert.rejects(()=>runtime.readArtifact(created.id,'preview.html','../secret'));
  await assert.rejects(()=>runtime.readArtifact(created.id,'preview.html','turn_9'));
  const again=await runtime.present(await runtime.read(created.id));
  assert.equal(again.versions.length,2);
  await runtime.close();
});

test('preview artifacts are read only from the task directory',async()=>{
  const {dir,runtime}=await harness();
  const created=await runtime.createTask();
  const folder=path.join(dir,'tasks',created.id);
  await fs.mkdir(folder);
  await fs.writeFile(path.join(folder,'preview.html'),'<p>任务预览</p>');
  await fs.writeFile(path.join(folder,'desktop.png'),Buffer.from([137,80,78,71]));
  await fs.symlink(path.join(folder,'preview.html'),path.join(folder,'mobile.png'));
  const listed=await runtime.artifacts(created.id);
  assert.deepEqual(listed.map(item=>item.name),['preview.html','desktop.png']);
  const html=await runtime.readArtifact(created.id,'preview.html');
  assert.equal(html.type,'text/html; charset=utf-8');
  assert.match(html.body.toString(),/任务预览/);
  await assert.rejects(()=>runtime.readArtifact(created.id,'../secret.txt'));
  const view=await runtime.present(await runtime.read(created.id));
  assert.deepEqual(view.artifacts.map(item=>item.name),['preview.html','desktop.png']);
  await runtime.close();
});

test('removing a task clears its record, artifacts and versions but leaves the rest',async()=>{
  const {dir,runtime}=await harness();
  const kept=await runtime.createTask();
  const doomed=await runtime.createTask();
  const folder=path.join(dir,'tasks',doomed.id);
  await fs.mkdir(folder);
  await fs.writeFile(path.join(folder,'preview.html'),'<p>待删除</p>');
  await fs.mkdir(path.join(folder,'versions','turn-1'),{recursive:true});
  await fs.writeFile(path.join(folder,'versions','turn-1','preview.html'),'<p>旧版本</p>');
  const removed=await runtime.remove(doomed.id);
  assert.equal(removed.id,doomed.id);
  await assert.rejects(()=>runtime.read(doomed.id));
  await assert.rejects(()=>fs.stat(folder),error=>error.code==='ENOENT');
  const rest=await runtime.list();
  assert.deepEqual(rest.map(task=>task.id),[kept.id]);
  await assert.rejects(()=>runtime.remove('../secret'),/无效的任务/);
  await assert.rejects(()=>runtime.remove('00000000-0000-4000-8000-000000000000'),/任务不存在/);
  await runtime.close();
});
