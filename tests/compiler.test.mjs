import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import{compile}from'../server/compiler.mjs';
test('generated code bundles React hooks and Semi with network disabled',async()=>{const html=await compile("import React,{useState}from'react';import{Button}from'@douyinfe/semi-ui';export default function App(){const[n,setN]=useState(0);return <Button onClick={()=>setN(n+1)}>{n}</Button>}");assert.match(html,/connect-src 'none'/);await fs.writeFile('data/test-preview.html',html);});
test('arbitrary host file and network imports are rejected',async()=>{for(const p of ['node:fs','/etc/passwd','https://example.com/a.js','../package.json'])await assert.rejects(()=>compile(`import x from '${p}';export default function App(){return <div>{x}</div>}`));});
test('all alias targets exist',async()=>{const d=JSON.parse(await fs.readFile('assets/figma-tokens.json'));assert.equal(d.variables.length,506);const ids=new Set(d.variables.map(x=>x.id));for(const v of d.variables)for(const x of Object.values(v.valuesByMode))if(x?.type==='VARIABLE_ALIAS')assert.ok(ids.has(x.id));});
