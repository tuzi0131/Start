#!/usr/bin/env node
import readline from 'node:readline';
let stalled=false;
const input=readline.createInterface({input:process.stdin});
input.on('line',line=>{
  const message=JSON.parse(line);
  if(message.id==null)return;
  if(!stalled){stalled=true;return;}
  process.stdout.write(JSON.stringify({id:message.id,result:{ok:true}})+'\n');
});
