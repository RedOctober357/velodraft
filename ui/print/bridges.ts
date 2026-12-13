import {Scene,V,shopName} from '../types'
import {C,Sheet,PrintCtx,newSheet,pageMargin,table,head,note,foot} from './draft'
import {pt,fmt,off,dist,mid,unit,perp,sub,add,mul} from '../math'
import {localViews,stayOutline} from '../shop'

export const bridgeInfo=(v:Scene,cs:boolean)=>{
 const g=v.doc.design.g,key=cs?'bridgeCS' as const:'bridgeSS' as const,id=cs?'cbr':'sbr',stay=cs?'cs':'ss'
 const t=v.doc.design.tubes[id],value=(end:string)=>v.s.m[key+end],mode=g[cs?'bridgeCSMode':'bridgeSSMode']
 const drilled=mode==='hole'||g[cs?'bridgeCSHole':'bridgeSSHole']
 const hole=g[cs?'bridgeCSDrill':'bridgeSSDrill']
 const enabled=cs?g.enableCSBridge:g.enableSSBridge
 const gap=value('Clear')
 const valid=v.s.tubes[id]?.form_ok&&gap>=0
 return {g,key,id,stay,t,mode,drilled,hole,enabled,gap,value,valid}
}
export function bridgeDiagram(ctx:Scene,cs:boolean,w=240,h=107){
 const {s}=ctx,{g,key,stay,t,drilled,hole,enabled,gap,value,valid}=bridgeInfo(ctx,cs)
 const q=new Sheet(w,h,'Bridge placement'),plot=new Sheet(w,h)
 const right=s.tubes[stay],left=s.tubes[stay+'L']
 const {plan,z,topOutline,side}=localViews(right)
 const a=plan(s.p[key+'D']),b=plan(s.p[key+'L']),c=plan(s.p[key])
 const y0=h/2
 const depth=Math.max(Math.abs(a.y),Math.abs(b.y),g.rearTire/2)
 const scale=Math.min((h-25)/(depth*2+27),(w-14)/Math.max(120,Math.abs(a.x-b.x)+55))
 const project=(v:V)=>pt(w*.53+(v.x-(a.x+b.x)/2)*scale,y0-v.y*scale)
 const A=project(a),B=project(b),M=project(c),rear=side(s.p.rear)
 const rr=g.rearDia/2-g.rearTire/2,rad=g.rearTire/2
 const tire=project(pt(rear.x+Math.sqrt(Math.max(0,rr*rr-rear.y**2)),0))
 const ring=rad*scale
 const color=!enabled?C.muted:!valid?C.red:gap<g.minGap?C.orange:C.blue
 plot.circle(tire.x,tire.y,ring,.27,C.line,'#ECF0F5')
 plot.circle(tire.x,tire.y,ring*.85,.17,C.line,'',[2,1.5])
 plot.cross(tire.x,tire.y,2.1,C.line)
 for(const [outline,axis] of [[topOutline,z],[stayOutline(right,left,plan),left.stations.map(s=>plan(s.p))]]){
  plot.lines(outline.map(project),.22,C.ink,[],true,C.sheet)
  plot.lines(axis.map(project),.17,C.muted,[4,1.5,1,1.5])
 }
 plot.line(0,y0,w,y0,.18,C.line,[6,2,1,2])
 const shift=mul(unit(perp(sub(B,A))),scale*t.h/2)
 const bridge=[sub(A,shift),sub(B,shift),add(B,shift),add(A,shift)]
 plot.lines(bridge,.35,color,enabled?[]:[1,1],true,!enabled?C.sheet:!valid?'#FFF0E8':C.pale)
 plot.lines([A,B],.2,color,[2,1,1,1])
 for(const p of [A,B])plot.cross(p.x,p.y,2.4,color)
 if(drilled){
   plot.circle(M.x,M.y,hole*scale/2,.26,color,C.paper)
   plot.cross(M.x,M.y,Math.max(2,hole*scale*.7),color)
 }
 const clip={x:0,y:8,w,h:h-16}
 q.place(plot,0,0,1,clip)
 q.line(0,8,w,8,.16,C.soft);q.line(0,h-8,w,h-8,.16,C.soft)
 q.text(2,5.1,'NON-DRIVE   /   B',3,C.navy,'bold')
 q.text(w-2,5.1,enabled?'Leveled top view    /    Reference only':'Preview    /    Bridge off',3,C.muted,'plain','end')
 q.text(2,h-2.2,'DRIVE   /   A',3,C.navy,'bold')
 q.text(w-2,h-2.2,cs?'Toward BB shell   >':'Toward seat tube   >',3,C.muted,'plain','end')
 for(const [p,sign,mark] of [[A,1,'A'],[B,-1,'B']] as const){
   q.line(p.x,p.y,p.x+6,p.y+sign*6,.25,color)
   q.tag(p.x+7,p.y+sign*7,mark,3.45,color)
 }
 const tx=Math.min(A.x,B.x)-7,rx=Math.max(A.x,B.x)+10
 if(tx>25){
   q.fill(3,y0-5.7,Math.min(31,tx-3),11.4,C.paper)
   q.text(5,y0-1,'Rear tire',3,C.muted,'bold','start',tx-7)
   q.text(5,y0+4,fmt(gap,2)+' mm gap',3.25,color,'mono','start',tx-7)
 }
 const edge=Math.abs(shift.x)
 const middleX=tire.x+ring
 if(middleX>0&&M.x-edge-middleX>3.9){
  q.arrow(pt(middleX,y0),pt(M.x-edge,y0),color,.28,Math.min(2.3,(M.x-edge-middleX)*.35),true)
 }
 if(rx+23<w){
  q.line(M.x+Math.max(hole*scale/2,edge)+.5,M.y,rx,M.y,.23,color)
  q.fill(rx,y0-5.7,Math.min(34,w-rx-1),11.4,C.paper)
  q.text(rx+2,y0-1,drilled?'Hole at frame CL':'Bridge stock',3,C.muted,'bold','start',w-rx-4)
  q.text(rx+2,y0+4,'Ø '+fmt(drilled?hole:t.h,2)+' mm',3.4,color,'mono','start',w-rx-4)
 }
 return q
}
export function bridgeSheet(ctx:PrintCtx,id:string){
 const cs=id==='cbr',q=newSheet(ctx,shopName(id)),m=pageMargin(ctx),w=q.w-m*2
 const {s}=ctx,{key,t,mode,drilled,hole,enabled,value,gap,valid}=bridgeInfo(ctx,cs)
 const tube=s.tubes[id]
 if(!enabled||!tube)throw Error('Enable the bridge in Stays before printing.')
 const y=head(q,ctx,shopName(id),'Bridge A goes to the drive stay. Bridge B goes to the left stay. Stay stations start at the dropout joint.','Reference   /   mm')
 const h=Math.min(w*.64,q.h-m-y-125)
 q.place(bridgeDiagram(ctx,cs,w,h),m,y)
 const station=(left:boolean)=>s.p[key+(left?'L':'D')]
 const dim=(n:number)=>fmt(n,2)
 const row=(left:boolean)=>{
    const p=station(left)
    return [left?'B   /   Left':'A   /   Drive',dim(value(left?'LeftRun':'Run')),dim(p.x),dim(p.y),dim(p.z),dim(value(left?'LWidth':'DWidth'))]
 }
 const after=table(q,m,y+h+4,w,[['End',-31],['Along stay',33],['X from BB',29],['Y from BB',29],['Z from CL',29],['Stay width',32]],[row(false),row(true)],{h:7.6,size:3.25})
 const canCut=valid&&tube.pattern_ok
 const at=table(q,m,after+4,w,[['Location',-54],['mm',26],['Cut dimensions',-64],['mm',26]],[
  ['Axle to center',dim(value('Axle')),'Stay center to center',dim(tube.length)],
  [cs?'Axle to lower face':'Axle to upper face',dim(value('Hole')),'Stock diameter',dim(t.h)],
  ['Estimated tire gap',dim(gap),'Inside span on axis',dim(value('Width'))],
  [drilled?'Hole diameter':'Hole',drilled?dim(hole):'None','Longest tip to tip',canCut?dim(tube.blank):'HOLD'],
  ['Hole from A joint',drilled?dim(value('DrillAt')):'—','Hole from A longest tip',drilled&&canCut?dim(value('DrillAt')-tube.trim_a):'—']
 ],{h:7.6,size:3.17})
 note(q,{x:m,y:at+4,w,h:23},canCut?'Set both ends before marking':'HOLD   /   Resolve the bridge before cutting',[
  'Mark one stripe on top and two toward the front wheel. Check the individual miter wraps against the actual stays.',
  'X points forward, Y up and Z toward drive. Check the tire with tread and the intended mud allowance.',
  drilled?'Check the drilling direction and position at the frame center plane against the actual fitting.':'The inside span is along the tube axis. It differs from the tip length after notching.'
 ],!canCut)
 foot(q,ctx,'Velodraft    /    Bridge placement    /    Verify against actual stock')
 return q
}

