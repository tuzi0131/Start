import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {spawn} from 'node:child_process';

function freePort(){
  return new Promise((resolve,reject)=>{
    const socket=net.createServer();
    socket.listen(0,'127.0.0.1',()=>{
      const address=socket.address();
      const port=typeof address==='object'&&address?address.port:0;
      socket.close(()=>resolve(port));
    });
    socket.on('error',reject);
  });
}

test('SIGINT closes the server process',async()=>{
  const port=await freePort();
  const env={...process.env,PORT:String(port)};
  delete env.START_AGENT_HARNESS;
  const child=spawn(process.execPath,['server/index.mjs'],{env,stdio:['ignore','pipe','pipe']});
  let output='';
  const started=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('服务没有在超时前启动：'+output)),8000);
    child.stdout.on('data',chunk=>{output+=chunk;if(output.includes('JF Studio')){clearTimeout(timer);resolve();}});
    child.stderr.on('data',chunk=>{output+=chunk;});
    child.once('exit',code=>{clearTimeout(timer);reject(Error('服务提前退出 '+(code??'signal')+'：'+output));});
  });
  try{
    await started;
    const exited=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('服务没有在中断后退出：'+output)),4000);
      child.once('exit',value=>{clearTimeout(timer);resolve(value);});
    });
    child.kill('SIGINT');
    const code=await exited;
    assert.equal(code,0);
  }finally{
    if(child.exitCode==null&&child.signalCode==null)child.kill('SIGKILL');
  }
});
