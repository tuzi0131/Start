import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {compile} from './compiler.mjs';
import {typecheck} from './typecheck.mjs';
import {inspectPreview} from './inspection.mjs';
import {designContext} from './catalog.mjs';
export const model=process.env.AGENT_MODEL||'gpt-6-astra';
export function execute(args,input,cwd,timeout=240000){return new Promise((resolve,reject)=>{const child=spawn(process.env.CODEX_BIN||path.resolve('node_modules/.bin/codex'),args,{cwd,env:{...process.env,RUST_LOG:"error"},stdio:['pipe','pipe','pipe']});let out='',err='';const timer=setTimeout(()=>{child.kill('SIGTERM');reject(Error('执行超时，请缩小需求后重试'));},timeout);child.stdout.on('data',x=>{out+=x;if(out.length>2000000)child.kill();});child.stderr.on('data',x=>err=(err+x).slice(-4000));child.on('error',e=>{clearTimeout(timer);reject(e)});child.on('close',n=>{clearTimeout(timer);n===0?resolve(out||err):reject(Error(err||'Codex 执行失败 '+n));});child.stdin.end(input);});}
export async function generate({prompt,previous,onStage}){
 const cwd=await fs.mkdtemp(path.resolve('data/job-'));
 const schema=path.resolve('server/schema.json');const output=path.join(cwd,'output.json');
 const context=await designContext(prompt,previous);
 const mapping=await fs.readFile('assets/semi-mapping.json','utf8');
 let task='你是个人 B 端设计执行 Agent。直接生成完整可交互的单文件 React TSX default export App。使用 React 18 与 @douyinfe/semi-ui、@douyinfe/semi-icons；仅允许这两个包、react、react-dom/client、react/jsx-runtime 导入。禁止其他文件导入、网络请求、外部图片、eval、文件系统和命令执行，不调用工具。所有数据为明确标注的示例；业务规则不明则列入 assumptions。实现本地搜索、筛选等交互。使用 var(--semi-color-*)。不可使用 Legacy 组件；布局建议尚未发布，不作为强制规范。JF Matrix 初始语义映射：'+mapping+'\n可核实的开源 Semi API 声明（原始公司组件说明未发送）：'+JSON.stringify(context.publicApi)+'\n使用独立 TextArea 导出；不要假设 Input.TextArea、Input.Password、Table.Cell 等设计命名是实际 React API。严格遵守类型声明，不要用 any 绕过类型问题。\n根据需求自行拆解、生成，summary 用中文说明。\n需求：'+prompt+'\n上一版：'+(previous||'无');
 try{for(let attempt=0;attempt<3;attempt++){
 onStage(attempt?'修复类型或运行错误（'+attempt+'/2）':'GPT-6 Astra 正在拆解与生成');
 await execute(['exec','--ignore-user-config','--ephemeral','--skip-git-repo-check','--sandbox','read-only','-c','approval_policy="never"','-m',model,'--output-schema',schema,'-o',output,'-'],task,cwd);
 const result=JSON.parse(await fs.readFile(output,'utf8'));
 if(typeof result.title!=='string'||typeof result.code!=='string'||!Array.isArray(result.assumptions))throw Error('Agent 返回格式不完整');
 try{
 onStage('编译 React 与 Semi，检查导入');const html=await compile(result.code);
 onStage('校验实际 Semi 属性与 TypeScript 类型');await typecheck(result.code,cwd);
 onStage('自动截图与运行检查：桌面 / 手机');const inspection=await inspectPreview(html);
 if(inspection.report.status==='failed')throw Error('浏览器运行检查失败：'+JSON.stringify({errors:inspection.report.runtimeErrors,empty:inspection.report.viewports.filter(v=>v.empty).map(v=>v.name)}));
 return {...result,html,inspection,designEvidence:context.evidence};
 }catch(e){if(attempt===2||/浏览器检查不可用|超过 45 秒/.test(e.message))throw e;task+='\n类型、编译或运行检查失败，请修复并返回完整代码：'+String(e)+'\n原代码：'+result.code;}

 }}finally{await fs.rm(cwd,{recursive:true,force:true});}
}
