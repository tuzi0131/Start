import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createFolder,deleteFolder,moveTask,readLibrary,renameFolder} from '../server/library.mjs';

async function tempDir(){return fs.mkdtemp(path.join(os.tmpdir(),'start-library-'));}

test('folders keep tasks and can move them without deleting the task record',async()=>{
  const dir=await tempDir();
  try{
    assert.deepEqual(await readLibrary(dir),{folders:[],placements:{}});
    await Promise.all([createFolder(dir,'列表页'),createFolder(dir,'客户')]);
    const created=await readLibrary(dir);
    assert.deepEqual(created.folders.map(folder=>folder.name).sort(),['列表页','客户']);
    const list=created.folders.find(folder=>folder.name==='列表页');
    const client=created.folders.find(folder=>folder.name==='客户');
    await assert.rejects(createFolder(dir,'列表页'),/已经有同名项目/);
    await assert.rejects(createFolder(dir,'   '),/项目名称/);
    assert.equal(created.folders.every(folder=>folder.description===''),true);
    const described=await createFolder(dir,'带说明','客户相关页面');
    assert.equal(described.folders.find(folder=>folder.name==='带说明').description,'客户相关页面');
    await assert.rejects(moveTask(dir,'../secret',list.id),/无法移动/);
    const moved=await moveTask(dir,'task:page-1',list.id);
    assert.equal(moved.placements['task:page-1'],list.id);
    const again=await moveTask(dir,'task:page-1',client.id);
    assert.equal(again.placements['task:page-1'],client.id);
    const chat=await moveTask(dir,'chat:talk-1',client.id);
    assert.equal(chat.placements['chat:talk-1'],client.id);
    const loose=await moveTask(dir,'task:page-1',null);
    assert.equal(loose.placements['task:page-1'],undefined);
    assert.equal(loose.placements['chat:talk-1'],client.id);
    const renamed=await renameFolder(dir,list.id,'表单页');
    assert.equal(renamed.folders.find(folder=>folder.id===list.id).name,'表单页');
    const removed=await deleteFolder(dir,client.id);
    assert.equal(removed.folders.some(folder=>folder.id===client.id),false);
    assert.equal(removed.placements['chat:talk-1'],undefined);
    assert.equal(removed.folders.some(folder=>folder.name==='表单页'),true);
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('a broken folder file is not replaced with an empty library',async()=>{
  const dir=await tempDir();
  try{
    await fs.writeFile(path.join(dir,'library.json'),'{');
    await assert.rejects(readLibrary(dir),/无法读取/);
    await assert.rejects(createFolder(dir,'列表页'),/无法读取/);
    assert.equal(await fs.readFile(path.join(dir,'library.json'),'utf8'),'{');
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});
