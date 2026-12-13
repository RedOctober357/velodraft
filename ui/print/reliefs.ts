import {ReliefLayout,Scene,V,shopName,shortName} from '../types'
import {add,clamp,dist,fmt,compact,mid,mul,pt,off,sub} from '../math'
import {stayEnd} from '../shop'
import {edgeFor,enabledReliefs,projected,readyStay,readyStays,reliefArc,reliefFace} from '../relief'
import {C,Sheet,PrintCtx,head,foot,table,newSheet,pageMargin,note} from './draft'
import {tile} from './tile'

function drawRelief(q:Sheet,scene:Scene,r:ReliefLayout,pos:(v:V)=>V,scale:number,weight:number,hot=true){
 const m=r.mark
 if(!m)return
 const {arc,edge}=reliefArc(scene.s.relief_edges[r.spec.tube],r)
 const pin=pos(m.pin),end=pos(sub(m.pin,mul(m.normal,r.spec.depth)))
 const ink=r.holds.length?C.red:hot?C.orange:C.muted
 if(arc.length){
   q.layer='PROJECTED_RELIEF'
   q.lines([...edge,...arc.slice().reverse()].map(pos),0,'',[],true,hot?'#ffe4c8':C.sheet)
   q.lines(edge.map(pos),weight*1.82,C.paper)
   q.lines(edge.map(pos),weight*.7,C.muted,[2,1.3])
   q.lines(arc.map(pos),weight*1.35,ink)
   for(const p of [arc[0],arc.at(-1)!]){
      const v=pos(p)
      q.circle(v.x,v.y,1.35*weight,.15,ink,C.paper)
   }
 }else{
   const c=pos(m.center)
   q.circle(c.x,c.y,r.diameter*scale/2,weight,ink,'',[2,1.5])
 }
 q.layer='EDGE_MARKS'
 q.lines([pin,end],weight*.74,ink)
 q.circle(pin.x,pin.y,2.1*weight,weight*.66,ink,C.paper)
}

export function reliefPlan(scene:Scene,id:string,selected?:number){
 const m=scene.s.tubes[id],edges=scene.s.relief_edges[id]
 const all=[...edges.inside,...edges.outside]
 const minX=Math.min(...all.map(v=>v.x),0),top=Math.min(...all.map(v=>v.y),0)
 const maxX=Math.max(...all.map(v=>v.x),0),bottom=Math.max(...all.map(v=>v.y),0)
 const width=maxX-minX+28,height=bottom-top+40
 const body=new Sheet(width,height,'Leveled plan · '+shopName(id))
 const pos=(v:V)=>pt(14+v.x-minX,20+v.y-top)
 const c=pos(pt(0,0)),a=pos(projected(scene,id,m.a)),b=pos(projected(scene,id,m.b))
 const screen=selected!==undefined,w=screen?.93:.28,f=screen?9:3.35
 const list=scene.s.reliefs.map((r,i)=>({r,i})).filter(({r,i})=>(i===selected||r.spec.enabled)&&r.spec.tube===id)
 const mate=list.find(({i})=>i===selected)?.r
 body.layer='BIKE_CENTER'
 body.line(6,c.y,width-6,c.y,w*.57,C.line,[6,2,1,2])
 body.text(width/2,id.endsWith('L')?c.y+f+1:c.y-3,'FRAME CENTER',f*.84,C.muted,'bold','middle')
 body.layer='UNCUT_STAY'
 body.lines([...edges.inside,...edges.outside.slice().reverse()].map(pos),w,C.ink,[],true,C.sheet)
 body.layer='CENTERLINE'
 body.lines(m.stations.map(v=>pos(projected(scene,id,v.p))),w*.65,C.muted,[6,1.6,1,1.6])
 if(mate)body.lines(edgeFor(edges,mate.spec.outside).map(pos),w*1.65,C.blue)
 const tags:V[]=[]
 for(const {r,i} of list){
   if(!r.mark)continue
   const pin=pos(r.mark.pin)
   const active=!screen||i===selected
   const ink=r.holds.length?C.red:active?C.orange:C.muted
   const where=add(pin,mul(r.mark.normal,screen?12:8))
   const radius=screen?6.6:2.9
   where.x=clamp(where.x,10,width-10)
   let placed=where
   for(let j=0;j<=40;j++){
     const t=off(where,(j%2===0?-1:1)*Math.ceil(j/2)*(2*radius+1),0)
     if(t.x>radius&&t.x<width-radius&&!tags.some(v=>dist(t,v)<2*radius+1)){placed=t;break}
   }
   tags.push(placed)
   body.lines([pin,placed],w*.72,ink)
   body.tag(placed.x,placed.y,i+1,radius,ink)
   drawRelief(body,scene,r,pos,1,w,active)
 }
 for(const [p,key,side] of [[a,'A',-1],[b,'B',1]] as const){
   body.circle(p.x,p.y,w*2.6,w*.8,C.ink,C.paper)
   body.tag(p.x+side*(screen?9:7),p.y,key,screen?6.6:3.3,C.ink)
 }
 const result=new Sheet(width,height,body.name)
 result.place(body,0,0,1,{x:0,y:0,w:width,h:height})
 return result
}

export function reliefDetail(scene:Scene,i:number){
 const r=scene.s.reliefs[i],m=r.mark
 const q=new Sheet(200,62,'Profile detail · relief '+(i+1))
 if(!m){q.text(100,33,'Move the mark onto the stay to see this detail',4.5,C.muted,'bold','middle');return q}
 const eps=scene.s.relief_edges[r.spec.tube],{edge}=reliefArc(eps,r)
 const gap=m.first!==null&&m.last!==null?m.last-m.first:null
 const high=Math.max(8,...edge.map(v=>Math.abs(v.y-m.pin.y)),r.spec.depth)
 const wide=Math.max(r.width/2,(gap??0)/2,12,...edge.map(v=>Math.abs(v.x-m.pin.x)))
 const scale=Math.min(54/wide,21/high)
 const box={x:1,y:2,w:125,h:58},body=new Sheet(128,62)
 const sign=m.normal.y>=0?1:-1
 const pos=(v:V)=>add(pt(63,31+sign*4),mul(sub(v,m.pin),scale))
 body.lines([...eps.inside,...eps.outside.slice().reverse()].map(pos),.4,C.navy,[],true,C.sheet)
 const c=pos(m.center),p=pos(m.pin),end=pos(sub(m.pin,mul(m.normal,r.spec.depth)))
 if(c.y>5&&c.y<57&&c.x>6&&c.x<121)body.cross(c.x,c.y,1.6,C.muted)
 body.lines([c,end],.28,C.line,[1.7,1])
 if(edge.length)body.circle(c.x,c.y,r.diameter*scale/2,.29,C.muted,'',[2,1.7])
 drawRelief(body,scene,r,pos,scale,.55)
 const tag=add(p,mul(m.normal,12))
 body.lines([p,tag],.36,C.orange)
 body.tag(tag.x,tag.y,i+1,3.6,C.orange)
 q.place(body,0,0,1,box)
 q.line(128,3,128,59,.3,C.grid)
 const rows:[string,string][]=[
   ['Depth',fmt(r.spec.depth,2)],
   ['Circle Ø',fmt(r.diameter,2)],
   ['Flat chord',fmt(r.width,2)],
   ['Edge span',gap===null?'—':fmt(gap,2)]
 ]
 rows.forEach(([label,value],j)=>{
    q.text(134,11+j*13,label,4.5,C.muted,'plain','start',36)
    q.num(197,11+j*13,value,4.75,j===3?C.blue:C.ink,'end',26)
 })
 return q
}

function fit(q:Sheet,a:Sheet,x:number,y:number,w:number,h:number){
 const scale=Math.min(w/a.w,h/a.h)
 q.place(a,x+(w-scale*a.w)/2,y+(h-scale*a.h)/2,scale)
}
export function reliefRecords(ctx:PrintCtx,id?:string){
 const rows=enabledReliefs(ctx,id)
 return rows.map(({r,i})=>{
   const f=r.spec,m=r.mark,which=f.tube
   const q=newSheet(ctx,'Relief '+(i+1)+' · '+shortName(which))
   const pad=pageMargin(ctx),w=q.w-2*pad,h=q.h-2*pad
   const fmt2=(v?:number|null)=>v==null?'—':fmt(v,2)
   const face=reliefFace(f)
   const from=f.fromB?'B':'A'
   const y=head(q,ctx,q.name+'   /   '+face,'A · Dropout     /     B · '+stayEnd(ctx,which)+'     /     Leveled top view, front to right, drive side below',r.holds.length?'HOLD   /   mm':'Reference   /   mm')
   const planH=Math.min(54,(h-134)*.43),detailH=Math.min(63,h-134-planH)
   const mark=fmt(f.offset,2)+' mm along the '+face.toLowerCase()+' edge from '+from
   q.text(pad,y+4,mark,4.15,C.blue,'bold','start',w*.73)
   q.text(pad+w,y+4,shopName(which),3,C.ink,'bold','end',w*.26)
   fit(q,reliefPlan(ctx,which,i),pad,y+5,w,planH)
   const y1=table(q,pad,y+5+planH,w,[['Measurement',-53],['From A',27],['From B',27],['Reference',-77]],[
     ['Edge distance',fmt2(m?.edgeA),fmt2(m?.edgeB),face+' outline in plan'],
     ['Straight projection',fmt2(m?.run),fmt2(m?.back),'Along the A–B side datum'],
     ['Developed station',fmt2(m?.station),m?fmt2(ctx.s.tubes[which].length-m.station):'—','Closest centerline estimate']
   ],{h:7.5,accent:[f.fromB?2:1]})
   q.text(pad,y1+8,'RELIEF '+(i+1)+'   /   DETAIL',3.2,C.navy,'bold')
   q.text(pad+w,y1+8,'Reference only',2.95,C.muted,'plain','end')
   fit(q,reliefDetail(ctx,i),pad,y1+10,w,detailH)
   const y2=y1+detailH+17
   q.text(pad,y2,'Edge limits from A',3.1,C.ink,'bold')
   q.text(pad+w,y2,fmt2(m?.first)+'    to    '+fmt2(m?.last)+' mm     /     Edge length '+fmt2(r.edgeLength)+' mm',3.3,C.ink,'mono','end',w*.7)
   const holds=r.holds.length>0
   const print=readyStay(ctx,which)
   note(q,{x:pad,y:y2+5,w,h:27},holds?'HOLD    /    '+r.holds[0]:!print?'Check the other reliefs on this stay':'Check the outline against a formed sample',[
      r.holds[1]||r.hints[0]||'A straight edge gives the flat chord. Bends change the span along the actual edge.',
      r.hints[1]||(holds?'Check the red projection against the entire edge before changing the depth or mark.':'The dot marks the original edge. The orange curve shows the proposed profile in plan.'),
      'Clearance checks use the full stay. Confirm wall, reinforcement and joint clearance separately.'
   ],holds||!print)
   foot(q,ctx,print?'See the 1:1 sheet for the leveled profile. Do not scale this page.':'This stay is omitted from 1:1 relief and DXF sheets until holds are cleared.')
   return q
 })
}
export function reliefTiles(ctx:PrintCtx,id:string){
 if(!readyStay(ctx,id)||!enabledReliefs(ctx,id).length)return []
 const q=reliefPlan(ctx,id)
 return tile(q,ctx,'Reliefs · '+shopName(id),'A · Dropout   /   B · '+stayEnd(ctx,id)+'   /   Leveled top · drive side below   /   Orange arc · proposed profile   /   Dot · edge mark')
}
export const reliefSheets=(ctx:PrintCtx,id?:string)=>[...reliefRecords(ctx,id),...readyStays(ctx).filter(key=>!id||id===key).flatMap(key=>reliefTiles(ctx,key))]
