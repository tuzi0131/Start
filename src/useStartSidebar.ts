import {useEffect,useRef,useState,type PointerEvent} from 'react';

/** Pinned navigation takes layout space; peeking navigation is an overlay. */
export function useStartSidebar(){
  const [collapsed,setCollapsed]=useState(()=>{try{return localStorage.getItem('start-sidebar-collapsed')!=='false';}catch{return true;}});
  const [peeking,setPeeking]=useState(false);
  const panel=useRef<HTMLElement>(null),trigger=useRef<HTMLButtonElement>(null);
  const openTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),closeTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const pointerInside=useRef(false);
  const visible=!collapsed||peeking;
  const cancelTimers=()=>{clearTimeout(openTimer.current);clearTimeout(closeTimer.current);};
  useEffect(()=>{try{localStorage.setItem('start-sidebar-collapsed',String(collapsed));}catch{}},[collapsed]);
  useEffect(()=>()=>cancelTimers(),[]);
  function reveal(){cancelTimers();setPeeking(true);}
  function dismiss(restoreFocus=false){cancelTimers();setPeeking(false);if(restoreFocus)trigger.current?.focus();}
  function pin(){cancelTimers();setCollapsed(false);setPeeking(false);}
  function collapse(){cancelTimers();setCollapsed(true);setPeeking(false);trigger.current?.focus();}
  function enter(event:PointerEvent){
    if(event.pointerType!=='mouse'||!window.matchMedia('(hover:hover) and (pointer:fine)').matches)return;
    pointerInside.current=true;cancelTimers();
    if(collapsed)openTimer.current=setTimeout(()=>setPeeking(true),100);
  }
  function leave(){
    pointerInside.current=false;cancelTimers();
    if(collapsed)closeTimer.current=setTimeout(()=>{
      const focused=document.activeElement;
      const holdingFocus=panel.current?.contains(focused)&&(focused?.matches('input,textarea,[contenteditable="true"]')||document.documentElement.dataset.inputMode==='keyboard');
      if(!holdingFocus)setPeeking(false);
    },180);
  }
  function blur(event:{relatedTarget:EventTarget|null}){
    if(collapsed&&!pointerInside.current&&!panel.current?.contains(event.relatedTarget as Node|null)){
      cancelTimers();setPeeking(false);
    }
  }
  useEffect(()=>{
    if(!collapsed||!peeking)return;
    const outside=(event:globalThis.PointerEvent)=>{
      const node=event.target as Element;
      if(!panel.current?.contains(node)&&!node.closest('[data-sidebar-trigger]'))setPeeking(false);
    };
    document.addEventListener('pointerdown',outside);
    return()=>document.removeEventListener('pointerdown',outside);
  },[collapsed,peeking]);
  return {collapsed,peeking,visible,panel,trigger,reveal,dismiss,pin,collapse,enter,leave,blur,cancelTimers};
}
