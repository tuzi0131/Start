import {useEffect,useRef,useState,type ReactNode} from 'react';
import {BorderBeam} from 'border-beam';
import './start-composer.css';

type Props={value:string;busy:boolean;connected:boolean;placeholder?:string;submitLabel?:string;specLabel?:string;onChange:(value:string)=>void;onSubmit:()=>void;onStop:()=>void;onCatalog:()=>void;onSpec:()=>void;onProjects:()=>void;onHistory:()=>void};
// Keep the supplied Beam renderer, with a crisp stroke and quiet inner glow.
// Its focus animation remains active while typing; reduced motion uses a static edge.
const composerBeamCss=`
.shell .composer-input-beam[data-beam="{id}"]{--beam-stroke-opacity:3;--beam-inner-opacity:.20;--beam-bloom-opacity:.45}
html .shell .composer-input-beam[data-beam="{id}"][data-active]{animation:beam-spin-{id} 3.6s linear infinite,beam-fade-in-{id} .18s ease-out forwards!important}
html .shell .composer-input-beam[data-beam="{id}"][data-fading]{animation:beam-spin-{id} 3.6s linear infinite,beam-fade-out-{id} .16s ease-out forwards!important}
html .shell .composer-input-beam[data-beam="{id}"][data-paused]{animation-play-state:paused!important}
@media(prefers-reduced-motion:reduce){
 html .shell .composer-input-beam[data-beam="{id}"][data-active]{animation:beam-fade-in-{id} .001s linear forwards!important;--beam-angle-{id}:135deg!important}
 html .shell .composer-input-beam[data-beam="{id}"][data-fading]{animation:beam-fade-out-{id} .001s linear forwards!important;--beam-angle-{id}:135deg!important}
}
`;
const Plus=()=> <path d="M12 5v14M5 12h14"/>;
const Folder=()=> <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3Z"/>;
const Chevron=()=> <path d="m8 10 4 4 4-4"/>;
function Icon({children}:{children:ReactNode}){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>;}
const hintLines=['做一个带搜索和筛选的列表页','做一个分组字段的表单页','做一个客户详情页','做一个任务工作台','做一个带指标和趋势的仪表盘'];
const staticHint='今天，想把什么想法变成界面？';
type HintPhase='typing'|'holding'|'deleting'|'pausing';
function useReducedMotion(){
  const [reduced,setReduced]=useState(false);
  useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const apply=()=>setReduced(media.matches);apply();media.addEventListener('change',apply);return()=>media.removeEventListener('change',apply);},[]);
  return reduced;
}
function ComposerHint(){
  const reduced=useReducedMotion();
  const [index,setIndex]=useState(0);
  const [count,setCount]=useState(0);
  const [phase,setPhase]=useState<HintPhase>('typing');
  useEffect(()=>{
    if(reduced)return;
    const text=hintLines[index];
    const delay=phase==='holding'?1900:phase==='pausing'?320:phase==='deleting'?22:42;
    const timer=window.setTimeout(()=>{
      if(phase==='typing'){if(count<text.length)setCount(count+1);else setPhase('holding');}
      else if(phase==='holding')setPhase('deleting');
      else if(phase==='deleting'){if(count>0)setCount(count-1);else setPhase('pausing');}
      else{setIndex((index+1)%hintLines.length);setCount(0);setPhase('typing');}
    },delay);
    return()=>window.clearTimeout(timer);
  },[reduced,index,count,phase]);
  const text=reduced?hintLines[0]:hintLines[index].slice(0,count);
  return <div className="start-composer-hint" aria-hidden="true"><span>{text}</span>{!reduced&&<span className="start-composer-hint-caret"/>}</div>;
}

export function StartComposer({value,busy,connected,placeholder,submitLabel,specLabel='JF Matrix',onChange,onSubmit,onStop,onCatalog,onSpec,onProjects,onHistory}:Props){
  const textarea=useRef<HTMLTextAreaElement>(null),fileInput=useRef<HTMLInputElement>(null),workspace=useRef<HTMLDetailsElement>(null);
  const latest=useRef({value,busy});latest.current={value,busy};
  const [fileError,setFileError]=useState(''),[inputFocused,setInputFocused]=useState(false);
  useEffect(()=>{const el=textarea.current;if(el){el.style.height='0px';el.style.height=Math.max(94,Math.min(el.scrollHeight,220))+'px';}},[value]);
  useEffect(()=>{
    const outside=(event:PointerEvent)=>{if(workspace.current&&!workspace.current.contains(event.target as Node))workspace.current.open=false;};
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'&&workspace.current?.open){workspace.current.open=false;workspace.current.querySelector('summary')?.focus();}};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[]);
  async function importText(file?:File){
    if(!file)return;setFileError('');
    if(!/\.(txt|md)$/i.test(file.name)){setFileError('请选择 .txt 或 .md 需求文件。');return;}
    if(file.size>64000){setFileError('文件过大，请使用 64 KB 以内的需求文本。');return;}
    try{
      const text=(await file.text()).replace(/^\uFEFF/,'').trim();
      if(!textarea.current)return;
      const next=[latest.current.value.trimEnd(),text].filter(Boolean).join('\n\n');
      if(next.length>12000){setFileError('合并后超过 12,000 字，请精简需求后再导入。');return;}
      onChange(next);textarea.current.focus();
    }catch{setFileError('文件读取失败，请重试。');}
  }
  function openWorkspace(action:()=>void){if(workspace.current)workspace.current.open=false;action();}
  const typingHint=!placeholder&&!value&&!busy&&!inputFocused;
  return <div className="start-composer" aria-busy={busy}>
    <BorderBeam className="composer-input-beam" size="md" colorVariant="colorful" theme="dark" borderRadius={20} duration={3.6} strength={.95} brightness={1.5} saturation={1.05} glowSize={.65} staticColors active={inputFocused} css={composerBeamCss} onFocusCapture={()=>setInputFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setInputFocused(false);}}>
    <div className="start-composer-surface" onClick={event=>{if(event.target===event.currentTarget)textarea.current?.focus();}}>
      {typingHint&&<ComposerHint/>}
      <textarea ref={textarea} aria-label="产品需求" aria-describedby="start-composer-help" placeholder={placeholder||(typingHint?'':staticHint)} value={value} maxLength={12000} onChange={event=>onChange(event.target.value)} onKeyDown={event=>{if((event.metaKey||event.ctrlKey)&&event.key==='Enter'&&!event.nativeEvent.isComposing&&!event.repeat){event.preventDefault();if(value.trim())onSubmit();}}}/>
      <div className="start-composer-toolbar">
        <div className="start-composer-tools">
          <input ref={fileInput} type="file" accept=".txt,.md,text/plain,text/markdown" hidden onChange={event=>{void importText(event.target.files?.[0]);event.target.value='';}}/>
          <button className="composer-tool" type="button" aria-label="导入需求文本" title="导入需求文本（.txt / .md）" onClick={()=>fileInput.current?.click()}><Icon><Plus/></Icon></button>
          <button className="composer-tool" type="button" aria-label="查看设计规范" title="JF Matrix · Semi Design" onClick={onCatalog}><Icon><path d="M12 3a9 9 0 0 0 0 18h1.5a2.5 2.5 0 0 0 1.7-4.3.9.9 0 0 1 .7-1.5H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="10" r=".75"/><circle cx="10.5" cy="6.8" r=".75"/><circle cx="15" cy="7.2" r=".75"/><circle cx="17.3" cy="10.7" r=".75"/></Icon></button>
          <span className="composer-model" title="当前生成模型：GPT-6 Astra"><Icon><ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(-40 12 12)"/><circle cx="12" cy="12" r="7"/></Icon><span>GPT-6 Astra</span></span>
        </div>
        <div className="start-composer-actions">
          <span className={'composer-agent '+(connected?'is-connected':'')} aria-label={connected?'Codex 已登录':'Codex 未连接'} title={connected?'Codex 已登录':'请检查 Codex 连接'}><i/><Icon><path d="m8 8 4 4-4 4m6 0h3"/></Icon></span>
          <button className={'composer-send'+((busy&&!value.trim())?' is-running':value.trim()?' is-ready':'')} type="button" disabled={!busy&&!value.trim()} aria-label={busy&&!value.trim()?'停止生成':busy?'发送':(submitLabel||'开始生成')} title={busy&&!value.trim()?'停止生成':(busy?'发送':(submitLabel||'开始生成'))+' · ⌘ / Ctrl + Enter'} onClick={busy&&!value.trim()?onStop:onSubmit}>{busy&&!value.trim()?<span className="composer-send-mark" aria-hidden="true"/>:<Icon><path d="M12 19V5m-6 6 6-6 6 6"/></Icon>}</button>
        </div>
      </div>
      {fileError&&<p className="composer-file-error" role="alert">{fileError}</p>}
    </div>
    </BorderBeam>
    <div className="start-composer-base">
      <div className="start-composer-meta">
      <details ref={workspace} className="composer-workspace">
        <summary aria-label="工作空间"><Icon><Folder/></Icon><span>个人工作空间</span><Icon><Chevron/></Icon></summary>
        <div className="composer-workspace-menu"><span className="workspace-current">当前空间 · 本机</span><button type="button" onClick={()=>openWorkspace(onProjects)}>查看项目 <span aria-hidden="true">↗</span></button><button type="button" onClick={()=>openWorkspace(onHistory)}>查看任务历史 <span aria-hidden="true">↗</span></button></div>
      </details>
      <button className="composer-spec" type="button" title="当前设计规范" onClick={onSpec}><Icon><path d="M4 5h16M4 12h10M4 19h7"/></Icon><span>{specLabel}</span></button>
      </div>
      <span id="start-composer-help">⌘ / Ctrl + Enter 生成</span>
    </div>
  </div>;
}
