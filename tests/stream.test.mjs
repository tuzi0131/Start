import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execute,textDelta} from '../server/agent.mjs';

test('jsonl text events are the model delta',()=>{
  assert.equal(textDelta({type:'agent_message_content_delta',delta:'列'}),'列');
  assert.equal(textDelta({type:'reasoning_content_delta',delta:'想'}),'想');
  assert.equal(textDelta({type:'thread.started',thread_id:'x'}),'');
});

test('execute forwards codex jsonl events as they arrive',async()=>{
  const dir=await fs.mkdtemp(path.resolve('data/stream-test-'));
  const bin=path.join(dir,'codex.cjs');
  const script=`#!/usr/bin/env node
process.stdin.resume();
process.stdout.write('noise\\n{"type":"agent_message_content_delta","delta":"列"}\\n{"type":"reasoning_content_delta","delta":"表"}\\n');
process.stdin.on('end',()=>process.exit(0));
`;
  await fs.writeFile(bin,script,{mode:0o700});
  const old=process.env.CODEX_BIN;
  process.env.CODEX_BIN=bin;
  const parts=[];
  try{await execute(['exec','--json'],'需求',dir,5000,event=>{const delta=textDelta(event);if(delta)parts.push(delta);});}
  finally{if(old)process.env.CODEX_BIN=old;else delete process.env.CODEX_BIN;await fs.rm(dir,{recursive:true,force:true});}
  assert.equal(parts.join(''),'列表');
});

test('aborting execute stops the process',async()=>{
  const dir=await fs.mkdtemp(path.resolve('data/stream-test-'));
  const bin=path.join(dir,'codex.cjs');
  await fs.writeFile(bin,`#!/usr/bin/env node
process.stdin.resume();
setInterval(()=>{},1000);
`,{mode:0o700});
  const old=process.env.CODEX_BIN;
  process.env.CODEX_BIN=bin;
  const signal=AbortSignal.timeout(150);
  try{await assert.rejects(execute(['exec'],'需求',dir,5000,undefined,signal),error=>error.code==='cancelled');}
  finally{if(old)process.env.CODEX_BIN=old;else delete process.env.CODEX_BIN;await fs.rm(dir,{recursive:true,force:true});}
});
