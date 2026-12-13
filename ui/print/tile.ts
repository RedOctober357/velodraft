import {PrintCtx,Sheet,C,sheetSize,head,foot,pageMargin,Box} from './draft'
import {pt,clamp,fmt,compact} from '../math'
export type TilePlan={w:number,h:number,m:number,box:Box,across:number,down:number,stepX:number,stepY:number,padX:number,padY:number,overlap:number}
export const tileLabel=(r:number,c:number)=>String.fromCharCode(65+r%26)+(r>=26?String(Math.floor(r/26)+1):'')+(1+c)
export function plan(q:Sheet,ctx:PrintCtx,landscape:boolean):TilePlan{
 const size=sheetSize(ctx.print,landscape),m=size.m,roll=ctx.print.paper==='Roll'
 const w=roll?Math.max(210,q.w+2*m+12):size.w,h=roll?Math.max(120,q.h+2*m+44):size.h
 const box={x:m+5,y:m+24,w:w-2*m-10,h:h-2*m-42}
 const overlap=clamp(ctx.print.overlap,6,30)
 const count=(full:number,avail:number)=>Math.max(1,Math.ceil((full-overlap-.0001)/(avail-overlap)))
 const across=count(q.w,box.w),down=count(q.h,box.h)
 const stepX=box.w-overlap,stepY=box.h-overlap
 const padX=((across-1)*stepX+box.w-q.w)/2,padY=((down-1)*stepY+box.h-q.h)/2
 return {w,h,m,box,across,down,stepX,stepY,padX,padY,overlap}
}
export function tilePlan(q:Sheet,ctx:PrintCtx){
 const a=plan(q,ctx,false),b=plan(q,ctx,true)
 const na=a.across*a.down,nb=b.across*b.down
 return na!==nb?na<nb?a:b:q.w>=q.h?b:a
}
export function tile(q:Sheet,ctx:PrintCtx,title:string,info:string){
 const {w,h,m,box,across,down,stepX,stepY,padX,padY,overlap}=tilePlan(q,ctx)
 if(across*down>135)throw Error('More than 135 pages. Choose roll paper or a larger sheet.')
 const sheets:Sheet[]=[],total=across*down,half=overlap/2
 const {x,y,w:width,h:height}=box,x2=x+width,y2=y+height
 for(let r=0;r<down;r++)for(let c=0;c<across;c++){
  const one=total===1,label=tileLabel(r,c),suffix=one?'':`  /  ${label}`
  const page=new Sheet(w,h,title+suffix)
  const rx=padX-c*stepX,ry=padY-r*stepY
  page.tile={row:r,col:c,across,down,stepX,stepY,originX:-rx,originY:-ry}
  head(page,ctx,page.name,'',one?'1:1   /   mm':`1:1   /   ${across} wide × ${down} high`)
  page.text(m,m+20,info,2.95,C.muted,'plain','start',w-m*2)
  page.place(q,x+rx,y+ry,1,box)
  const marker=(px:number,py:number)=>{
   page.circle(px,py,1.35,.2,C.blue);page.cross(px,py,2.35,C.blue)
  }
  const seam=(xAxis:boolean,positive:boolean)=>{
   const next=xAxis?tileLabel(r,c+(positive?1:-1)):tileLabel(r+(positive?1:-1),c)
   const id=(positive?label:next)+' / '+(positive?next:label)
   if(xAxis){
    const a=positive?x2-half:x+half
    page.line(a,y-1,a,y2+1,.14,C.line,[2.4,2])
    marker(a,y+2.5);marker(a,y2-2.5)
    page.text(positive?x2+2.4:x-2.4,y+height/2,`MATCH  ${id}`,2.7,C.blue,'bold','middle',height-10,positive?90:-90)
   }else{
    const a=positive?y2-half:y+half
    page.line(x-1,a,x2+1,a,.14,C.line,[2.4,2])
    marker(x+2.5,a);marker(x2-2.5,a)
    page.text(x+width/2,positive?y2+4:y-1,`MATCH  ${id}`,2.7,C.blue,'bold','middle',width-10)
   }
  }
  if(c>0)seam(true,false)
  if(c<across-1)seam(true,true)
  if(r>0)seam(false,false)
  if(r<down-1)seam(false,true)
  foot(page,ctx,one?'Actual size  /  millimeters':`${label}  ·  ${compact(overlap)} mm overlap  ·  align crosses`,true)
  sheets.push(page)
 }
 return sheets
}

