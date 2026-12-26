import {type Card} from '../floor/cards'
import {qrArt} from '../floor/qr'
import {describe,num,markSide,readingTargets} from '../floor/wire'
import {Sheet,C,head,foot,newSheet,pageMargin,type PrintCtx} from './draft'
import {fmt} from '../math'
import {sawNote} from '../shop'

export function qrStamp(q:Sheet,link:string,x:number,y:number,side:number){
 const {size,path}=qrArt(link)
 if(side/size<.33)throw Error('This QR needs more space. Reduce print margins.')
 const label=new Sheet(size,size,'QR')
 label.fill(0,0,size,size,'#ffffff')
 label.path(path,0,'','#000000')
 q.place(label,x,y,side/size)
}
function block(q:Sheet,c:Card,x:number,y:number,w:number,h:number){
 const ink=c.held?C.red:C.navy
 const border=4,qr=Math.min(43,h-17),right=x+w-3
 const row=w-qr-11
 q.box(x,y,w,h,.22,C.soft)
 q.fill(x,y,1.25,h,ink)
 q.text(x+border,y+6.3,c.part+'   /   '+c.title,4.15,C.ink,'bold','start',row)
 q.text(right,y+6.3,c.held?'HOLD':c.code,3.65,ink,'mono','end',qr)
 if(c.held||!c.data||!c.link){
   q.text(x+border,y+18,'Hold this operation',5,C.red,'bold')
   q.text(x+border,y+26,c.held||'No verified setup.',3.4,C.red,'plain','start',w-9)
   q.text(x+border,y+35,'Resolve the geometry and check the full drawing. No machine values issued.',3.25,C.ink,'plain','start',w-9)
   return
 }
 const info=describe(c.data),d=c.data
 const marks=markSide(c.id)
 q.text(x+border,y+12.6,info.subtitle+'   /   '+info.lead,3.45,ink,'bold','start',row)
 const values=info.values.slice(0,3)
 for(const [i,item] of values.entries()){
   const at=x+border+row*i/3
   q.text(at,y+19.4,item.name,2.95,C.muted,'plain','start',row/3-2)
   q.text(at,y+26.4,num(item.value,item.digits)+(item.unit==='mm'?' mm':'°'),5.4,C.ink,'bold','start',row/3-2)
 }
 const about=d[0]==='M'?[info.notes[1]+' Single '+marks.single+' · double '+marks.double+'.',info.notes[0],info.notes[2],
   ...info.notes.slice(3),c.pass?sawNote(c.pass.p,c.pass.s,true).replace('Some handfile cleanup required. ',''):''].filter(Boolean):
   d[0]==='B'?['Released '+num(d[8])+'°   /   CLR '+num(d[6])+' mm   /   Blank '+num(d[13])+' mm',...info.notes,
   c.die?'Die · '+c.die:'']:info.notes
 const gap=Math.min(4.9,(h-45)/Math.max(1,about.length-1))
 for(const [i,t] of about.entries())q.text(x+border,y+32.7+i*gap,t,3.1,i>=3&&d[0]==='M'?C.orange:C.ink,'plain','start',row)
 qrStamp(q,c.link,right-qr,y+8,qr)
 q.text(right-qr/2,y+qr+11,'Scan to open',2.85,C.muted,'plain','middle',qr)
 q.line(x+border,y+h-10,x+border+row,y+h-10,.22,C.line)
 const target=readingTargets(c.data)[0]
 q.text(x+border,y+h-4,'Actual '+target.name.toLowerCase()+' __________ '+target.unit+'    /    Target '+fmt(target.value,target.digits)+'    /    Difference __________',3.06,ink,'bold','start',row)
}
export function cardPages(ctx:PrintCtx,cards:Card[]){
 const list:Sheet[]=[],m=pageMargin(ctx)
 for(let start=0;start<cards.length;){
   const first=cards[start]
   const q=newSheet(ctx,'Shop cards · '+first.part+' · '+first.step)
   const top=head(q,ctx,'Shop floor   /   '+first.part,'Match the setup code in the editor before use. QR cards contain fixed readings and cannot check for later edits.','Reference   /   mm')
   const w=q.w-2*m,height=q.h-top-m-11
   const perPage=Math.max(1,Math.min(4,Math.floor((height+4)/68)))
   const rows=cards.slice(start,start+perPage)
   const h=Math.min(80,(height+4)/perPage-4)
   q.cardRefs=[]
   for(const [i,c] of rows.entries()){
     if(c.id!==first.id)break
     block(q,c,m,top+(h+4)*i,w,h)
     if(c.link)q.cardRefs.push({key:c.key,code:c.code})
     start++
   }
   foot(q,ctx,'Check the full drawing and both end marks. Clock 12 top   /   3 toward you   /   6 table   /   9 away.')
   q.tube=first.id
   q.operation='cards'
   list.push(q)
 }
 return list
}
