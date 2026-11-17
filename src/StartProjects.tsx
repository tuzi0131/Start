import {useEffect,useState} from 'react';
import {HugeiconsIcon} from '@hugeicons/react';
import {Folder01Icon,LayoutGridIcon,ListViewIcon} from '@/lib/hugeicons';
import {Button,SearchField,SelectField,Spinner,Table,TableBody,TableCell,TableHead,TableHeader,TableRow,TablePager} from './components/ui';
import {FolderActions,FolderCreate,MoveMenu,TaskRowActions,type Folder} from './task-folders';
import './start-projects.css';

type Version={id:string;prompt:string;updatedAt:string;inspection?:{report:{status:string};screenshots:Record<string,string>}};
type Group<T extends Version>={id:string;title:string;latest:T;versions:T[];legacy:boolean};
export type ProjectChat={id:string;title:string;text:string;at:string};
type Props<T extends Version>={groups:Group<T>[];chats:ProjectChat[];busy:boolean;activeId?:string;folders:Folder[];placements:Record<string,string>;openId:string|null;onOpenChange:(id:string|null)=>void;onOpen:(version:T)=>void;onOpenChat:(id:string)=>void;onNew:(folderId:string|null)=>void;onCreateFolder:(name:string,description:string)=>Promise<void>;onRenameFolder:(id:string,name:string)=>Promise<void>;onDeleteFolder:(id:string)=>Promise<void>;onMove:(ref:string,folderId:string|null)=>Promise<void>;onRemoveTask:(ref:string)=>Promise<void>};
type View='grid'|'list';
const viewKey='start-projects-view';
const statusLabel:Record<string,string>={passed:'检查通过',warnings:'检查有提示',failed:'检查失败'};
function readView():View{try{return localStorage.getItem(viewKey)==='list'?'list':'grid';}catch{return 'grid';}}
const formatTime=(value:string)=>new Date(value).toLocaleString('zh-CN',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
const matches=(query:string,...parts:string[])=>{const needle=query.trim().toLocaleLowerCase();return !needle||parts.join(' ').toLocaleLowerCase().includes(needle);};

function ProjectIcon(){return <span className="sp-project-icon" aria-hidden="true"><HugeiconsIcon icon={Folder01Icon} strokeWidth={1.5}/></span>;}

/** Project overview: cards open into the task list. Screenshots stay on task cards. */
export function StartProjects<T extends Version>({groups,chats,activeId,folders,placements,openId,onOpenChange,onOpen,onOpenChat,onNew,onCreateFolder,onRenameFolder,onDeleteFolder,onMove,onRemoveTask}:Props<T>){
  const [query,setQuery]=useState(''),[sort,setSort]=useState('recent'),[view,setView]=useState<View>(readView),[moveError,setMoveError]=useState(''),[moving,setMoving]=useState(false);
  const [projectPage,setProjectPage]=useState(1),[projectSize,setProjectSize]=useState(20);
  const [taskPage,setTaskPage]=useState(1),[taskSize,setTaskSize]=useState(20);
  useEffect(()=>{try{localStorage.setItem(viewKey,view);}catch{/* View preference is optional. */}},[view]);
  useEffect(()=>{if(openId&&openId!=='loose'&&!folders.some(folder=>folder.id===openId))onOpenChange(null);},[folders,openId,onOpenChange]);
  // Search, sort or folder changes invalidate the current page.
  useEffect(()=>{setQuery('');setTaskPage(1);},[openId]);
  useEffect(()=>{setProjectPage(1);},[query,sort]);
  useEffect(()=>{setTaskPage(1);},[taskSize]);
  useEffect(()=>{setProjectPage(1);},[projectSize]);
  const pageEntries=groups.map(group=>({ref:'task:'+group.id,group}));
  const chatEntries=chats.map(chat=>({ref:'chat:'+chat.id,chat}));
  const countOf=(id:string|null)=>pageEntries.filter(item=>(placements[item.ref]||null)===id).length+chatEntries.filter(item=>(placements[item.ref]||null)===id).length;
  const looseCount=countOf(null);
  const projects=[...folders].sort((a,b)=>sort==='name'?a.name.localeCompare(b.name,'zh-CN'):b.createdAt.localeCompare(a.createdAt)).filter(folder=>matches(query,folder.name,folder.description));
  const showLoose=looseCount>0&&matches(query,'未归入项目','还没有放进项目的任务');
  // "未归入项目" is a pseudo entry that participates in paging like a real row.
  const projectTotal=projects.length+(showLoose?1:0);
  const pageStart=(projectPage-1)*projectSize;
  const shownProjects=projects.slice(pageStart,pageStart+projectSize);
  // Show the loose row only when its index (after all real projects) lands on this page.
  const looseIndex=projects.length;
  const looseVisible=showLoose&&looseIndex>=pageStart&&looseIndex<pageStart+projectSize;
  const open=openId&&openId!=='loose'?folders.find(folder=>folder.id===openId)||null:null;
  async function move(ref:string,folderId:string|null){setMoveError('');setMoving(true);try{await onMove(ref,folderId);}catch(error){setMoveError(error instanceof Error?error.message:String(error));}finally{setMoving(false);}}
  function taskCards(folderId:string|null){
    const pages=pageEntries.filter(item=>(placements[item.ref]||null)===folderId&&matches(query,item.group.title,...item.group.versions.map(version=>version.prompt))).map(item=>item.group);
    const talks=chatEntries.filter(item=>(placements[item.ref]||null)===folderId&&matches(query,item.chat.title,item.chat.text)).map(item=>item.chat);
    const orderedPages=sort==='name'?[...pages].sort((a,b)=>a.title.localeCompare(b.title,'zh-CN')):pages;
    const orderedTalks=sort==='name'?[...talks].sort((a,b)=>a.title.localeCompare(b.title,'zh-CN')):[...talks].sort((a,b)=>b.at.localeCompare(a.at));
    if(!orderedPages.length&&!orderedTalks.length)return <p className="sp-folder-empty">{query.trim()?'没有匹配的任务。试试其他关键词。':folderId?'这个项目还没有任务。':'还没有未归入项目的任务。'}</p>;
    // Tasks and chats share one pager so the list reads as a single sequence.
    const rows=[
      ...orderedPages.map(group=>({kind:'task' as const,group})),
      ...orderedTalks.map(chat=>({kind:'chat' as const,chat})),
    ];
    const total=rows.length;
    const shown=rows.slice((taskPage-1)*taskSize,(taskPage-1)*taskSize+taskSize);
    const shownPages=shown.flatMap(row=>row.kind==='task'?[row.group]:[]);
    const shownTalks=shown.flatMap(row=>row.kind==='chat'?[row.chat]:[]);
    const pager=<TablePager total={total} page={taskPage} pageSize={taskSize} onPage={setTaskPage} onPageSize={setTaskSize} label="个任务"/>;
    if(view==='list')return <>
    <Table className="sp-table">
      <TableHeader>
        <TableRow>
          <TableHead className="sp-w-thumb">预览</TableHead>
          <TableHead>标题</TableHead>
          <TableHead>需求</TableHead>
          <TableHead className="sp-w-status">状态</TableHead>
          <TableHead className="sp-w-versions">版本</TableHead>
          <TableHead className="sp-w-time">更新时间</TableHead>
          <TableHead className="sp-w-actions">操作</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {shownPages.map(group=>{
          const shot=group.latest.inspection?.screenshots.desktop,status=group.latest.inspection?.report.status;
          const statusText=status?statusLabel[status]||status:'无检查记录',versions=group.legacy?'历史记录':group.versions.length+' 个版本';
          return <TableRow key={group.id} data-state={activeId===group.id?'selected':undefined}>
            <TableCell className="sp-w-thumb"><button type="button" className="sp-row-thumb" onClick={()=>onOpen(group.latest)} aria-label={'打开 '+group.title}>{shot?<img src={'data:image/png;base64,'+shot} alt="" loading="lazy" decoding="async"/>:<span className="sp-thumb-empty">暂无</span>}</button></TableCell>
            <TableCell className="sp-w-name"><button type="button" className="sp-row-link" title={group.title} onClick={()=>onOpen(group.latest)}>{group.title}</button></TableCell>
            <TableCell className="sp-w-prompt"><span className="sp-row-clip" title={group.latest.prompt}>{group.latest.prompt}</span></TableCell>
            <TableCell className="sp-w-status"><span className={'sp-status is-'+(status||'none')}>{statusText}</span></TableCell>
            <TableCell className="sp-w-versions">{versions}</TableCell>
            <TableCell className="sp-w-time"><time dateTime={group.latest.updatedAt}>{formatTime(group.latest.updatedAt)}</time></TableCell>
            <TableCell className="sp-w-actions"><TaskRowActions folders={folders} current={placements['task:'+group.id]||null} title={group.title} ref_={'task:'+group.id} onMove={folderIdNext=>{void move('task:'+group.id,folderIdNext);}} onRemove={onRemoveTask}/></TableCell>
          </TableRow>;
        })}
        {shownTalks.map(chat=><TableRow key={chat.id}>
          <TableCell className="sp-w-thumb"><span className="sp-row-thumb is-text">对话</span></TableCell>
          <TableCell className="sp-w-name"><button type="button" className="sp-row-link" title={chat.text} onClick={()=>onOpenChat(chat.id)}>{chat.title}</button></TableCell>
          <TableCell className="sp-w-prompt"><span className="sp-row-clip" title={chat.text}>{chat.text}</span></TableCell>
          <TableCell className="sp-w-status">对话任务</TableCell>
          <TableCell className="sp-w-versions">—</TableCell>
          <TableCell className="sp-w-time"><time dateTime={chat.at}>{formatTime(chat.at)}</time></TableCell>
          <TableCell className="sp-w-actions"><TaskRowActions folders={folders} current={placements['chat:'+chat.id]||null} title={chat.title} ref_={'chat:'+chat.id} onMove={folderIdNext=>{void move('chat:'+chat.id,folderIdNext);}} onRemove={onRemoveTask}/></TableCell>
        </TableRow>)}
      </TableBody>
    </Table>
    {pager}
    </>;
    return <>
    <ul className="sp-list is-grid">
      {shownPages.map(group=>{
        const shot=group.latest.inspection?.screenshots.desktop,status=group.latest.inspection?.report.status;
        const statusText=status?statusLabel[status]||status:'无检查记录',versions=group.legacy?'历史记录':group.versions.length+' 个版本';
        return <li className="sp-item" key={group.id}><Button variant="bare" className="sp-card" aria-current={activeId===group.id?'true':undefined} aria-label={group.title+'，'+versions+'，'+statusText} onClick={()=>onOpen(group.latest)}>
          <span className="sp-thumb">{shot?<img src={'data:image/png;base64,'+shot} alt="" loading="lazy" decoding="async"/>:<span className="sp-thumb-empty">暂无截图</span>}</span>
          <span className="sp-body"><strong title={group.title}>{group.title}</strong><span className="sp-prompt">{group.latest.prompt}</span><span className="sp-meta"><span className={'sp-status is-'+(status||'none')}>{statusText}</span><span>{versions}</span><time dateTime={group.latest.updatedAt}>{formatTime(group.latest.updatedAt)}</time></span></span>
        </Button><MoveMenu icon folders={folders} current={placements['task:'+group.id]||null} title={group.title} onMove={folderIdNext=>{void move('task:'+group.id,folderIdNext);}}/></li>;
      })}
      {shownTalks.map(chat=><li className="sp-item" key={chat.id}><Button variant="bare" className="sp-card" aria-label={chat.title+'，对话任务'} onClick={()=>onOpenChat(chat.id)}>
        <span className="sp-thumb"><span className="sp-thumb-empty">对话</span></span>
        <span className="sp-body"><strong title={chat.text}>{chat.title}</strong><span className="sp-prompt">{chat.text}</span><span className="sp-meta"><span>对话任务</span><time dateTime={chat.at}>{formatTime(chat.at)}</time></span></span>
      </Button><MoveMenu icon folders={folders} current={placements['chat:'+chat.id]||null} title={chat.title} onMove={folderIdNext=>{void move('chat:'+chat.id,folderIdNext);}}/></li>)}
    </ul>
    {pager}
    </>;
  }
  const toolbar=<div className="sp-toolbar">
    <SearchField label={openId?'搜索任务':'搜索项目'} placeholder={openId?'按标题或需求搜索':'按名称或描述搜索'} value={query} onChange={setQuery}/>
    <SelectField label="排序方式" value={sort} onChange={setSort} options={[{value:'recent',label:openId?'最近更新':'最近创建'},{value:'name',label:'按名称'}]}/>
    <div className="sp-view" role="group" aria-label="视图">
      <button type="button" aria-label="网格视图" title="网格视图" aria-pressed={view==='grid'} onClick={()=>setView('grid')}><HugeiconsIcon icon={LayoutGridIcon} strokeWidth={1.5} aria-hidden="true"/></button>
      <button type="button" aria-label="列表视图" title="列表视图" aria-pressed={view==='list'} onClick={()=>setView('list')}><HugeiconsIcon icon={ListViewIcon} strokeWidth={1.5} aria-hidden="true"/></button>
    </div>
  </div>;
  if(openId)return <div className="start-projects">
    <div className="sp-header">
      <div className="sp-heading"><h1>{open?open.name:'未归入项目'}</h1><p>{open?open.description||'暂无描述':'还没有放进项目的任务'}</p></div>
      <div className="sp-header-actions">{open&&<FolderActions folder={open} folders={folders} onRename={onRenameFolder} onDelete={onDeleteFolder}/>}<Button variant="default" onClick={()=>onNew(open?.id||null)}>＋ 新建任务</Button></div>
    </div>
    {toolbar}
    {moving&&<p className="sp-loading" role="status"><Spinner/>正在移动</p>}
    {moveError&&<p className="sp-move-error" role="alert">{moveError}</p>}
    {taskCards(open?.id||null)}
  </div>;
  const visible=projects.length+(showLoose?1:0);
  return <div className="start-projects">
    <div className="sp-header">
      <div className="sp-heading"><h1>项目</h1><p>{folders.length} 个项目{looseCount?' · '+looseCount+' 个任务还未归入':''}，保存在本机。</p></div>
      <div className="sp-header-actions"><FolderCreate folders={folders} theme="solid" label="＋ 新建项目" onCreate={onCreateFolder}/></div>
    </div>
    {(folders.length>0||looseCount>0)&&toolbar}
    {moving&&<p className="sp-loading" role="status"><Spinner/>正在移动</p>}
    {moveError&&<p className="sp-move-error" role="alert">{moveError}</p>}
    {visible>0&&(view==='list'
      ?<>
      <Table className="sp-table">
        <TableHeader>
          <TableRow>
            <TableHead>名称</TableHead>
            <TableHead>描述</TableHead>
            <TableHead className="sp-w-time">创建时间</TableHead>
            <TableHead className="sp-w-count">任务数</TableHead>
            <TableHead className="sp-w-actions">操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shownProjects.map(folder=><TableRow key={folder.id}>
            <TableCell className="sp-w-name"><span className="sp-name-cell"><span className="sp-row-icon" aria-hidden="true"><HugeiconsIcon icon={Folder01Icon} strokeWidth={1.5}/></span><button type="button" className="sp-row-link" title={folder.name} onClick={()=>{onOpenChange(folder.id);setQuery('');}}>{folder.name}</button></span></TableCell>
            <TableCell className="sp-w-prompt"><span className="sp-row-clip" title={folder.description||'暂无描述'}>{folder.description||'暂无描述'}</span></TableCell>
            <TableCell className="sp-w-time"><time dateTime={folder.createdAt}>{formatTime(folder.createdAt)}</time></TableCell>
            <TableCell className="sp-w-count">{countOf(folder.id)}</TableCell>
            <TableCell className="sp-w-actions"><FolderActions variant="row" folder={folder} folders={folders} onRename={onRenameFolder} onDelete={onDeleteFolder}/></TableCell>
          </TableRow>)}
          {looseVisible&&<TableRow>
            <TableCell className="sp-w-name"><span className="sp-name-cell"><span className="sp-row-icon" aria-hidden="true"><HugeiconsIcon icon={Folder01Icon} strokeWidth={1.5}/></span><button type="button" className="sp-row-link" onClick={()=>{onOpenChange('loose');setQuery('');}}>未归入项目</button></span></TableCell>
            <TableCell className="sp-w-prompt"><span className="sp-row-clip">还没有放进项目的任务</span></TableCell>
            <TableCell className="sp-w-time">未单独记录</TableCell>
            <TableCell className="sp-w-count">{looseCount}</TableCell>
            <TableCell className="sp-w-actions"><span className="sp-row-muted">—</span></TableCell>
          </TableRow>}
        </TableBody>
      </Table>
      <TablePager total={projectTotal} page={projectPage} pageSize={projectSize} onPage={setProjectPage} onPageSize={setProjectSize} label="个项目"/>
      </>
      :<>
      <ul className="sp-projects is-grid">
      {shownProjects.map(folder=><li key={folder.id}><Button variant="bare" className="sp-project" aria-label={folder.name+'，'+countOf(folder.id)+' 个任务'} onClick={()=>{onOpenChange(folder.id);setQuery('');}}>
        <ProjectIcon/>
        <span className="sp-project-copy"><strong>{folder.name}</strong><span>{folder.description||'暂无描述'}</span></span>
        <span className="sp-project-meta"><time dateTime={folder.createdAt}>{formatTime(folder.createdAt)}</time><span title="任务数">{countOf(folder.id)} 任务</span></span>
      </Button></li>)}
      {looseVisible&&<li><Button variant="bare" className="sp-project" aria-label={'未归入项目，'+looseCount+' 个任务'} onClick={()=>{onOpenChange('loose');setQuery('');}}>
        <ProjectIcon/>
        <span className="sp-project-copy"><strong>未归入项目</strong><span>还没有放进项目的任务</span></span>
        <span className="sp-project-meta"><time>未单独记录</time><span title="任务数">{looseCount} 任务</span></span>
      </Button></li>}
    </ul>
      <TablePager total={projectTotal} page={projectPage} pageSize={projectSize} onPage={setProjectPage} onPageSize={setProjectSize} label="个项目"/>
      </>)}
    {folders.length===0&&looseCount===0?<div className="sp-empty"><strong>还没有项目</strong><p>新建项目后，可以把任务归到里面。</p></div>:query.trim()&&visible===0?<div className="sp-empty" role="status"><p>没有匹配的项目。试试其他关键词。</p></div>:null}
  </div>;
}
