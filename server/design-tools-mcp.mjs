import {writeSync} from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readCatalog} from './catalog.mjs';
import {compile} from './compiler.mjs';
import {typecheck} from './typecheck.mjs';
import {inspectPreview} from './inspection.mjs';

const repoRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const workspace=path.resolve(process.argv[2]||'');
if(!workspace||workspace==='/'){process.stderr.write('design tools need an absolute workspace\n');process.exit(1);}
await fs.mkdir(workspace,{recursive:true});
process.env.START_INSPECTION_ROOT||=workspace;
process.chdir(repoRoot);
try{await fs.symlink(path.join(repoRoot,'node_modules'),path.join(workspace,'node_modules'),'dir');}catch(error){if(error.code!=='EEXIST')throw error;}
const taskIdPattern=/^[A-Za-z0-9_-]{1,80}$/;
const inside=(target)=>path.resolve(target).startsWith(workspace+path.sep)||path.resolve(target)===workspace;
const taskDir=(id)=>{
  if(!taskIdPattern.test(id||''))throw Error('无效的任务目录');
  const dir=path.join(workspace,'tasks',id);
  if(!inside(dir))throw Error('任务目录超出工作区');
  return dir;
};
const abortFile=(id)=>path.join(workspace,'abort',id);
async function aborted(id){try{await fs.access(abortFile(id));return true;}catch{return false;}}

const tools=[
  {name:'lookup_component',description:'读取一个 Semi 组件的公开类型声明。不返回公司组件原始说明。',inputSchema:{type:'object',properties:{name:{type:'string'}},required:['name']}},
  {name:'compile_design',description:'在当前任务工作区编译设计 TSX，并写入预览 HTML。只允许 React 与 Semi 导入。',inputSchema:{type:'object',properties:{taskId:{type:'string'},code:{type:'string'}},required:['taskId','code']}},
  {name:'typecheck_design',description:'对任务工作区里的设计 TSX 做真实 TypeScript 与 Semi 类型检查。',inputSchema:{type:'object',properties:{taskId:{type:'string'},code:{type:'string'}},required:['taskId','code']}},
  {name:'inspect_preview',description:'对任务工作区里的预览 HTML 做桌面和手机浏览器检查，返回错误和截图引用。',inputSchema:{type:'object',properties:{taskId:{type:'string'}},required:['taskId']}}
];

async function lookup(name){
  const catalog=await readCatalog();
  const wanted=String(name||'').trim();
  const entry=catalog.entries.find(item=>item.semi&&(item.semi.exportName===wanted||item.name===wanted));
  if(!entry?.semi){
    const names=catalog.entries.filter(item=>item.semi).map(item=>item.semi.exportName);
    return {found:false,available:names.slice(0,40)};
  }
  return {found:true,component:entry.semi.exportName,version:entry.semi.version,declarations:(entry.semi.declarations||[]).map(item=>({path:item.path,text:String(item.text||'').slice(0,4000)}))};
}
async function compileDesign(taskId,code){
  if(await aborted(taskId))throw Object.assign(Error('已停止，编译未开始'),{code:'cancelled'});
  const dir=taskDir(taskId);
  await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(path.join(dir,'App.tsx'),code);
  const html=await compile(code);
  await fs.writeFile(path.join(dir,'preview.html'),html);
  return {ok:true,preview:'tasks/'+taskId+'/preview.html',bytes:html.length};
}
async function checkTypes(taskId,code){
  if(await aborted(taskId))throw Object.assign(Error('已停止，类型检查未开始'),{code:'cancelled'});
  const dir=taskDir(taskId);
  await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(path.join(dir,'App.tsx'),code);
  await typecheck(code,dir);
  return {ok:true,source:'tasks/'+taskId+'/App.tsx'};
}
async function inspect(taskId){
  const dir=taskDir(taskId);
  const htmlPath=path.join(dir,'preview.html');
  if(!inside(htmlPath))throw Error('预览超出工作区');
  const html=await fs.readFile(htmlPath,'utf8');
  const controller=new AbortController();
  const timer=setInterval(()=>{aborted(taskId).then(stop=>{if(stop)controller.abort();}).catch(()=>{});},200);
  try{
    const result=await inspectPreview(html,{signal:controller.signal});
    const shots={};
    for(const [name,data] of Object.entries(result.screenshots||{})){
      const file=path.join(dir,name+'.png');
      await fs.writeFile(file,Buffer.from(data,'base64'));
      shots[name]='tasks/'+taskId+'/'+name+'.png';
    }
    return {ok:result.report.status!=='failed',status:result.report.status,errors:result.report.runtimeErrors||[],viewports:(result.report.viewports||[]).map(item=>({name:item.name,empty:item.empty})),screenshots:shots};
  }finally{clearInterval(timer);}
}
async function callTool(name,args={}){
  if(name==='lookup_component')return lookup(args.name);
  if(name==='compile_design')return compileDesign(args.taskId,args.code);
  if(name==='typecheck_design')return checkTypes(args.taskId,args.code);
  if(name==='inspect_preview')return inspect(args.taskId);
  throw Error('未知工具 '+name);
}

let buffer=Buffer.alloc(0);
let framing='';
function send(message){
  const body=JSON.stringify(message);
  if(framing==='jsonl'){writeSync(1,body+'\n');return;}
  const bytes=Buffer.from(body);
  writeSync(1,`Content-Length: ${bytes.length}\r\n\r\n`);
  writeSync(1,bytes);
}
async function handle(message){
  if(message.method==='notifications/initialized'||message.method==='initialized')return;
  if(message.id==null)return;
  try{
    if(message.method==='initialize'){
      send({jsonrpc:'2.0',id:message.id,result:{protocolVersion:message.params?.protocolVersion||'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'start-design-tools',version:'1'}}});
      return;
    }
    if(message.method==='tools/list'){send({jsonrpc:'2.0',id:message.id,result:{tools}});return;}
    if(message.method==='tools/call'){
      const result=await callTool(message.params?.name,message.params?.arguments||{});
      send({jsonrpc:'2.0',id:message.id,result:{content:[{type:'text',text:JSON.stringify(result).slice(0,12000)}]}});
      return;
    }
    send({jsonrpc:'2.0',id:message.id,error:{code:-32601,message:'unsupported'}});
  }catch(error){
    send({jsonrpc:'2.0',id:message.id,result:{isError:true,content:[{type:'text',text:String(error.message||error).slice(0,6000)}]}});
  }
}
function accept(body){
  handle(JSON.parse(body)).catch(error=>process.stderr.write(String(error)+'\n'));
}
process.stdin.on('data',chunk=>{
  buffer=Buffer.concat([buffer,chunk]);
  if(!framing){
    const preview=buffer.toString('utf8').trimStart();
    if(!preview)return;
    framing=preview.startsWith('{')?'jsonl':'content-length';
    fs.writeFile(path.join(workspace,'mcp-handshake.log'),preview.slice(0,500)).catch(()=>{});
  }
  if(framing==='jsonl'){
    let text=buffer.toString('utf8');
    let split=text.indexOf('\n');
    while(split>=0){
      const line=text.slice(0,split).trim();
      text=text.slice(split+1);
      if(line)accept(line);
      split=text.indexOf('\n');
    }
    buffer=Buffer.from(text);
    return;
  }
  while(true){
    const split=buffer.indexOf('\r\n\r\n');
    if(split<0)return;
    const length=Number((/Content-Length:\s*(\d+)/i.exec(buffer.slice(0,split).toString())||[])[1]);
    if(!length||buffer.length<split+4+length)return;
    const body=buffer.slice(split+4,split+4+length).toString();
    buffer=buffer.slice(split+4+length);
    accept(body);
  }
});
