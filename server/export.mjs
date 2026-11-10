import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
export async function exportZip(project){const dir=await fs.mkdtemp(path.resolve('data/export-'));try{const pkg=JSON.parse(await fs.readFile('package.json','utf8'));const files={
'App.tsx':project.code,
'main.tsx':"import React from 'react';import{createRoot}from'react-dom/client';import App from './App';import './theme.css';createRoot(document.getElementById('root')!).render(<App/>);",
'index.html':'<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module" src="/main.tsx"></script></body></html>',
'package.json':JSON.stringify({name:'jf-generated-page',private:true,type:'module',scripts:{dev:'vite --host 127.0.0.1',build:'vite build'},dependencies:Object.fromEntries(['react','react-dom','@douyinfe/semi-ui','@douyinfe/semi-icons'].map(k=>[k,pkg.dependencies[k]])),devDependencies:{vite:pkg.devDependencies.vite,typescript:pkg.devDependencies.typescript}},null,2),
'README.md':'# '+project.title+'\n\n'+project.summary+'\n\n运行 npm install 然后 npm run dev。此导出在开发服务器中运行，不再具有工作台 iframe 的隔离。\n\n## 假设\n'+project.assumptions.map(s=>'- '+s).join('\n'),
'prompt.txt':project.prompt,
'preview.html':project.html,
 'theme.css':await fs.readFile('assets/theme.css','utf8')};if(project.inspection){files['inspection.json']=JSON.stringify(project.inspection.report,null,2);for(const view of ['desktop','mobile'])if(project.inspection.screenshots[view])files[view+'.png']=Buffer.from(project.inspection.screenshots[view],'base64');}if(project.designEvidence)files['design-evidence.json']=JSON.stringify(project.designEvidence,null,2);for(const [name,content]of Object.entries(files))await fs.writeFile(path.join(dir,name),content);await run('/usr/bin/zip',['-q','source.zip',...Object.keys(files)],{cwd:dir});return await fs.readFile(path.join(dir,'source.zip'));}finally{await fs.rm(dir,{recursive:true,force:true});}}
