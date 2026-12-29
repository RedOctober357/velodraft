import {PrintCtx,C,Sheet,newSheet,head,foot,note,pageMargin,keyRow} from './draft'
import {fixture} from '../jig'
import {fmt,pt,compact,clamp} from '../math'

const fill='#DFE9F5',orange='#E59E4B',gold='#FFF3DA'
export function stackDrawing(ctx:PrintCtx){
 const {doc,s}=ctx,{g}=doc.design
 const {zero,footrest,j,opening,span,nds,ds,center,raw,allowance,adapter,spacer,shell,shim,count,balance}=fixture(ctx,ctx.shop)
 const q=new Sheet(266,126,'Tooling')
 q.fill(5,5,147,116,C.sheet)
 q.fill(156,5,105,116,C.sheet)
 q.text(11,13,'Dummy axle',4,C.ink,'bold')
 q.text(146,13,j.bare?'Bare dropout faces':'Hub contact faces',3.05,C.navy,'plain','end')
 q.text(162,13,g.bbPresent?'Bottom bracket':zero,4,C.ink,'bold')
 q.text(255,13,g.bbPresent?'Centered shell':'Custom locator',3.05,C.navy,'plain','end')
 const x0=78.5,y=55
 const refL=-g.hubWidth/2,refR=opening+refL
 const k=55/Math.max(Math.abs(refL),Math.abs(refR),Math.abs(nds),Math.abs(ds),g.hubWidth*.5,1)
 const U=(n:number)=>x0+n*k
 const left=U(refL),right=U(refR),L=U(-nds),R=U(ds)
 const valid=Math.min(nds,ds)>0
 const band=(a:number,b:number,v:number,h:number,col:string,ink=C.navy)=>{
   if(b<=a)return
   q.box(a,v-h/2,b-a,h,.24,ink,col)
 }
 q.text(11,21,'NON-DRIVE',2.85,C.muted,'bold')
 q.text(146,21,'DRIVE',2.85,C.muted,'bold','end')
 q.tag(x0,19.6,'CL',3.8,C.navy)
 if(right>left)q.dim(pt(left,y-11),pt(right,y-11),-14,fmt(opening,2)+' opening',C.navy,3.12)
 q.layer='AXLE'
 band(left-10,left,y,25,fill)
 band(right,right+10,y,25,fill)
 band(left-13,right+13,y,5.8,C.paper,C.line)
 if(valid){
   band(L,R,y,12,'#C8DFFF',C.blue)
   band(left,L,y,20,gold,C.orange)
   band(R,right,y,20,gold,C.orange)
   q.dim(pt(L,y+7),pt(R,y+7),17,fmt(span,2)+' tool',C.blue,3.25)
   q.line(U(center),y-9,U(center),y+9,.36,C.orange)
   for(const [a,b,v] of [[L,x0,nds],[x0,R,ds]])q.dim(pt(a,y-8),pt(b,y-8),-4.1,fmt(v,2),C.dark,2.96,true)
 }else q.text(x0,y-8,'Check insert widths',3.45,C.red,'bold','middle')
 q.line(x0,31,x0,74,.24,C.navy,[3,1,1,1])
 q.line(left-13,y,right+13,y,.16,C.ink,[4,1.2,1,1.2])
 const row=(x:number,y:number,label:string,val:string,w=62,col=C.ink)=>keyRow(q,x,y,w,label,val,col)
 row(11,89,'Left insert',fmt(j.left,2));row(84,89,'Drive insert',fmt(j.right,2))
 row(11,96,'Left from CL',fmt(nds,2));row(84,96,'Drive from CL',fmt(ds,2))
 row(11,103,'Hub OLD',fmt(g.hubWidth,2));row(84,103,'Tool midpoint',fmt(Math.abs(center),2)+(Math.abs(center)<.005?'':center>0?' D':' N'),62,C.orange)
 q.text(11,111,j.bare?'Excess face width is on the drive side. N = non-drive. D = drive.':'Hub faces are symmetric about the frame centerline.',3.05,C.muted,'plain','start',135)
 q.text(11,117,raw?'UDH drawing range   /   '+compact(s.m.bareFrameMin)+' to '+compact(s.m.bareFrameMax)+' mm bare':'Verify the actual seat of the dropout hardware.',3.05,C.muted)
 if(!g.bbPresent){
   const x=208.5
   if(footrest){
     const width=72,h=width*g.footrestDepth/g.footrestWidth
     q.box(x-width/2,y,width,Math.min(18,h),.25,C.navy,fill)
     q.dim(pt(x-width/2,y),pt(x+width/2,y),-19,fmt(g.footrestWidth,2)+' width',C.blue,3.25)
     row(162,89,'Depth below zero',fmt(g.footrestDepth,2)+' mm',93)
     row(162,96,'Length fore/aft',fmt(g.footrestLength,2)+' mm',93)
   }
   q.cross(x,y,6,C.blue)
   q.line(x,27,x,80,.24,C.navy,[3,1,1,1])
   row(162,103,'Datum height',fmt(s.m.bbHeight,2)+' mm',93)
   q.text(162,111,'Layout only. Locate the origin independently.',3.05,C.orange,'plain','start',93)
   q.text(162,117,'Confirm the support before setting the scales.',3,C.muted,'plain','start',93)
   return q
 }
 const x=208.5,B=(d:number)=>x+d*(72/Math.max(g.bbWidth,shell,1))
 const l=B(-shell/2),r=B(shell/2),a=B(-g.bbWidth/2),b=B(g.bbWidth/2)
 q.layer='SHELL'
 q.tag(x,19.6,'CL',3.8,C.navy)
 q.dim(pt(l,y-10),pt(r,y-10),-14,fmt(shell,2)+' blank',C.navy,3.2)
 band(l,r,y,22,fill)
 band(l,a,y,22,gold,C.orange);band(b,r,y,22,gold,C.orange)
 band(l,r,y,13,C.paper,C.navy)
 q.line(l-6,y,r+6,y,.16,C.ink,[4,1,1,1])
 q.line(x,31,x,74,.24,C.navy,[3,1,1,1])
 q.line(a,y-13,a,y+12,.27,C.blue,[1,.7])
 q.line(b,y-13,b,y+12,.27,C.blue,[1,.7])
 q.dim(pt(a,y+11),pt(b,y+11),13,fmt(g.bbWidth,2)+' finished',C.blue,3.2)
 row(162,89,'Removal per face',fmt(allowance,3)+' mm',93,allowance<0?C.red:C.blue)
 row(162,96,'Adapter marking',adapter?compact(adapter,3)+' mm':'Unset',93)
 row(162,103,'Spacer stack',adapter?fmt(spacer,3)+' mm':'—',93,spacer<0?C.red:C.orange)
 const value=!adapter?'Set the width printed on your adapter.':spacer<0?'Adapter is narrower than starting shell.':count+' × '+compact(shim,3)+' mm'+(balance>.0001?' + '+compact(balance,4)+' mm remaining':'')
 q.text(162,111,value,3.15,spacer<0||balance>.0001?C.red:C.navy,'bold','start',93)
 q.text(162,117,'Spacer per side = (adapter − blank) ÷ 2',3,C.muted,'plain','start',93)
 return q
}

export function stackSheet(ctx:PrintCtx){
 const q=newSheet(ctx,'Fixture tooling'),m=pageMargin(ctx),width=q.w-2*m
 const f=fixture(ctx,ctx.shop),g=ctx.doc.design.g
 const {j,nds,ds,center,span,opening,raw,shim,spacer,adapter,shell,allowance,balance,count,warnings}=f
 const y0=head(q,ctx,q.name,(j.name||'Current fixture')+'   /   Rear view with drive on right. Center plane through '+(g.bbPresent?'BB':'datum')+' and hub.','Reference    /    mm')
 const art=stackDrawing(ctx)
 const k=Math.min(width/art.w,(q.h-m*2-141)/art.h)
 q.place(art,m+(width-art.w*k)/2,y0,k)
 let y=y0+art.h*k+6
 q.text(m,y,'Rear face stack',3.65,C.ink,'bold')
 q.text(m+width*.53,y,g.bbPresent?'BB adapter':f.zero,3.65,C.ink,'bold')
 const nums=(n:number)=>fmt(n,3)
 const lhs:[string,string][]=[
   ['Reference',j.bare?'Bare faces':'Hub faces'],['Hub OLD',nums(g.hubWidth)],['Opening',nums(opening)],['Inserts L / D',compact(j.left,3)+' / '+compact(j.right,3)],['Span',nums(span)],['Left from CL',nums(nds)],['Drive from CL',nums(ds)],['Tool offset',nums(Math.abs(center))+(Math.abs(center)<.0005?'':center>0?' drive':' left')]
 ]
 const rhs:[string,string][]=g.bbPresent?[
   ['Finished width',nums(g.bbWidth)],['Starting blank',nums(shell)],['Per face',nums(allowance)],['Adapter',adapter?nums(adapter):'Unset'],['Spacer stack',adapter?nums(spacer):'—'],['Thickness each',adapter?nums(shim):'—'],['Full spacers',adapter&&spacer>=0?String(count):'—'],['Additional stack',adapter&&spacer>=0?nums(balance):'—']
 ]:[
   ['Origin',f.footrest?'Top center':'Frame datum'],['Datum height',nums(ctx.s.m.bbHeight)],['Locator','Verify separately'],
   ['Footrest width',f.footrest?nums(g.footrestWidth):'—'],['Length fore/aft',f.footrest?nums(g.footrestLength):'—'],
   ['Depth below zero',f.footrest?nums(g.footrestDepth):'—'],['Ground clearance',f.footrest?nums(ctx.s.m.footrestClearance):'—'],
   ['Rear axle to datum',nums(ctx.s.m.chainstay)]
 ]
 for(const [i,row] of lhs.entries()){
   keyRow(q,m,y+6.5*(i+1),width*.47,...row)
   keyRow(q,m+width*.53,y+6.5*(i+1),width*.47,...rhs[i])
 }
 y+=58
 q.text(m,y+1,'Check both ends of the setup',3.65,C.ink,'bold')
 q.text(m,y+8,'Confirm the two contact faces, actual insert widths and lateral centerline before using the dummy axle.',3.03,C.muted,'plain','start',width)
 q.text(m,y+14,g.bbPresent?'Spacer height is independent of the facing allowance. Verify the adapter pilot fit and seating on the blank.':'Establish and check the frame origin before setting either end. Confirm tube joints directly on the hardware.',3.03,C.muted,'plain','start',width)
 const checks=warnings.length?warnings:['Check actual dimensions, including the spindle and any steps on your adapters.']
 note(q,{x:m,y:y+20,w:width,h:22},warnings.length?'Check tooling and readings':'Shop cross-check',[
    checks.slice(0,2).join('   /   '),checks.slice(2).join('   /   ')||'Verify the assembled stack against the numbers above.'
 ],!!warnings.length)
 foot(q,ctx,'Velodraft   /   Fixture tooling   /   Viewed from the rear   /   Dimensions govern')
 return q
}

