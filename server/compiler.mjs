import {build} from 'esbuild';
import fs from 'node:fs/promises';
const allowed=new Set(['react','react-dom/client','react/jsx-runtime','@douyinfe/semi-ui','@douyinfe/semi-icons']);
export async function compile(code){
 if(typeof code!=='string'||code.length>120000)throw Error('代码为空或超过 120KB');
 const result=await build({stdin:{contents:"import App from 'generated-view';import React from 'react';import{createRoot}from'react-dom/client';createRoot(document.getElementById('app')).render(React.createElement(App));",resolveDir:process.cwd()},loader:{'.css':'empty'},logLevel:'silent',bundle:true,write:false,format:'iife',platform:'browser',minify:true,define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'generated-imports',setup(b){
 b.onResolve({filter:/^generated-view$/},()=>({path:'Generated.tsx',namespace:'generated'}));
 b.onLoad({filter:/.*/,namespace:'generated'},()=>({contents:code,loader:'tsx',resolveDir:process.cwd()}));
 b.onResolve({filter:/.*/,namespace:'generated'},args=>{if(!allowed.has(args.path))return {errors:[{text:'不允许导入 '+args.path}]};});
 }}]});
 const js=result.outputFiles[0].text;
 const css=await fs.readFile('node_modules/@douyinfe/semi-ui/dist/css/semi.min.css','utf8')+'\n'+await fs.readFile('assets/theme.css','utf8');
 const safe=s=>s.replace(/<\/script/gi,'<\\/script');
 return '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'"><style>'+css+'\nbody{margin:0;padding:24px;font-family:system-ui;background:var(--semi-color-bg-0);color:var(--semi-color-text-0)}</style></head><body><div id="app"></div><script>window.onerror=function(m){document.getElementById("app").textContent="预览运行错误："+m;parent.postMessage({type:"preview-error",message:String(m)},"*")};'+safe(js)+'</script></body></html>';
}
