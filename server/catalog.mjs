import fs from 'node:fs/promises';
export async function readCatalog(){return JSON.parse(await fs.readFile('assets/component-catalog.json','utf8'));}
export async function designContext(prompt,code=''){
 const catalog=await readCatalog();const terms=prompt+' '+code;
 const matches=catalog.entries.filter(e=>e.semi&& (terms.toLowerCase().includes(e.semi.exportName.toLowerCase())||e.name.split(' ').some(s=>s.length>1&&terms.includes(s))));
 const names=new Set(['Button','Input','Table',...matches.map(e=>e.semi.exportName)]);
 const selected=catalog.entries.filter(e=>e.semi&&names.has(e.semi.exportName)).slice(0,8);
 // Deliberately send only public package declarations; raw company notes remain local.
 const publicApi=selected.map(e=>({component:e.semi.exportName,version:e.semi.version,declarations:e.semi.declarations.map(d=>({path:d.path,text:d.text.slice(0,6500),excerpt:d.text.length>6500}))}));
 const evidence=selected.map(e=>({family:e.name,semi:e.semi.exportName,sourceUrl:e.sourceUrl,currentNodeIds:e.components.filter(c=>c.status==='current-candidate').map(c=>c.id),excludedLegacyIds:e.components.filter(c=>c.status==='legacy').map(c=>c.id),level:e.semi.mappingLevel}));
 return {publicApi,evidence,coverage:catalog.coverage};
}
