/* Workbench thread: a borderless document flow. The user's request stays in a
 * bubble (a request is one discrete object); Start's reply is plain prose, with
 * the reasoning chain rendered as a thought list. Built from the shared
 * components/ui primitives so folding, spinners and focus rings are not
 * reimplemented here. */
import React from 'react';
import {Button,Disclosure,Spinner} from './components/ui';
import {HugeiconsIcon} from '@hugeicons/react';
import {Tick02Icon,Cancel01Icon} from '@/lib/hugeicons';
import './workspace-chat.css';

/** One turn in the thread: a user request followed by what Start did about it. */
export function ChatThread({children}:{children:React.ReactNode}){
 return <div className="ui-chat-thread">{children}</div>;
}

export function ChatTurn({children}:{children:React.ReactNode}){
 return <div className="ui-chat-turn">{children}</div>;
}

/** The user's request. Like Codex: right-aligned with a filled bubble, because a
 *  request is a single discrete object. Start's reply stays bubble-free prose. */
export function ChatUser({children,time}:{children:React.ReactNode;time?:string}){
 return <div className="ui-chat-user">
  <div className="ui-chat-user-stack">
   <div className="ui-chat-role is-user">你{time&&<span>{time}</span>}</div>
   <div className="ui-chat-user-body">{children}</div>
  </div>
 </div>;
}

/** A reply from Start. No bubble: the label plus prose is enough to read as the
 *  assistant side, which keeps long answers from being boxed in. */
export function ChatReply({label,meta,children}:{label:string;meta?:React.ReactNode;children:React.ReactNode}){
 return <article className="ui-chat-reply">
  <div className="ui-chat-role">{label}{meta&&<span>{meta}</span>}</div>
  {children}
 </article>;
}

export function LiveText({text,streaming}:{text:string;streaming:boolean}){
 return <p className="ui-chat-text">{text}{streaming&&<span aria-hidden="true" className="ui-chat-caret"/>}</p>;
}

export type ChatThoughtStatus='loading'|'success'|'error'|'abort';

/** One step of reasoning. Mirrors Ant Design X's ThoughtChain item: a title, an
 *  optional description, a status icon, and collapsible content or children. */
export type ChatThought={
 id:string;
 title:string;
 description?:string;
 content?:string;
 footer?:string;
 status:ChatThoughtStatus;
 mono?:boolean;
 /** Nested steps, rendered indented under this one. */
 children?:ChatThought[];
};

function ThoughtStatus({status}:{status:ChatThoughtStatus}){
 if(status==='loading')return <span className="ui-chat-thought-icon is-loading"><Spinner className="ui-chat-thought-spinner"/></span>;
 return <span className={'ui-chat-thought-icon is-'+status} aria-hidden="true">
  {status==='success'
   ?<HugeiconsIcon icon={Tick02Icon} strokeWidth={1.8}/>
   :<HugeiconsIcon icon={Cancel01Icon} strokeWidth={1.6}/>}
 </span>;
}

/** A chain node. The connector line is drawn by CSS on the item, so nested
 *  chains inherit it without extra markup. */
function ThoughtRow({item}:{item:ChatThought}){
 return <>
  <ThoughtStatus status={item.status}/>
  <span className="ui-chat-thought-copy">
   <span className="ui-chat-thought-title">{item.title}</span>
   {item.description&&<span className={'ui-chat-thought-desc'+(item.mono?' is-mono':'')}>{item.description}</span>}
  </span>
  {item.footer&&<span className="ui-chat-thought-footer">{item.footer}</span>}
 </>;
}

function ThoughtItem({item}:{item:ChatThought}){
 const nested=item.children?.length?<ul className="ui-chat-thought-list">{[...item.children].map(child=><ThoughtItem key={child.id} item={child}/>)}</ul>:null;
 const body=<>{item.content&&<p className="ui-chat-thought-content">{item.content}</p>}{nested}</>;
 const expandable=!!(item.content||item.children?.length);
 return <li className={'ui-chat-thought is-'+item.status}>
  {expandable
   ?<Disclosure className="ui-chat-thought-disclosure" label={<ThoughtRow item={item}/>}>{body}</Disclosure>
   :<div className="ui-chat-thought-row"><ThoughtRow item={item}/></div>}
 </li>;
}

/** The reasoning chain: a collapsible list of steps with status and nesting.
 *  Folding comes from the shared Disclosure primitive. */
export function ThoughtChain({steps,header,defaultOpen=true}:{steps:ChatThought[];header:string;defaultOpen?:boolean}){
 const failed=steps.filter(step=>step.status==='error').length;
 return <section className="ui-chat-thought-run">
  <Disclosure className="ui-chat-thought-chain" defaultOpen={defaultOpen} label={
   <>
    <span className="ui-chat-thought-head-title">{header}</span>
    {failed>0&&<span className="ui-chat-thought-badge">{failed} 步未通过</span>}
   </>
  }>
   <ul className="ui-chat-thought-list is-root">{[...steps].map(step=><ThoughtItem key={step.id} item={step}/>)}</ul>
  </Disclosure>
 </section>;
}

export type ChatFile={name:string;meta:string;onOpen:()=>void;current?:boolean};

export function FileChips({files,label}:{files:ChatFile[];label:string}){
 return <div className="ui-chat-files" role="group" aria-label={label}><span className="ui-chat-files-label">{label}</span>{files.map(file=><Button variant="bare" key={file.name} aria-pressed={file.current||undefined} onClick={file.onOpen}><span>{file.name}</span><span>{file.meta}</span></Button>)}</div>;
}
