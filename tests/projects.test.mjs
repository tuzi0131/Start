import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {removeTaskGroup} from '../server/projects.mjs';

async function tempDir(){return fs.mkdtemp(path.join(os.tmpdir(),'start-projects-'));}
const write=(dir,name,data)=>fs.writeFile(path.join(dir,name+'.json'),JSON.stringify(data));

test('removing a task group deletes every version of that task only',async()=>{
  const dir=await tempDir();
  try{
    await write(dir,'aaaaaaaa-1111',{id:'aaaaaaaa-1111',taskId:'group-1',title:'列表页',updatedAt:'2026-01-01'});
    await write(dir,'bbbbbbbb-2222',{id:'bbbbbbbb-2222',taskId:'group-1',title:'列表页',updatedAt:'2026-01-02'});
    await write(dir,'cccccccc-3333',{id:'cccccccc-3333',taskId:'group-2',title:'表单页',updatedAt:'2026-01-03'});
    await write(dir,'dddddddd-4444',{id:'dddddddd-4444',title:'独立记录',updatedAt:'2026-01-04'});
    await fs.writeFile(path.join(dir,'notes.txt'),'keep');
    const removed=await removeTaskGroup(dir,'group-1');
    assert.equal(removed.id,'group-1');
    assert.equal(removed.removed,2);
    const left=(await fs.readdir(dir)).sort();
    assert.deepEqual(left,['cccccccc-3333.json','dddddddd-4444.json','notes.txt']);
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('a version without taskId is its own group',async()=>{
  const dir=await tempDir();
  try{
    await write(dir,'dddddddd-4444',{id:'dddddddd-4444',title:'独立记录'});
    const removed=await removeTaskGroup(dir,'dddddddd-4444');
    assert.equal(removed.removed,1);
    assert.deepEqual(await fs.readdir(dir),[]);
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('removal rejects bad ids and unknown groups',async()=>{
  const dir=await tempDir();
  try{
    await assert.rejects(()=>removeTaskGroup(dir,'../secret'),/无效的任务/);
    await assert.rejects(()=>removeTaskGroup(dir,''),/无效的任务/);
    await assert.rejects(()=>removeTaskGroup(dir,'ffffffff-9999'),/任务不存在/);
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});
