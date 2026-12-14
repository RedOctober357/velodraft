import type {V} from '../types'
import {add,compact,dist,fmt,pt,times,vec} from '../math'
import {buildRuns,onSpan,Run} from '../cables/paths'
import {targets} from '../cables/anchors'
import {motionScene} from '../linkage/model'
import {C,foot,head,newSheet,note,pageMargin,PrintCtx,sheetSize,table} from './draft'
import {extent,frameArt,frameDefault,placeXY} from './frame'

// Each page repeats a complete run. Only its table range is numbered,
// keeping dense layouts readable and avoiding implied drilling dimensions.
export function cableSheets(ctx:PrintCtx){
 const runs=buildRuns(ctx,ctx.s.p.front).filter(r=>!r.reason&&!r.line.hidden&&(r.spans.length||r.stops.length))
 if(!runs.length)return []
 const m=pageMargin(ctx),{w:width,h:height}=sheetSize(ctx.print)
 const w=width-2*m,h=height-2*m,plot=Math.min(h*.46,w*.57)
 const capacity=Math.max(2,Math.min(14,Math.floor((h-plot-85)/7)))
 const compare=(['unloaded','sagged','bottomOut'] as const).map(pose=>{
    const s=motionScene(ctx,pose)
    return buildRuns(s,s.s.p[pose+'Axle']||s.s.p.front)
 })
 const rails=targets(ctx,ctx.s.p.front)
 const opt={...frameDefault,dimensions:false,markup:false}
 const box=extent(ctx,opt)
 function page(r:Run,first:number){
   const count=Math.ceil(r.stops.length/capacity)
   const part=count>1?'   /   '+(1+Math.floor(first/capacity))+' of '+count:''
   const q=newSheet(ctx,'Routing · '+r.name+part),color=r.color
   const where=ctx.s.motion?'Full extension':'Design sag'
   const y=head(q,ctx,'Cable routing   /   '+r.name+part,r.ends.join('   →   ')+'     /     Solid outside, dashed inside. Numbered sketches are reference points only.',where+'   /   mm')
   const coords=[...r.spans.flatMap(s=>[s.a,s.b,s.c,s.d]),...r.stops.flatMap(k=>k.p?[k.p]:[])]
   const left=Math.min(box.left,...coords.map(p=>p.x)),right=Math.max(box.right,...coords.map(p=>p.x))
   const top=Math.max(box.top,...coords.map(p=>p.y)),bottom=Math.min(box.bottom,...coords.map(p=>p.y))
   const scale=Math.min((w-12)/(right-left),(plot-12)/(top-bottom))
   const origin=pt(m+w/2-(left+right)*scale/2,y+plot/2+(top+bottom)*scale/2)
   const project=placeXY(origin.x,origin.y,scale)
   const start=q.items.length
   frameArt(q,ctx,opt,origin,scale,{x:m,y,w,h:plot})
   for(const item of q.items.slice(start)){
     if(item.type!=='path')continue
     if(item.col)item.col=C.line
     if(item.fill&&item.fill!==C.paper)item.fill=C.soft
   }
   q.layer='ROUTING'
   for(const span of r.spans){
     const pts=times(37).map(i=>project(onSpan(span,i/36)))
     q.lines(pts,1.16,C.paper)
     q.lines(pts,.61,color,span.inside?[1.6,1.15]:[])
   }
   const pinned:V[]=[]
   for(const node of r.nodes){
     const pos=project(node.p)
     q.circle(pos.x,pos.y,node.stop?.8:1.1,.26,C.paper,color)
   }
   const held:number[]=[]
   const rows=r.stops.slice(first,first+capacity).map((stop,j)=>{
      const n=first+j+1,mark=stop.row!=null?ctx.s.routes[stop.row]:null
      const ink=stop.problem?C.orange:color
      if(stop.problem)held.push(j)
      if(stop.p&&stop.problem!=='Disabled'){
        const p=project(stop.p)
        const sites=[5.8,10,15,21].flatMap(d=>times(12).map(i=>add(p,vec(-90+i*30,d))))
        const here=sites.find(a=>a.x>=m+3.5&&a.x<=m+w-3.5&&a.y>y+3&&a.y<y+plot-3&&pinned.every(b=>dist(a,b)>6.6))
        if(here){
          pinned.push(here)
          q.lines([p,here],.24,ink)
          q.circle(here.x,here.y,2.85,.31,ink,C.paper)
          q.text(here.x,here.y+.9,n,2.62,ink,'bold','middle',4.7)
        }
      }
      const t=stop.pin,r=t?rails[t.target]:null
      const where=mark?(rails[mark.spec.tube]?.name||mark.spec.tube):stop.name
      const type=mark?stop.name:t?.port?'Sketch · entry / exit':'Sketch'
      const station=mark?compact(mark.spec.offset)+' from '+(mark.spec.fromB?'B':'A')+(mark.spec.side?' · side':'')+'   /   '+compact(mark.spec.clock)+'°':
         t&&r?compact(t.at*100,2)+'%   /   offset '+compact(t.offset):'BB coordinates'
      return [String(n),type,where,stop.problem||station,stop.p?fmt(stop.p.x):'—',stop.p?fmt(stop.p.y):'—']
   })
   const line=y+plot
   q.line(m,line,m+w,line,.2,C.soft)
   const check=compare.map(a=>a.find(k=>k.key===r.key)).map(s=>s?.length?fmt(s.length):'—')
   const labels=['Projected path','Outside','Inside','Extended / sag / bottom-out']
   const values=[r.length,r.outside,r.length-r.outside].map(n=>r.length?fmt(n)+' mm':'—').concat([check.join('   /   ')])
   for(let i=0;i<4;i++){
      const x=m+w*.2*i,span=w*(i===3?.4:.2)-2
      q.text(x,line+5.4,labels[i],2.8,C.muted,'plain','start',span)
      q.text(x,line+11.3,values[i],3.48,i?C.ink:color,'bold','start',span)
   }
   const end=table(q,m,line+15,w,[['#',10],['Type',-38],['Attachment',-44],['Station or check',-56],['BB X',22],['BB Y',22]],rows,{h:7,size:2.9,warn:held})
   const warning=r.warnings.length
   note(q,{x:m,y:end+4,w,h:19},warning?'Review the path   /   '+warning+' check'+(warning===1?'':'s'):'Workshop reference',[
     warning?r.warnings[0]:'Use the fitting schedule for actual marks. Check the clock facing end A.',
     'Projected lengths exclude lateral bends and steering slack. Verify travel and hose length on the assembled bike.'
   ],!!warning)
   foot(q,ctx,'Side projection   /   '+(r.automatic?'Suggested route':'Custom route')+'   /   Do not scale or cut hose from this sheet.')
   return q
 }
 return runs.flatMap(r=>Array.from({length:Math.max(1,Math.ceil(r.stops.length/capacity))},(_,i)=>page(r,i*capacity)))
}
