import {spawn} from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';

const codexBin=()=>process.env.CODEX_BIN||path.resolve('node_modules/.bin/codex');

export function startAppServer(args=[],env={},bin=codexBin()){
  const child=spawn(bin.endsWith('.mjs')?process.execPath:bin,bin.endsWith('.mjs')?[bin,'app-server','--stdio',...args]:['app-server','--stdio',...args],{stdio:['pipe','pipe','pipe'],env:{...process.env,...env}});
  const pending=new Map();
  let nextId=1;
  let stderr='';
  const listeners=new Set();
  const failAll=(error)=>{for(const waiter of pending.values()){clearTimeout(waiter.timer);waiter.reject(error);}pending.clear();};
  child.stderr.on('data',chunk=>{stderr=(stderr+chunk).slice(-4000);});
  child.on('error',failAll);
  child.on('close',code=>failAll(Error('Codex App Server 已退出 '+(code??'signal')+(stderr?': '+stderr:''))));
  const input=readline.createInterface({input:child.stdout});
  input.on('line',line=>{
    const text=line.trim();
    if(!text)return;
    let message;
    try{message=JSON.parse(text);}catch{return;}
    if(message.id!=null&&(message.result!==undefined||message.error)){
      const waiter=pending.get(message.id);
      if(!waiter)return;
      pending.delete(message.id);
      if(message.error)waiter.reject(Object.assign(Error(message.error.message||'App Server 请求失败'),{code:message.error.code,data:message.error.data}));
      else waiter.resolve(message.result);
      return;
    }
    if(message.method)for(const listener of listeners)listener(message);
  });
  return {
    child,
    stderr:()=>stderr,
    notify(listener){listeners.add(listener);return ()=>listeners.delete(listener);},
    request(method,params={},timeoutMs=Number(process.env.START_APP_SERVER_RPC_MS||120000)){
      const id=nextId++;
      const limit=Number.isFinite(timeoutMs)&&timeoutMs>0?timeoutMs:120000;
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{
          if(!pending.delete(id))return;
          reject(Error('App Server 请求超时：'+method));
        },limit);
        timer.unref?.();
        const finish=(callback,value)=>{clearTimeout(timer);callback(value);};
        pending.set(id,{timer,resolve:value=>finish(resolve,value),reject:error=>finish(reject,error)});
        try{child.stdin.write(JSON.stringify({id,method,params})+'\n');}
        catch(error){if(pending.delete(id))finish(reject,error);}
      });
    },
    notifyMessage(method,params={}){child.stdin.write(JSON.stringify({method,params})+'\n');},
    async close(){child.stdin.end();if(!child.killed)child.kill('SIGTERM');}
  };
}
