import {useEffect,useId,useState,type KeyboardEvent,type MouseEvent,type ReactNode} from 'react';
import {HugeiconsIcon} from '@hugeicons/react';
import {Delete02Icon,Folder01Icon,FolderOpenIcon,PencilEdit01Icon,PlusSignIcon} from '@/lib/hugeicons';
import {Tooltip} from '@douyinfe/semi-ui';
import {Button,Dialog,Field,FieldError,FieldGroup,FieldLabel,Input,Textarea} from './components/ui';
import './task-folders.css';

export type Folder={id:string;name:string;description:string;createdAt:string};
export type Library={folders:Folder[];placements:Record<string,string>};
export type FolderTask={ref:string;title:string;text:string;selected:boolean;detail?:string;onOpen:()=>void};

export function groupTasks<T extends {ref:string;text:string}>(folders:Folder[],placements:Record<string,string>,items:T[],query:string){
  const needle=query.trim().toLocaleLowerCase();
  const buckets=new Map(folders.map(folder=>[folder.id,[] as T[]]));
  const loose:T[]=[];
  for(const item of items){
    const bucket=buckets.get(placements[item.ref]||'');
    if(bucket)bucket.push(item);else loose.push(item);
  }
  const visible=folders.flatMap(folder=>{
    const all=buckets.get(folder.id)||[];
    const named=!needle||folder.name.toLocaleLowerCase().includes(needle);
    const shown=named?all:all.filter(item=>item.text.toLocaleLowerCase().includes(needle));
    if(needle&&shown.length===0)return [];
    return [{folder,items:shown}];
  });
  return {folders:visible,loose:needle?loose.filter(item=>item.text.toLocaleLowerCase().includes(needle)):loose};
}

function stopEscape(event:KeyboardEvent){if(event.key==='Escape')event.stopPropagation();}
/** The menu is a native <details>; close it before the dialog takes focus. */
function closeMenu(event:MouseEvent<HTMLButtonElement>){event.currentTarget.closest('details')?.removeAttribute('open');}
/** Native <details> only closes from its summary; close open menus on outside
 * press, on Escape, and when another menu opens. */
export function useDismissableMenus(){
  useEffect(()=>{
    function closeAll(except?:Element|null){
      document.querySelectorAll<HTMLDetailsElement>('details[open].folder-move').forEach(menu=>{
        if(except&&menu.contains(except))return;
        menu.removeAttribute('open');
      });
    }
    function onPointerDown(event:PointerEvent){
      closeAll(event.target as Element|null);
    }
    function onKeyDown(event:globalThis.KeyboardEvent){
      if(event.key!=='Escape')return;
      const open=[...document.querySelectorAll<HTMLDetailsElement>('details[open].folder-move')];
      if(!open.length)return;
      closeAll(null);
      const summary=open[0].querySelector('summary');
      summary?.focus();
    }
    function onToggle(event:Event){
      const target=event.target;
      if(!(target instanceof HTMLDetailsElement)||!target.classList.contains('folder-move')||!target.open)return;
      closeAll(target);
    }
    document.addEventListener('pointerdown',onPointerDown,true);
    document.addEventListener('keydown',onKeyDown);
    document.addEventListener('toggle',onToggle,true);
    return()=>{
      document.removeEventListener('pointerdown',onPointerDown,true);
      document.removeEventListener('keydown',onKeyDown);
      document.removeEventListener('toggle',onToggle,true);
    };
  },[]);
}
function messageOf(error:unknown){return error instanceof Error?error.message:String(error);}
function composing(event:KeyboardEvent){return event.nativeEvent.isComposing||event.keyCode===229;}

export function FolderCreate({folders,onCreate,label='新建项目',theme,icon=false}:{folders:Folder[];onCreate:(name:string,description:string)=>Promise<void>;label?:string;theme?:'solid'|'borderless';icon?:boolean}){
  const nameId=useId(),noteId=useId();
  const [open,setOpen]=useState(false),[name,setName]=useState(''),[description,setDescription]=useState(''),[error,setError]=useState(''),[pending,setPending]=useState(false);
  function close(){if(pending)return;setOpen(false);setName('');setDescription('');setError('');}
  async function commit(){
    if(pending)return;
    const text=name.trim().replace(/\s+/g,' ');
    const note=description.trim().replace(/\s+/g,' ');
    if(!text){setError('请填写项目名称');return;}
    if(folders.some(folder=>folder.name===text)){setError('已经有同名项目');return;}
    if(note.length>120){setError('项目描述需要 120 个字以内');return;}
    setPending(true);setError('');
    try{await onCreate(text,note);setOpen(false);setName('');setDescription('');}catch(reason){setError(messageOf(reason));}finally{setPending(false);}
  }
  return <>
    {icon
      ?<Button variant="bare" className="side-section-action" aria-label={label} title={label} onClick={()=>setOpen(true)}><HugeiconsIcon icon={PlusSignIcon} strokeWidth={1.5} aria-hidden="true"/></Button>
      :<Button variant={theme==='borderless'?'ghost':'default'} className="folder-add" onClick={()=>setOpen(true)}>{label}</Button>}
    <Dialog open={open} title="新建项目" onClose={close}>
      <form className="grid gap-4" onSubmit={event=>{event.preventDefault();void commit();}} onKeyDown={event=>{if(event.key==='Enter'&&composing(event))event.preventDefault();}}>
        <FieldGroup>
          <Field data-invalid={error==='请填写项目名称'?true:undefined}>
            <FieldLabel htmlFor={nameId}>项目名称</FieldLabel>
            <Input id={nameId} value={name} maxLength={40} autoFocus placeholder="例如：客户管理" aria-invalid={error==='请填写项目名称'?true:undefined} onChange={event=>setName(event.target.value)}/>
          </Field>
          <Field data-invalid={error==='项目描述需要 120 个字以内'?true:undefined}>
            <FieldLabel htmlFor={noteId}>项目描述</FieldLabel>
            <Textarea id={noteId} value={description} maxLength={120} placeholder="可选，说明这个项目包含什么" aria-invalid={error==='项目描述需要 120 个字以内'?true:undefined} onChange={event=>setDescription(event.target.value)}/>
          </Field>
          <FieldError>{error}</FieldError>
        </FieldGroup>
        <div className="ui-dialog-actions"><Button type="button" variant="secondary" onClick={close}>取消</Button><Button type="submit" variant="default" loading={pending}>创建</Button></div>
      </form>
    </Dialog>
  </>;
}

export function FolderActions({folder,folders,onRename,onDelete,variant='menu'}:{folder:Folder;folders:Folder[];onRename:(id:string,name:string)=>Promise<void>;onDelete:(id:string)=>Promise<void>;variant?:'menu'|'row'}){
  const nameId=useId();
  const [editing,setEditing]=useState(false),[confirming,setConfirming]=useState(false),[name,setName]=useState(folder.name),[error,setError]=useState(''),[pending,setPending]=useState(false);
  function begin(){setName(folder.name);setError('');setEditing(true);}
  function cancel(){if(pending)return;setEditing(false);setName(folder.name);setError('');}
  async function save(){
    const text=name.trim().replace(/\s+/g,' ');
    if(pending)return;
    if(!text){setError('请填写项目名称');return;}
    if(folders.some(item=>item.id!==folder.id&&item.name===text)){setError('已经有同名项目');return;}
    setPending(true);setError('');
    try{await onRename(folder.id,text);setEditing(false);}catch(reason){setError(messageOf(reason));}finally{setPending(false);}
  }
  function askRemove(){setError('');setConfirming(true);}
  async function remove(){
    if(pending)return;
    setPending(true);setError('');
    try{await onDelete(folder.id);setConfirming(false);}catch(reason){setError(messageOf(reason));}finally{setPending(false);}
  }
  const dialogs=<>
    <Dialog open={editing} title="重命名项目" onClose={cancel}>
      <form className="grid gap-4" onSubmit={event=>{event.preventDefault();void save();}} onKeyDown={event=>{if(event.key==='Enter'&&composing(event))event.preventDefault();}}>
        <Field>
          <FieldLabel htmlFor={nameId}>项目名称</FieldLabel>
          <Input id={nameId} value={name} maxLength={40} autoFocus aria-invalid={!!error||undefined} onChange={event=>setName(event.target.value)}/>
        </Field>
        <FieldError>{error}</FieldError>
        <div className="ui-dialog-actions"><Button type="button" variant="secondary" onClick={cancel}>取消</Button><Button type="submit" variant="default" loading={pending}>保存</Button></div>
      </form>
    </Dialog>
    <Dialog open={confirming} title="删除项目" onClose={()=>{if(!pending){setConfirming(false);setError('');}}}>
      <p className="ui-dialog-copy">删除项目「{folder.name}」？里面的任务会回到未归入项目，任务不会被删除。</p>
      <FieldError>{error}</FieldError>
      <div className="ui-dialog-actions"><Button type="button" variant="secondary" disabled={pending} onClick={()=>{setConfirming(false);setError('');}}>取消</Button><Button type="button" variant="destructive" loading={pending} onClick={()=>void remove()}>删除</Button></div>
    </Dialog>
  </>;
  if(variant==='row')return <>{dialogs}<span className="folder-actions is-row">
    <button type="button" className="row-action" aria-label={'编辑 '+folder.name} title="编辑" onClick={begin}><HugeiconsIcon icon={PencilEdit01Icon} strokeWidth={1.5} aria-hidden="true"/></button>
    <button type="button" className="row-action is-danger" aria-label={'删除 '+folder.name} title="删除" onClick={askRemove}><HugeiconsIcon icon={Delete02Icon} strokeWidth={1.5} aria-hidden="true"/></button>
  </span></>;
  return <span className="folder-actions"><details className="folder-move folder-manage" onKeyDown={stopEscape}>
    <summary aria-label={'项目操作：'+folder.name} title="更多操作"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/></svg></summary>
    <div className="folder-move-menu"><button type="button" onClick={event=>{closeMenu(event);begin();}}>重命名</button><button type="button" className="is-danger" onClick={event=>{closeMenu(event);askRemove();}}>删除</button></div>
  </details>{dialogs}</span>;
}

/** Row-level actions for a task: move it between projects, or delete it.
 *  Renders as two text buttons so the column reads as actions, not an icon rail. */
export function TaskRowActions({folders,current,title,ref_,onMove,onRemove}:{folders:Folder[];current:string|null;title:string;ref_:string;onMove:(folderId:string|null)=>void;onRemove:(ref:string)=>Promise<void>}){
  const [confirming,setConfirming]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState('');
  async function remove(){
    if(pending)return;
    setPending(true);setError('');
    try{await onRemove(ref_);setConfirming(false);}catch(reason){setError(messageOf(reason));}finally{setPending(false);}
  }
  return <span className="folder-actions is-row">
    <MoveMenu folders={folders} current={current} title={title} iconOnly onMove={onMove}/>
    <button type="button" className="row-action is-danger" aria-label={'删除 '+title} title="删除" onClick={()=>{setError('');setConfirming(true);}}><HugeiconsIcon icon={Delete02Icon} strokeWidth={1.5} aria-hidden="true"/></button>
    <Dialog open={confirming} title="删除任务" onClose={()=>{if(!pending)setConfirming(false);}}>
      <p className="ui-dialog-copy">{ref_.startsWith('chat:')
        ?`删除「${title}」？这个会话的对话记录、生成版本和截图都会被删除，无法恢复。`
        :`删除「${title}」？这个任务的全部版本、源码和截图都会被删除，无法恢复。`}</p>
      <FieldError>{error}</FieldError>
      <div className="ui-dialog-actions"><Button type="button" variant="secondary" disabled={pending} onClick={()=>setConfirming(false)}>取消</Button><Button type="button" variant="destructive" loading={pending} onClick={()=>void remove()}>删除</Button></div>
    </Dialog>
  </span>;
}

export function MoveMenu({folders,current,title,onMove,icon=false,trigger,iconOnly,onRemove}:{folders:Folder[];current:string|null;title:string;onMove:(folderId:string|null)=>void;icon?:boolean;trigger?:string;iconOnly?:boolean;onRemove?:()=>void}){
  if(!folders.length&&!onRemove)return null;
  function choose(event:MouseEvent<HTMLButtonElement>,folderId:string|null){
    event.preventDefault();
    event.currentTarget.closest('details')?.removeAttribute('open');
    onMove(folderId);
  }
  function remove(event:MouseEvent<HTMLButtonElement>){
    event.preventDefault();
    event.currentTarget.closest('details')?.removeAttribute('open');
    onRemove?.();
  }
  return <details className={'folder-move'+(icon?' is-icon':'')+(trigger?' is-text':'')} onKeyDown={stopEscape}>
    <summary aria-label={(trigger||'更多操作')+'：'+title} title={trigger?'移动到其他项目':onRemove?'更多操作':'移动到项目'}>{iconOnly
      ?<HugeiconsIcon icon={PencilEdit01Icon} strokeWidth={1.5} aria-hidden="true"/>
      :icon
        ?<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/></svg>
        :trigger||'移动'}</summary>
    <div className="folder-move-menu">
      {folders.length>0&&<button type="button" disabled={!current} aria-current={current?undefined:'true'} onClick={event=>choose(event,null)}>未归入项目</button>}
      {folders.map(folder=><button type="button" key={folder.id} disabled={current===folder.id} aria-current={current===folder.id?'true':undefined} onClick={event=>choose(event,folder.id)}>{folder.name}</button>)}
      {onRemove&&<><span className="folder-move-sep" aria-hidden="true"/><button type="button" className="is-danger" onClick={remove}>删除任务</button></>}
    </div>
  </details>;
}

/** Each project shows this many tasks until the user expands it. */
const FOLDER_PREVIEW=5;
const COLLAPSED_KEY='start.sidebar.collapsedFolders';
function readCollapsed():Record<string,boolean>{
  try{const raw=JSON.parse(localStorage.getItem(COLLAPSED_KEY)||'{}');return raw&&typeof raw==='object'?raw:{};}catch{return {};}
}
function FolderIcon({open}:{open:boolean}){
  return <HugeiconsIcon icon={open?FolderOpenIcon:Folder01Icon} strokeWidth={1.5} className="folder-icon" aria-hidden="true"/>;
}

export function SidebarTasks({folders,placements,items,query,onCreate,onRename,onDelete,onMove,onRemoveTask,children}:{folders:Folder[];placements:Record<string,string>;items:FolderTask[];query:string;onCreate:(name:string,description:string)=>Promise<void>;onRename:(id:string,name:string)=>Promise<void>;onDelete:(id:string)=>Promise<void>;onMove:(ref:string,folderId:string|null)=>Promise<void>;onRemoveTask?:(ref:string)=>Promise<void>;children?:ReactNode}){
  const [collapsed,setCollapsed]=useState<Record<string,boolean>>(readCollapsed),[expanded,setExpanded]=useState<Record<string,boolean>>({}),[error,setError]=useState(''),[removing,setRemoving]=useState<FolderTask|null>(null),[pending,setPending]=useState(false);
  const grouped=groupTasks(folders,placements,items,query);
  const visible=grouped.folders.reduce((count,section)=>count+section.items.length,0)+grouped.loose.length;
  const searching=!!query.trim();
  useEffect(()=>{try{localStorage.setItem(COLLAPSED_KEY,JSON.stringify(collapsed));}catch{/* private mode */}},[collapsed]);
  async function move(ref:string,folderId:string|null){setError('');try{await onMove(ref,folderId);}catch(reason){setError(messageOf(reason));}}
  async function remove(){
    if(!removing||pending||!onRemoveTask)return;
    setPending(true);
    try{await onRemoveTask(removing.ref);setRemoving(null);}catch(reason){setError(messageOf(reason));setRemoving(null);}finally{setPending(false);}
  }
  function row(item:FolderTask){
    const button=<Button variant="bare" aria-current={item.selected?'page':undefined} className={'project '+(item.selected?'selected':'')} onClick={item.onOpen}><span className="task-title" title={item.text}>{item.title}</span></Button>;
    const removable=!!onRemoveTask;
    return <div className="task-row" key={item.ref}>{item.detail?<Tooltip motion={false} position="rightTop" content={<div className="task-tooltip"><strong>{item.title}</strong><span>{item.detail}</span></div>}>{button}</Tooltip>:button}<MoveMenu icon folders={folders} current={placements[item.ref]||null} title={item.title} onMove={folderId=>{void move(item.ref,folderId);}} onRemove={removable?()=>setRemoving(item):undefined}/></div>;
  }
  function folderItems(id:string,list:FolderTask[]){
    // Searching, an explicit expand, or a selected task past the cut all show the full list.
    const full=searching||expanded[id]||list.slice(FOLDER_PREVIEW).some(item=>item.selected);
    const shown=full?list:list.slice(0,FOLDER_PREVIEW);
    return <div className="folder-items">
      {shown.map(row)}
      {!searching&&list.length>FOLDER_PREVIEW&&<button type="button" className="folder-more" aria-expanded={!!full} onClick={()=>setExpanded(state=>({...state,[id]:!full}))}>{full?'收起':'展开显示'}</button>}
    </div>;
  }
  const showProjects=!searching||grouped.folders.length>0;
  return <nav className="task-history" aria-label="任务历史">
    {children}
    {error&&<p className="folder-error" role="alert">{error}</p>}
    {showProjects&&<section className="side-section" aria-label="项目">
      <div className="side-section-head"><h3>项目</h3><FolderCreate folders={folders} icon onCreate={onCreate}/></div>
      {grouped.folders.map(section=>{
        const open=searching||!collapsed[section.folder.id];
        return <section className="folder-block" key={section.folder.id} aria-label={section.folder.name}>
          <div className="folder-head">
            <button type="button" className="folder-toggle" aria-expanded={open} onClick={()=>setCollapsed(state=>({...state,[section.folder.id]:!state[section.folder.id]}))}><FolderIcon open={open}/><em>{section.folder.name}</em></button>
            <FolderActions folder={section.folder} folders={folders} onRename={onRename} onDelete={onDelete}/>
          </div>
          {open&&(section.items.length?folderItems(section.folder.id,section.items):<p className="folder-empty">还没有任务</p>)}
        </section>;
      })}
      {folders.length===0&&<p className="folder-empty is-root">用项目整理相关任务</p>}
    </section>}
    {grouped.loose.length>0&&<section className="side-section" aria-label="最近">
      <div className="side-section-head"><h3>最近</h3></div>
      {grouped.loose.map(row)}
    </section>}
    {visible===0&&searching&&<p className="muted empty-list">没有匹配的任务。试试其他关键词。</p>}
    {items.length===0&&!searching&&<p className="muted empty-list">完成首次生成后，任务会保存在这里。</p>}
    <Dialog open={!!removing} title="删除任务" onClose={()=>{if(!pending)setRemoving(null);}}>
      <p className="ui-dialog-copy">{removing?.ref.startsWith('chat:')
        ?`删除「${removing?.title}」？这个会话的对话记录、生成版本和截图都会被删除，无法恢复。`
        :`删除「${removing?.title}」？这个任务的全部版本、源码和截图都会被删除，无法恢复。`}</p>
      <div className="ui-dialog-actions"><Button type="button" variant="secondary" disabled={pending} onClick={()=>setRemoving(null)}>取消</Button><Button type="button" variant="destructive" loading={pending} onClick={()=>void remove()}>删除</Button></div>
    </Dialog>
  </nav>;
}
