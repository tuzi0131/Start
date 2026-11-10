import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync(new URL('../assets/figma-tokens.json',import.meta.url)));
const name=v=>v.codeSyntax?.WEB?.match(/--[\w-]+/)?.[0]||'--jf-'+v.id.replace(/\W/g,'-');
const byId=new Map(data.variables.map(v=>[v.id,v]));
const map={
 'color-primary':'color-fill-brand','color-primary-hover':'color-fill-brand-hover','color-primary-active':'color-fill-brand-active',
 'color-primary-light-default':'color-fill-brand-subtle','color-primary-light-hover':'color-fill-brand-subtle-hover','color-primary-light-active':'color-fill-brand-subtle-active',
 'color-bg-0':'color-bg-page','color-bg-1':'color-bg-container','color-bg-2':'color-bg-elevated','color-bg-3':'color-bg-elevated','color-bg-4':'color-bg-elevated',
 'color-text-0':'color-text-primary','color-text-1':'color-text-secondary','color-text-2':'color-text-tertiary','color-text-3':'color-text-disabled',
 'color-border':'color-border-default','color-link':'color-text-brand','color-link-hover':'color-text-brand-hover',
 'color-fill-0':'color-fill-subtle','color-fill-1':'color-fill-hover','color-fill-2':'color-fill-active',
 'color-disabled-bg':'color-bg-disabled','color-disabled-text':'color-text-disabled',
 'color-success':'color-fill-success','color-warning':'color-fill-warning','color-danger':'color-fill-danger','color-info':'color-fill-info'
};
const refs=new Set(data.variables.map(name));
for(const target of Object.values(map))if(!refs.has('--ds-'+target))throw Error('Missing '+target);
let aliases=0;
function value(v,mode){
 const c=data.collections.find(c=>c.id===v.variableCollectionId);
 const m=c.modes.find(m=>mode==='dark'&&/dark/i.test(m.name))?.modeId||c.defaultModeId;
 const x=v.valuesByMode[m];
 if(x?.type==='VARIABLE_ALIAS'){aliases++; if(!byId.has(x.id))throw Error('Missing alias '+x.id);return 'var('+name(byId.get(x.id))+')';}
 if(v.resolvedType==='COLOR')return 'rgba('+[x.r,x.g,x.b].map(n=>Math.round(n*255)).join(',')+','+x.a+')';
 if(typeof x==='number')return String(x)+(/opacity|weight|line-height-ratio|z-index/i.test(name(v))?'':'px');
 return JSON.stringify(x);
}
const css=['light','dark'].map(mode=>(mode==='light'?':root, body':'body[theme-mode="dark"]')+' {\n'+data.variables.map(v=>'  '+name(v)+': '+value(v,mode)+';').join('\n')+'\n'+Object.entries(map).map(([s,t])=>'  --semi-'+s+': var(--ds-'+t+');').join('\n')+'\n}').join('\n');
fs.writeFileSync(new URL('../assets/theme.css',import.meta.url),css);
fs.writeFileSync(new URL('../assets/semi-mapping.json',import.meta.url),JSON.stringify({status:'initial semantic mapping; component dimensions require review',map,unmapped:data.variables.filter(v=>!Object.values(map).some(t=>name(v)==='--ds-'+t)).map(v=>v.id)},null,2));
console.log(data.variables.length+' variables, '+Object.keys(map).length+' Semi mappings; '+aliases+' alias references preserved across themes');
