import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {openHarness} from '../server/harness.mjs';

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
  await runtime.send(created.id,'把主按钮改成提交。','m2');
  const revised=await settled(runtime,created.id,'completed');
  assert.equal(revised.threadId,created.threadId);
  assert.equal(revised.messages.length,2);
  assert.notEqual(revised.messages[0].turnId,revised.messages[1].turnId);
  assert.equal(revised.messages.filter(message=>message.clientMessageId==='m2').length,1);
  await runtime.close();
});

test('an active turn receives steering on that same turn id',async()=>{
  const {runtime}=await harness();
  const created=await runtime.createTask();
  await runtime.send(created.id,'保持运行','m1');
  const running=await runtime.read(created.id);
  assert.equal(running.status,'running');
  const steered=await runtime.send(created.id,'增加批量操作','m2');
  assert.equal(steered.messages[1].disposition,'steered');
  assert.equal(steered.messages[1].turnId,running.activeTurnId);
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
  assert.equal(other.events.some(event=>event.tool==='typecheck_design'),false);
  assert.equal(checked.threadId===other.threadId,false);
  await runtime.close();
});
