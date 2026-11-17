import {useEffect,useId,useState} from 'react';
import {HugeiconsIcon} from '@hugeicons/react';
import {Pagination,PaginationContent,PaginationEllipsis,PaginationItem,PaginationLink,SelectField} from '@/components/ui';
import {ArrowLeft01Icon,ArrowRight01Icon} from '@/lib/hugeicons';

/** Page buttons to show: first, last, current and its neighbours, with gaps. */
function pageWindow(current:number,total:number):(number|'gap')[]{
  if(total<=5)return Array.from({length:total},(_,i)=>i+1);
  const keep=new Set([1,total,current,current-1,current+1]);
  const pages=[...keep].filter(n=>n>=1&&n<=total).sort((a,b)=>a-b);
  const out:(number|'gap')[]=[];
  pages.forEach((n,i)=>{
    if(i>0&&n-pages[i-1]>1)out.push('gap');
    out.push(n);
  });
  return out;
}

/** Table-footer pagination, following Watermelon's pagination-15 layout: one
 *  tray holding "rows per page" on the left and the range label plus page
 *  buttons on the right, so the control reads as a single unit at any width. */
export function TablePager({total,page,pageSize,onPage,onPageSize,label='条'}:{total:number;page:number;pageSize:number;onPage:(next:number)=>void;onPageSize:(next:number)=>void;label?:string}){
  const id=useId();
  const pages=Math.max(1,Math.ceil(total/pageSize));
  const [sizes]=useState([10,20,50,100]);
  // A shorter list can leave the current page past the end.
  useEffect(()=>{if(page>pages)onPage(pages);},[page,pages,onPage]);
  if(total===0)return null;
  const from=(page-1)*pageSize+1,to=Math.min(total,page*pageSize);
  return <div className="ui-pager">
    <div className="ui-pager-rows">
      <label htmlFor={id} className="ui-pager-label">每页</label>
      <div className="ui-pager-size"><SelectField label="每页条数" value={String(pageSize)} onChange={value=>onPageSize(Number(value))} options={sizes.map(n=>({value:String(n),label:String(n)}))}/></div>
      <span className="ui-pager-label">条</span>
    </div>
    <div className="ui-pager-right">
      <p className="ui-pager-count" aria-live="polite">第 <strong>{from}–{to}</strong> 条，共 <strong>{total}</strong> {label}</p>
      <Pagination className="ui-pager-nav">
        <PaginationContent>
          <PaginationItem>
            <PaginationLink size="icon" aria-label="上一页" disabled={page<=1} onClick={()=>onPage(page-1)}>
              <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={1.5}/>
            </PaginationLink>
          </PaginationItem>
          {pageWindow(page,pages).map((item,index)=>item==='gap'
            ? <PaginationItem key={'gap'+index}><PaginationEllipsis/></PaginationItem>
            : <PaginationItem key={item}><PaginationLink isActive={item===page} onClick={()=>onPage(item)}>{item}</PaginationLink></PaginationItem>)}
          <PaginationItem>
            <PaginationLink size="icon" aria-label="下一页" disabled={page>=pages} onClick={()=>onPage(page+1)}>
              <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={1.5}/>
            </PaginationLink>
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  </div>;
}
