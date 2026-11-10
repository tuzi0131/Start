import fs from 'node:fs/promises';import path from 'node:path';import {spawn} from 'node:child_process';
export async function inspectPreview(html,{timeout=45000,signal}={}){
 const inspectionRoot=process.env.START_INSPECTION_ROOT||path.resolve('data');await fs.mkdir(inspectionRoot,{recursive:true});const dir=await fs.mkdtemp(path.join(inspectionRoot,'inspection-'));
 try{await fs.writeFile(path.join(dir,'preview.html'),html);
 await new Promise((resolve,reject)=>{
 const child=spawn(process.execPath,[path.resolve('server/inspection-worker.mjs'),dir],{detached:true,env:{PATH:process.env.PATH,TMPDIR:dir,HOME:dir,...(process.env.CHROME_BIN?{CHROME_BIN:process.env.CHROME_BIN}:{})},stdio:['ignore','ignore','pipe']});let error='';let timedOut=false;
 const kill=()=>{try{process.kill(-child.pid,'SIGKILL');}catch{child.kill('SIGKILL');}};
 const onAbort=()=>{timedOut=true;kill();};
 if(signal?.aborted){kill();reject(Object.assign(Error('已停止生成'),{code:'cancelled'}));return;}
 signal?.addEventListener('abort',onAbort,{once:true});
 const timer=setTimeout(()=>{timedOut=true;kill();reject(Error('自动浏览器检查超过 45 秒，已终止检查进程'));},timeout);
 child.stderr.on('data',x=>error=(error+x).slice(-1500));child.on('error',e=>{clearTimeout(timer);signal?.removeEventListener('abort',onAbort);reject(e)});child.on('close',code=>{clearTimeout(timer);signal?.removeEventListener('abort',onAbort);if(signal?.aborted)return reject(Object.assign(Error('已停止生成'),{code:'cancelled'}));if(timedOut)return;code===0?resolve():reject(Error('浏览器检查不可用：'+error));});
 });
 const report=JSON.parse(await fs.readFile(path.join(dir,'report.json'),'utf8'));
 const screenshots={};for(const v of report.viewports)screenshots[v.name]=(await fs.readFile(path.join(dir,v.screenshot))).toString('base64');return {report,screenshots};
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
