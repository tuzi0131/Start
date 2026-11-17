#!/usr/bin/env node
import fs from 'node:fs';
import readline from 'node:readline';
const stateFile=process.env.FAKE_APP_SERVER_STATE;
const state=stateFile&&fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile,'utf8')):{sessions:{}};
function save(){if(stateFile)fs.writeFileSync(stateFile,JSON.stringify(state));}
function session(id){return state.sessions[id]||(state.sessions[id]={turns:[],active:null});}
const input=readline.createInterface({input:process.stdin});
function send(message){process.stdout.write(JSON.stringify(message)+'\n');}
function textOf(params){return params?.input?.find(item=>item.type==='text')?.text||'';}
input.on('line',line=>{
  const message=JSON.parse(line);
  if(message.method==='initialized')return;
  if(message.method==='initialize'){send({id:message.id,result:{userAgent:'codex/0.166.0',platformFamily:'test',platformOs:'test'}});return;}
  if(message.method==='thread/start'){
    const id='thr_'+Object.keys(state.sessions).length;
    state.lastDeveloperInstructions=message.params?.developerInstructions||'';
    session(id);save();
    send({id:message.id,result:{thread:{id,sessionId:id,status:'idle'}}});
    send({method:'thread/started',params:{thread:{id}}});
    return;
  }
  if(message.method==='thread/resume'){send({id:message.id,result:{thread:{id:message.params.threadId,status:'idle'}}});return;}
  if(message.method==='thread/turns/list'){send({id:message.id,result:{turns:session(message.params.threadId).turns.map(turn=>({id:turn.id,status:turn.status}))}});return;}
  if(message.method==='turn/start'){
    const current=session(message.params.threadId);
    const text=textOf(message.params);
    if(text.includes('启动失败一次')&&!current.failedOnce){current.failedOnce=true;save();send({id:message.id,error:{code:-32000,message:'turn start failed once'}});return;}
    const turn={id:'turn_'+(current.turns.length+1),status:'inProgress',text};
    current.turns.push(turn);current.active=turn.id;save();
    send({id:message.id,result:{turn:{id:turn.id,status:turn.status}}});
    send({method:'turn/started',params:{threadId:message.params.threadId,turn:{id:turn.id,status:'inProgress'}}});
    if(turn.text.includes('竞态')){current.active=null;save();return;}
    if(turn.text.includes('保持运行'))return;
    if(turn.text.includes('工具')){
      send({method:'item/started',params:{threadId:message.params.threadId,turnId:turn.id,item:{id:'call_1',type:'mcpToolCall',tool:'typecheck_design'}}});
      send({method:'item/completed',params:{threadId:message.params.threadId,turnId:turn.id,item:{id:'call_1',type:'mcpToolCall',tool:'typecheck_design',status:'completed',result:{content:[{type:'text',text:'{"ok":true,"source":"App.tsx"}'}]}}}});
      send({method:'item/agentMessage/delta',params:{threadId:message.params.threadId,turnId:turn.id,itemId:'msg_1',delta:'已根据类型错误改完。'}});
    }else send({method:'item/agentMessage/delta',params:{threadId:message.params.threadId,turnId:turn.id,itemId:'msg_1',delta:'只讨论，不生成。'}});
    turn.status='completed';current.active=null;save();
    send({method:'turn/completed',params:{threadId:message.params.threadId,turn:{id:turn.id,status:'completed'}}});
    return;
  }
  if(message.method==='turn/steer'){
    state.lastSteerText=textOf(message.params);
    save();
    const current=session(message.params.threadId);
    if(current.active!==message.params.expectedTurnId){send({id:message.id,error:{code:-32600,message:'expectedTurnId does not match the active turn'}});return;}
    send({id:message.id,result:{turnId:current.active}});
    return;
  }
  if(message.method==='turn/interrupt'){
    const current=session(message.params.threadId);
    const turn=current.turns.find(item=>item.id===message.params.turnId);
    if(turn)turn.status='interrupted';
    if(current.active===message.params.turnId)current.active=null;
    save();
    send({id:message.id,result:{}});
    send({method:'turn/completed',params:{threadId:message.params.threadId,turn:{id:message.params.turnId,status:'interrupted'}}});
  }
});
