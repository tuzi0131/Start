import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

function client(workspace){
  const child=spawn(process.execPath,[path.resolve('server/design-tools-mcp.mjs'),workspace],{stdio:['pipe','pipe','pipe']});
  let buffer=Buffer.alloc(0);
  const pending=new Map();
  let next=1;
  child.stdout.on('data',chunk=>{
    buffer=Buffer.concat([buffer,chunk]);
    while(true){
      const split=buffer.indexOf('\r\n\r\n');
      if(split<0)return;
      const length=Number((/Content-Length:\s*(\d+)/i.exec(buffer.slice(0,split).toString())||[])[1]);
      if(!length||buffer.length<split+4+length)return;
      const message=JSON.parse(buffer.slice(split+4,split+4+length).toString());
      buffer=buffer.slice(split+4+length);
      const waiter=pending.get(message.id);
      if(waiter){pending.delete(message.id);waiter(message);}
    }
  });
  function request(method,params){
    const id=next++;
    return new Promise(resolve=>{pending.set(id,resolve);const body=Buffer.from(JSON.stringify({jsonrpc:'2.0',id,method,params}));child.stdin.write(`Content-Length: ${body.length}\r\n\r\n`);child.stdin.write(body);});
  }
  return {request,close(){child.kill('SIGTERM');}};
}
test('design tools accept newline JSON from Codex',async()=>{
  const workspace=await fs.mkdtemp(path.join(process.cwd(),'data','tool-test-'));
  const child=spawn(process.execPath,[path.resolve('server/design-tools-mcp.mjs'),workspace],{stdio:['pipe','pipe','pipe']});
  let buffer='';
  const response=new Promise(resolve=>{child.stdout.on('data',chunk=>{buffer+=chunk;if(buffer.includes('\n'))resolve(JSON.parse(buffer.slice(0,buffer.indexOf('\n'))));});});
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'codex',version:'0.166.0'}}})+'\n');
  try{
    const message=await response;
    assert.equal(message.result.protocolVersion,'2025-03-26');
    assert.equal(message.result.serverInfo.name,'start-design-tools');
  }finally{child.kill('SIGTERM');await fs.rm(workspace,{recursive:true,force:true});}
});
test('design tools read Semi types and report a real type error',async()=>{
  const workspace=await fs.mkdtemp(path.join(process.cwd(),'data','tool-test-'));
  process.env.START_INSPECTION_ROOT=workspace;
  const tools=client(workspace);
  try{
  const started=await tools.request('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'test',version:'1'}});
  assert.equal(started.result.serverInfo.name,'start-design-tools');
  const listed=await tools.request('tools/list',{});
  assert.ok(listed.result.tools.map(tool=>tool.name).includes('typecheck_design'));
  const found=await tools.request('tools/call',{name:'lookup_component',arguments:{name:'Button'}});
  const info=JSON.parse(found.result.content[0].text);
  assert.equal(info.found,true);
  assert.equal(info.component,'Button');
  assert.equal(JSON.stringify(info).includes('公司'),false);
  const broken=await tools.request('tools/call',{name:'typecheck_design',arguments:{taskId:'task_a',code:"import React from 'react';\nimport {Button} from '@douyinfe/semi-ui';\nexport default function App(){const label: number = '提交'; return <Button>{label}</Button>}"}});
  assert.equal(broken.result.isError,true);
  assert.match(broken.result.content[0].text,/类型检查失败|number/);
  const sound=await tools.request('tools/call',{name:'typecheck_design',arguments:{taskId:'task_b',code:"import React from 'react';\nimport {Button} from '@douyinfe/semi-ui';\nexport default function App(){return <Button>提交</Button>}"}});
  assert.equal(sound.result.isError,undefined);
  const other=await fs.readdir(path.join(workspace,'tasks'));
  assert.deepEqual(other.sort(),['task_a','task_b']);
  }finally{tools.close();await fs.rm(workspace,{recursive:true,force:true});}
});
