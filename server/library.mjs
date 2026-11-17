import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const fileName='library.json';
const refPattern=/^(chat|task):[A-Za-z0-9_-]{1,80}$/;
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const queues=new Map();

function fail(status,message){const error=new Error(message);error.status=status;throw error;}
export function emptyLibrary(){return {folders:[],placements:{}};}

function cleanName(name){
  if(typeof name!=='string')fail(400,'项目名称需要 1–40 个字');
  const text=name.trim().replace(/\s+/g,' ');
  if(!text||text.length>40||/[\u0000-\u001f]/.test(text))fail(400,'项目名称需要 1–40 个字');
  return text;
}
function cleanDescription(description){
  if(description==null||description==='')return '';
  if(typeof description!=='string')fail(400,'项目描述需要 120 个字以内');
  const text=description.trim().replace(/\s+/g,' ');
  if(text.length>120||/[\u0000-\u001f]/.test(text))fail(400,'项目描述需要 120 个字以内');
  return text;
}

function normalize(raw){
  const folders=[];
  const seen=new Set();
  for(const item of Array.isArray(raw?.folders)?raw.folders:[]){
    if(!item||typeof item.id!=='string'||!idPattern.test(item.id)||typeof item.name!=='string'||seen.has(item.id))continue;
    const name=item.name.trim().replace(/\s+/g,' ');
    if(!name||name.length>40)continue;
    const description=typeof item.description==='string'?item.description.trim().replace(/\s+/g,' ').slice(0,120):'';
    seen.add(item.id);
    folders.push({id:item.id,name,description,createdAt:typeof item.createdAt==='string'?item.createdAt:new Date(0).toISOString()});
  }
  const ids=new Set(folders.map(folder=>folder.id));
  const placements={};
  if(raw?.placements&&typeof raw.placements==='object'){
    for(const [ref,folderId] of Object.entries(raw.placements)){
      if(refPattern.test(ref)&&typeof folderId==='string'&&ids.has(folderId))placements[ref]=folderId;
    }
  }
  return {folders,placements};
}

function locked(dir,fn){
  const previous=queues.get(dir)||Promise.resolve();
  const run=previous.catch(()=>{}).then(fn);
  const settled=run.then(()=>{},()=>{});
  queues.set(dir,settled);
  return run;
}

export async function readLibrary(dir){
  const file=path.join(dir,fileName);
  let raw;
  try{raw=await fs.readFile(file,'utf8');}
  catch(error){if(error?.code==='ENOENT')return emptyLibrary();throw error;}
  try{return normalize(JSON.parse(raw));}
  catch{fail(500,'文件夹记录无法读取，任务没有被改动');}
}

async function writeLibrary(dir,library){
  const target=path.join(dir,fileName);
  try{
    const stat=await fs.lstat(target);
    if(stat.isSymbolicLink()||!stat.isFile())fail(500,'文件夹记录不是普通文件，没有改动');
  }catch(error){if(error?.code!=='ENOENT')throw error;}
  const temp=path.join(dir,`.library-${crypto.randomUUID()}.tmp`);
  await fs.writeFile(temp,JSON.stringify(library));
  await fs.rename(temp,target);
}

export function createFolder(dir,name,description){
  return locked(dir,async()=>{
    const library=await readLibrary(dir);
    const text=cleanName(name);
    const about=cleanDescription(description);
    if(library.folders.some(folder=>folder.name===text))fail(400,'已经有同名项目');
    if(library.folders.length>=40)fail(400,'项目最多 40 个');
    library.folders.push({id:crypto.randomUUID(),name:text,description:about,createdAt:new Date().toISOString()});
    await writeLibrary(dir,library);
    return library;
  });
}

export function renameFolder(dir,id,name){
  return locked(dir,async()=>{
    const library=await readLibrary(dir);
    const text=cleanName(name);
    const folder=library.folders.find(item=>item.id===id);
    if(!folder||!idPattern.test(String(id)))fail(404,'项目不存在');
    if(library.folders.some(item=>item!==folder&&item.name===text))fail(400,'已经有同名项目');
    folder.name=text;
    await writeLibrary(dir,library);
    return library;
  });
}

export function deleteFolder(dir,id){
  return locked(dir,async()=>{
    const library=await readLibrary(dir);
    if(!library.folders.some(folder=>folder.id===id))fail(404,'项目不存在');
    library.folders=library.folders.filter(folder=>folder.id!==id);
    for(const [ref,folderId] of Object.entries(library.placements))if(folderId===id)delete library.placements[ref];
    await writeLibrary(dir,library);
    return library;
  });
}

export function moveTask(dir,ref,folderId){
  return locked(dir,async()=>{
    if(!refPattern.test(String(ref)))fail(400,'无法移动这个任务');
    const library=await readLibrary(dir);
    if(folderId===null||folderId==='')delete library.placements[ref];
    else{
      if(typeof folderId!=='string'||!library.folders.some(folder=>folder.id===folderId))fail(404,'项目不存在');
      library.placements[ref]=folderId;
    }
    await writeLibrary(dir,library);
    return library;
  });
}
