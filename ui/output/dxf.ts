// 2D model space, millimeters. A single list drives the preview and export.
// Circles remain circles. Tube envelopes are sampled along the solved axis.
import {Scene,V,Pattern,activeIds,shortName,shopName,profile} from '../types'
import {enabledReliefs,projected,readyStays,reliefArc,reliefFace} from '../relief'
import {bandOK,tag,footprint,registrations,colorIndex} from '../fittings'
import {sector} from '../print/cone'
import {develop} from '../fullWrap'
import {localViews,receive,stripeWord,crossBridge,doubleWord} from '../shop'
import {pt,off,dist,xy,fmt,compact,add,sub,mul} from '../math'
import {cheeks,elevation,pairFor,plateTransform} from '../linkage/shapes'
import {Corner,outerRim,windowRim} from '../linkage/plates'
import {forkAxes,forkBounds,envelope} from '../fork/drawing'
import {Sheet,C} from '../print/draft'

type Path={kind:'poly',points:V[],closed:boolean,arcs?:{p:V,bulge:number}[],cubic?:[V,V,V,V]}
type Ring={kind:'circle',p:V,r:number}
type Label={kind:'label',p:V,value:string,size:number}
type Entity=(Path|Ring|Label)&{layer:string,color:number}
const n=(a:number)=>{if(!Number.isFinite(a))throw Error('Non-finite coordinate. Check the design.');return Number(a.toFixed(7))}
const text=(a:string)=>a.replace(/[\n\t\r]/g,' ').replace(/[^\x20-\x7E]/g,x=>'\\U+'+x.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')).slice(0,230)
const swatches:Record<number,string>={1:C.red,2:C.orange,3:C.green,4:'#19888C',5:C.blue,6:'#975190',7:C.ink,8:C.muted,9:C.line}
export class Drawing{
 entities:Entity[]=[]
 constructor(public name:string,public info:string){}
 poly(layer:string,points:V[],closed=false,color=7){
   const clean=points.filter((p,i)=>!i||dist(xy(p),xy(points[i-1]))>1e-6)
   if(closed&&clean.length&&dist(xy(clean[0]),xy(clean.at(-1)!))<1e-6)clean.pop()
   if(clean.length>1)this.entities.push({kind:'poly',layer,points:clean,closed,color})
 }
 // A single polyline with true circular bulges. Only the thumbnail
 // uses samples. Each bulge belongs to the segment leaving its vertex.
 rounded(layer:string,arcs:{p:V,bulge:number}[],preview:V[],color=7,closed=true){
   this.entities.push({kind:'poly',layer,points:preview,arcs,closed,color})
 }
 spline(layer:string,cubic:[V,V,V,V],preview:V[],color=7){
   this.entities.push({kind:'poly',layer,points:preview,closed:false,color,cubic})
 }
 contour(layer:string,arcs:Corner[],map:(q:[number,number])=>V,color=7){
   if(!arcs.length)return
   this.rounded(layer,arcs.flatMap(c=>[
     {p:map(c.a),bulge:Math.tan(c.sweep/4)},{p:map(c.b),bulge:0}
   ]),arcs.flatMap(c=>{
     const n=Math.max(1,Math.ceil(45*c.sweep))
     return Array.from({length:n+1},(_,i)=>{
       const t=c.start+c.sweep*i/n
       return map([c.center[0]+c.r*Math.cos(t),c.center[1]+c.r*Math.sin(t)])
     })
   }),color)
 }
 line(layer:string,a:V,b:V,color=7){this.poly(layer,[a,b],false,color)}
 cross(layer:string,p:V,r=3,color=6){
   this.line(layer,off(p,-r,0),off(p,r,0),color);this.line(layer,off(p,0,-r),off(p,0,r),color)
 }
 ring(layer:string,p:V,r:number,color=7){if(r>0)this.entities.push({kind:'circle',p,r,layer,color})}
 label(layer:string,p:V,value:string,size=4,color=8){this.entities.push({kind:'label',p,value,size,layer,color})}
 get bounds(){
   let x=Infinity,y=x,u=-x,v=-x
   const use=(p:V,r=0)=>{x=Math.min(x,p.x-r);y=Math.min(y,p.y-r);u=Math.max(u,p.x+r);v=Math.max(v,p.y+r)}
   for(const a of this.entities){
    if(a.kind==='poly')a.points.forEach(p=>use(p))
    else if(a.kind==='circle')use(a.p,a.r)
    else{use(a.p);use(off(a.p,a.value.length*a.size*.76,1.3*a.size))}
   }
   return {x,y,u,v}
 }
 preview(){
   const {x,y,u,v}=this.bounds
   if(!Number.isFinite(u+v+x+y))throw Error('No finite entities selected.')
   const w=u-x,h=v-y,r=Math.max(w,h)/25
   const q=new Sheet(w+2*r,h+2*r,this.name),to=(p:V)=>pt(p.x-x+r,v-p.y+r),heavy=Math.max(.26,w/1150,h/780)
   for(const a of this.entities){
    q.layer=a.layer
    const color=swatches[a.color]||C.ink,k=a.color===7?heavy:heavy*.76
    if(a.kind==='poly')q.lines(a.points.map(to),k,color,[],a.closed)
    else{
     const p=to(a.p)
     if(a.kind==='circle')q.circle(p.x,p.y,a.r,k,color)
     else q.text(p.x,p.y,a.value,a.size*1.23,color)
    }
   }
   return q
 }
 file(){
   const rows:(string|number)[]=[]
   const add=(...pairs:(string|number)[])=>rows.push(...pairs)
   const {x,y,u,v}=this.bounds
   const pos=(code:number,p:V)=>add(code,n(p.x),code+10,n(p.y),code+20,0)
   const layers=new Map<string,number>([['0',7]])
   this.entities.forEach(a=>layers.set(a.layer,a.color))
   let seed=32
   const id=()=> (seed++).toString(16).toUpperCase()
   const section=(name:string)=>add(0,'SECTION',2,name)
   const end=()=>add(0,'ENDSEC')
   const table=(name:string,handle:string,count:number)=>add(0,'TABLE',2,name,5,handle,330,'0',100,'AcDbSymbolTable',70,count)
   const symbol=(type:string,handle:string,owner:string,record:string)=>add(0,type,5,handle,330,owner,100,'AcDbSymbolTableRecord',100,record)
   const entity=(type:string,layer:string,owner='D')=>add(0,type,5,id(),330,owner,100,'AcDbEntity',8,layer)
   const zero=pt(0,0)
   section('HEADER')
   add(9,'$ACADVER',1,'AC1015',9,'$DWGCODEPAGE',3,'ANSI_1252',9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,9,'$LUNITS',70,2,9,'$LUPREC',70,5,9,'$HANDSEED',5,'FFFFF')
   add(9,'$INSBASE');pos(10,zero)
   add(9,'$EXTMIN');pos(10,pt(x,y));add(9,'$EXTMAX');pos(10,pt(u,v));end()
   section('CLASSES');end()
   section('TABLES')
   table('LTYPE','1',3)
   for(const lt of ['ByBlock','ByLayer','Continuous']){
     symbol('LTYPE',id(),'1','AcDbLinetypeTableRecord');add(2,lt,70,0,3,lt==='Continuous'?'Solid line':'',72,65,73,0,40,0)
   }
   add(0,'ENDTAB');table('LAYER','2',layers.size)
   for(const [key,ink] of layers){
     symbol('LAYER',id(),'2','AcDbLayerTableRecord');add(2,key,70,0,62,ink,6,'Continuous')
   }
   add(0,'ENDTAB');table('STYLE','3',1)
   symbol('STYLE','4','3','AcDbTextStyleTableRecord')
   add(2,'Standard',70,0,40,0,41,1,50,0,71,0,42,4,3,'txt',4,'',0,'ENDTAB')
   const spaces=[['*Model_Space','D'],['*Paper_Space','E']]
   table('BLOCK_RECORD','9',2)
   for(const [name,handle] of spaces){symbol('BLOCK_RECORD',handle,'9','AcDbBlockTableRecord');add(2,name)}
   add(0,'ENDTAB');end()
   section('BLOCKS')
   for(const [name,handle] of spaces){
    entity('BLOCK','0',handle);add(100,'AcDbBlockBegin',2,name,70,0);pos(10,zero)
    add(3,name,1,'');entity('ENDBLK','0',handle);add(100,'AcDbBlockEnd')
   }
   end();section('ENTITIES')
   for(const a of this.entities){
    if(a.kind==='poly'){
     if(a.cubic){
       // A clamped degree-three B-spline with four control points represents
       // the exact cubic Bezier. No sampled fit points enter the CAD file.
       entity('SPLINE',a.layer);add(100,'AcDbSpline',210,0,220,0,230,1,70,8,71,3,72,8,73,4,74,0)
       for(const t of [0,0,0,0,1,1,1,1])add(40,t)
       for(const p of a.cubic)pos(10,p)
     }else if(a.arcs){
       entity('LWPOLYLINE',a.layer);add(100,'AcDbPolyline',90,a.arcs.length,70,a.closed?1:0)
       for(const {p,bulge} of a.arcs)add(10,n(p.x),20,n(p.y),42,Number(bulge.toFixed(13)))
     }else if(a.points.length===2&&!a.closed){
       entity('LINE',a.layer);add(100,'AcDbLine');pos(10,a.points[0]);pos(11,a.points[1])
     }else{
       entity('LWPOLYLINE',a.layer);add(100,'AcDbPolyline',90,a.points.length,70,a.closed?1:0)
       for(const p of a.points)add(10,n(p.x),20,n(p.y))
     }
    }else if(a.kind==='circle'){
     entity('CIRCLE',a.layer);add(100,'AcDbCircle');pos(10,a.p);add(40,n(a.r))
    }else{
     entity('TEXT',a.layer);add(100,'AcDbText');pos(10,a.p);add(40,n(a.size),1,text(a.value),7,'Standard',100,'AcDbText')
    }
   }
   end();section('OBJECTS');add(0,'DICTIONARY',5,'F',330,'0',100,'AcDbDictionary',281,1);end()
   add(0,'EOF')
   return rows.join('\r\n')+'\r\n'
 }
}
export function reliefDxf(scene:Scene){
 const ids=readyStays(scene)
 if(!ids.length)throw Error('Enable a relief and clear the holds on that stay before exporting.')
 const d=new Drawing('Stay reliefs','Leveled plans · projection only · drive below · held stays omitted')
 let top=0
 for(const id of ids){
    const edges=scene.s.relief_edges[id],t=scene.s.tubes[id]
    const vertices=[...edges.inside,...edges.outside]
    const low=Math.min(...vertices.map(p=>p.y),0),high=Math.max(...vertices.map(p=>p.y),0)
    const to=(p:V)=>pt(p.x,top-p.y+low-26)
    const prefix=id.toUpperCase()+'_'
    d.label('NOTES',pt(0,top-6),shopName(id)+'    /    Leveled plan    /    Drive below    /    2D reference only',5)
    d.poly(prefix+'ORIGINAL',[...edges.inside,...edges.outside.slice().reverse()].map(to),true,8)
    d.poly(prefix+'CENTER',t.stations.map(q=>to(projected(scene,id,q.p))),false,4)
    d.line('BIKE_CENTER',to(pt(0,0)),to(pt(scene.s.m[id+'Run'],0)),8)
    d.label('NOTES',off(to(projected(scene,id,t.a)),-14,-2),'A',5,7)
    d.label('NOTES',off(to(projected(scene,id,t.b)),10,-2),'B',5,7)
    for(const {i,r} of enabledReliefs(scene,id)){
       const m=r.mark!,n=prefix+'RELIEF_'+(i+1)
       const {arc}=reliefArc(edges,r)
       if(!arc.length)throw Error('Check the intersections for relief '+(i+1))
       d.poly(n,arc.map(to),false,1)
       d.cross(n+'_MARK',to(m.pin),2,5)
       d.line(n+'_DEPTH',to(m.pin),to(sub(m.pin,mul(m.normal,r.spec.depth))),5)
       d.label(n+'_ID',to(add(m.pin,mul(m.normal,9))),String(i+1),4,1)
    }
    top-=high-low+44
    for(const {i,r} of enabledReliefs(scene,id)){
       const f=r.spec
       d.label('NOTES',pt(0,top),'#'+(i+1)+'  '+reliefFace(f)+'   /   Edge '+compact(f.offset)+' from '+(f.fromB?'B':'A')+'   /   Depth '+compact(f.depth)+'   /   Dia '+compact(r.diameter,3)+'   /   Flat chord '+compact(r.width,3),4,7)
       top-=9
    }
    top-=12
 }
 return d
}
export function fittingDxf(scene:Scene){
 const out=new Drawing('Cable fitting bands','Paper layouts in millimeters. A left, B right. Crosses locate centers. Check real hardware before cutting.')
 let x=0
 for(const [i,p] of scene.s.routes.entries()){
   if(!p.mark||!bandOK(p))continue
   const m=p.mark,circ=Math.PI*m.h,mid=pt(x+p.band/2,-circ*.5)
   const id='MARK_'+(i+1)+'_'+p.spec.tube.toUpperCase()
   out.poly(id+'_BAND',[pt(x,0),pt(x+p.band,0),pt(x+p.band,-circ),pt(x,-circ)],true)
   out.cross(id+'_CENTER',mid,2.6,7)
   out.poly(id+'_ENVELOPE',footprint(p).map(u=>off(mid,u.x,-u.y)),true,colorIndex(p))
   for(const r of registrations(p))for(const delta of r.drive?[-.42,.42]:[0]){
      out.line(id+(r.drive?'_DOUBLE':'_SINGLE'),pt(x,-r.y+delta),pt(x+p.band,-r.y+delta),r.drive?2:5)
   }
   out.label('NOTES',pt(x,11),tag(p,i),2.7)
   out.label('NOTES',pt(x,5),'A '+fmt(m.a,2)+'  /  B '+fmt(m.b,2),2.7)
   out.label('NOTES',pt(x,-circ-6),'A LEFT   /   DRIVE DOUBLE',2.58)
   x+=Math.max(p.band+16,78)
 }
 if(!x)throw Error('No eligible round, straight sections for 1:1 bands.')
 return out
}
import {movingOutlines} from '../yoke/moving'
import {fittedSide} from '../scene/side'
export function frameDxf(scene:Scene,options:{wheels:boolean,centers:boolean,contacts:boolean,triangle:boolean}){
 const {doc,s}=scene,{p,tubes}=s,{g}=doc.design
 const out=new Drawing('Frame layout',s.motion?'Full extension. BB at 0,0. X forward and Y up in mm. Suspension axes and pivot centers for layout only.':'BB at 0,0. X forward, Y up. Side projection in mm at design sag. Axes reach datums. Resolved skins show the visible cut. Check individual wraps.')
 const ids=activeIds(doc.design,s).filter(k=>!crossBridge(k)&&(k.startsWith('f')?options.wheels&&!options.triangle&&!k.endsWith('L'):!options.triangle||!/^(cs|ss)/.test(k)))
 for(const id of ids){
   const t=tubes[id],key=id.toUpperCase()
   if(!t.form_ok)throw Error(shopName(id)+' has unresolved bends. Check the tube before exporting its profile.')
   if(id==='bb'){
    const b=profile(doc.design,id)
    out.ring('BB',p.bb,b.h/2);out.ring('BB',p.bb,b.h/2-b.wall);continue
   }
   if(id==='fc'&&dist(xy(t.a),xy(t.b))<.001)out.ring(key+'_SKIN',t.a,t.stations[0].h/2)
   else out.poly(key+'_SKIN',fittedSide(id.startsWith('f')?{...t,outlines:envelope(scene,t,xy)}:t).outline,true)
   if(options.centers){
     out.poly(key+'_AXIS',t.stations.map(a=>a.p),false,5)
     for(const a of [t.a,t.b])out.cross('JOINTS',a,3,6)
     for(const a of t.bends){out.cross(key+'_TANGENTS',a.start);out.cross(key+'_TANGENTS',a.end)}
   }
 }
 if(!options.triangle&&s.motion){
  const f=s.motion.unloaded
  for(const row of movingOutlines(scene,f))out.poly('LAYOUT_YOKE_'+(row.left?'ND':'D'),row.points.map(xy),true,5)
  for(const v of f.bars)if(v.side==='Drive'||v.part.startsWith('Brake'))out.line('LINK_'+v.code,xy(v.start),xy(v.end),3)
  for(const b of elevation(f))if(b.side==='Non-drive'&&doc.design.linkage?.hardware.members?.[b.code])
     out.poly('LINK_'+b.code+'_ND',b.chain.map(xy),false,5)
  for(const t of f.targets??[])out.ring('TARGET_'+t.code+'_'+t.joint+(t.side<0?'_ND':'_D'),pt(...f.points[t.joint]),t.diameter/2,8)
  if(s.motion.rockers?.length)for(const face of cheeks(f,doc.design.linkage!.hardware)){
    if(face.side!=='Drive')continue
    const plate=pairFor(face,s.motion.rockers)
    if(!plate||plate.cutHolds.length)continue
    const transform=plateTransform(face,plate),key='LAYOUT_'+plate.key
    // Side projection only. No duplicate plate cutting profiles or bores.
    out.contour(key+'_SKIN',outerRim(plate,'drive','outside'),q=>xy(transform(q)),8)
    out.contour(key+'_WINDOW',windowRim(plate,'drive','outside'),q=>xy(transform(q)),8)
  }
  for(const [id,[x,y]] of Object.entries(f.points)){
    // Study marks only. A circle here could be mistaken for a drill diameter.
    out.cross('PIVOT_'+id,pt(x,y),options.centers?5:2,4)
  }
  out.line('SHOCK_EF',pt(...f.points.E),pt(...f.points.F),2)
 }
 if(!options.triangle&&!s.motion){
  if(g.enableCSBridge)out.ring('BRIDGES',p.bridgeCS,doc.design.tubes.cbr.h/2)
  if(g.enableSSBridge)out.ring('BRIDGES',p.bridgeSS,doc.design.tubes.sbr.h/2)
 }
 for(const [i,row] of s.routes.entries()){
   const a=row.mark,f=row.spec
   if(!a||!f.enabled||!ids.includes(f.tube))continue
   const key=(row.holds.length?'HOLD_':'')+'FITTING_'+(i+1)+'_'+f.tube.toUpperCase()
   out.cross(key,a.skin,2.5,colorIndex(row))
   out.line(key+'_AXIS',a.skin,add(a.skin,mul(a.ray,8)),colorIndex(row))
 }
 for(const [k,row] of s.mounts.entries()){
   const r=row.spec
   if(!r.enabled||r.mockup||row.holds.length||r.tube.startsWith('fb'))continue
   const key='BOSS_'+(k+1)+'_'+r.tube.toUpperCase(),c=5
   for(const b of row.marks){
     out.cross(key,b.skin,2.5,c)
     out.line(key+'_AXIS',b.skin,add(b.skin,mul(b.normal,r.height+6)),c)
   }
   if(row.envelope){
      const e=row.envelope,n=mul(e.normal,e.width*.5),a=e.start,b=add(e.end,mul(e.axis,r.extract))
      out.poly('CARGO_'+(k+1),[sub(a,n),sub(b,n),add(b,n),add(a,n)],true,8)
   }
 }
 out.cross('ORIGIN',p.bb,8,1)
 if(options.wheels){
  for(const end of ['rear','front'] as const){
   out.ring('TIRE',p[end],g[`${end}Dia`]/2,8)
   out.ring('BEAD',p[end],g[`${end}Bsd`]/2,9)
   out.ring('AXLE',p[end],g[`${end}Axle`]/2)
   out.cross('AXIS',p[end],14,5)
  }
  out.line('GROUND',pt(p.rear.x-g.rearDia/2,-s.m.bbHeight),pt(p.front.x+g.frontDia/2,-s.m.bbHeight),8)
  out.poly('FORK_REF',[p.front,p.crown,p.steerTop],false,5)
 }
 if(options.contacts){
   out.poly('COCKPIT',[p.steerTop,p.stemBase,p.bar,p.hands],false,4)
   out.poly('SEATPOST',[p.postEnd,p.post,p.clamp,p.saddle],false,4)
   out.line('CRANK',p.bb,p.pedal,4)
   for(const a of [p.saddle,p.pedal,p.hands,p.bar])out.cross('CONTACTS',a,5,3)
 }
 return out
}



export function stayDxf(scene:Scene,id:string){
 const m=scene.s.tubes[id]
 if(!m?.form_ok)throw Error('Resolve the stay bends before exporting this drawing.')
 const {side,plan,sideOutline,topOutline,s,z,run}=localViews(m)
 const ox=Math.min(0,...sideOutline.map(p=>p.x))
 const low=Math.min(0,...sideOutline.map(p=>p.y)),high=Math.max(0,...topOutline.map(p=>p.y))
 const dy=low-high-52,aux=(v:V)=>off(v,0,dy)
 const out=new Drawing(shopName(id),'Side A at 0,0 with X toward B. Leveled top view has drive below the marked centerline. +Y is non-drive.')
 out.poly('SIDE_SKIN',sideOutline,true);out.poly('SIDE_AXIS',s,false,5)
 out.line('SIDE_REF',pt(0,0),pt(run,0),9)
 const a=side(m.a),b=side(m.b)
 out.cross('END_CENTERS',a);out.cross('END_CENTERS',b)
 out.poly('AUX_SKIN',topOutline.map(aux),true);out.poly('AUX_AXIS',z.map(aux),false,5)
 out.line('CENTER_PLANE',pt(0,dy),pt(run,dy),8)
 const c=aux(plan(m.a)),d=aux(plan(m.b))
 out.cross('END_CENTERS',c);out.cross('END_CENTERS',d)
 out.label('NOTES',pt(ox,Math.max(...sideOutline.map(p=>p.y))+12),shopName(id)+' / Side / A to B / mm',5)
 out.label('NOTES',pt(ox,dy+high+12),'Leveled top / drive below / CL Y = '+compact(dy,6),5)
 for(const p of [a,c])out.label('ENDS',off(p,-14,-2),'A',5,5)
 for(const p of [b,d])out.label('ENDS',off(p,10,-2),'B',5,5)
 for(const b of m.bends){
   for(const p of [b.start,b.end]){
     out.cross('SIDE_TANGENTS',side(p),2,1)
     out.cross('AUX_TANGENTS',aux(plan(p)),2,1)
   }
 }
 return out
}
export function fullWrapDxf(scene:Scene,pats:Pattern[],id:string){
 const d=develop(scene,pats,id),{span:L,circ:P,start:a,finish:b}=d
 // Dedicated end contours avoid sending the seam or registration ticks to a cutter.
 const msg=d.omitted.length?' · '+d.omitted.length+' held centers omitted. See placement sheets.':''
 const out=new Drawing(d.title+' · Full wrap','X from the A tip. Y decreases clockwise from the seam looking into A. Centers are reference crosses.'+msg)
 const map=(v:V)=>pt(v.x,-v.y)
 for(const edge of [a,b])out.poly('CUT_'+edge.end,edge.points.map(map),false,7)
 const band=(y:number,layer:string,color:number)=>{
    const i=a.points.reduce((k,p,i,rows)=>Math.abs(p.y-y)<Math.abs(rows[k].y-y)?i:k,0)
    out.line(layer,pt(a.points[i].x,-y),pt(b.points[i].x,-y),color)
 }
 band(0,'PAPER_SEAM',8);band(P,'PAPER_SEAM',8)
 d.quarters.forEach((y,i)=>band(y,['SINGLE','DOUBLE','OPPOSITE','BACK'][i],i===0?5:i===1?2:9))
 out.label('NOTES',pt(0,5),'A / '+a.name,3,5)
 out.label('NOTES',pt(Math.max(0,L-36),5),b.name+' / B',3,5)
 out.label('NOTES',pt(0,-P-9),'TIP TO TIP '+fmt(L,2)+' mm   /   C '+fmt(P,2)+' mm   /   SEAM '+fmt(d.seam,2)+' deg CW from A'+msg,3,8)
 for(const m of d.marks){
    const p=pt(m.x,-m.y)
    out.cross(m.name.startsWith('M')?'BOSS_CENTERS':'FITTING_CENTERS',p,2.5,m.name.startsWith('M')?6:3)
    out.label('MARK_IDS',off(p,3,1.4),m.name,2.8,7)
 }
 return out
}

export function patternDxf(scene:Scene,pats:Pattern[],id:string,ends:'both'|'A'|'B'){
 const tube=scene.s.tubes[id],set=pats.filter(p=>p.id===id&&(ends==='both'||p.end===ends))
 if(!tube?.form_ok||!set.length)throw Error('Choose a modeled notched end.')
 if(set.some(p=>p.issue))throw Error(set.find(p=>p.issue)!.issue||'Check the selected contour.')
 const out=new Drawing(shopName(id)+' · Contours','A on the left. X from A along the developed axis. Y decreases toward '+doubleWord(id)+' from the single stripe. CUT layers contain only the contour.')
 const a=set.find(q=>q.end==='A'),b=set.find(q=>q.end==='B')
 for(const p of set){
  const first=p.end==='A'
  const X=(d:number)=>first?d:tube.length-d
  const endX=X(Math.min(p.hi+26,p.stock.run))
  // Full cones share a single apex. A taper on just one end (or before
  // a bend) must be developed about that joint, especially at B.
  const local=p.stock.run<tube.length-1e-6
  const slope=first||local?p.cone:-p.cone, r0=first||local?p.height/2:p.height/2-slope*tube.length
  const stamp=(u:number,d:number)=>{
   if(!slope)return pt(d,-u)
   const v=sector(r0,slope,local?X(d):d,u/p.width)
   return pt(local?X(v.x):v.x,-v.y-Math.PI*r0)
  }
  const rim=p.points.map(([u,d])=>stamp(u,X(d)))
  out.poly('CUT_'+p.end,rim,false,7)
  for(const ix of [0,1,2,3,4]){
   const edge=rim[(rim.length-1)*ix/4]
   out.line(ix===1?doubleWord(id).toUpperCase():ix===0||ix===4?'SINGLE':'GUIDES',edge,stamp(p.width*ix/4,endX),ix===1?2:ix===0||ix===4?5:9)
  }
  if(slope)out.poly('DATUM',p.points.map(([u])=>stamp(u,X(0))),false,8)
  else out.line('DATUM',pt(X(0),5),pt(X(0),-p.width-5),8)
  const label=p.end+' to '+receive(p.into)+(p.approximation?' / Flat estimate only':p.cone?local?' / Local sector':' / Cone sector':'')
  out.label('NOTES',pt(Math.min(X(p.lo),endX),8),label,3.2,8)
  out.label('NOTES',pt(Math.min(X(p.lo),endX),-p.width-8),'Single stripe / '+stripeWord(id),3.2,5)
 }
 if(a&&b){
   const local=set.some(p=>p.stock.run<tube.length-1e-6)
   out.line('DEVELOPED',pt(0,22),pt(local?tube.length:tube.length*Math.hypot(1,a.cone),22),9)
   out.label('NOTES',pt(0,26),(local?'Separate ends / Axial run ':a.cone?'Axial spacing ':'Developed joint spacing ')+compact(tube.length,4)+' mm / A to B / Printed side out',4)
 }
 return out
}



// Model space is millimetres. Plan Y is positive to the left of the bike.
// Sections are viewed from the rear, so X is positive to the drive side.
import {projectedTube,projectRear,StayPair,rearSlice,trialStation,tirePlan,sectionName,stationMax} from '../rear'
export function rearDxf(ctx:Scene,pair:StayPair,station:number|undefined,slice:boolean,wheel:boolean){
 const {doc,s}=ctx,{tubes,p,m}=s,g=doc.design.g
 const at=Math.max(0,Math.min(station??trialStation(ctx,pair),stationMax(ctx)))
 const ids=[pair,pair+'L']
 if(ids.some(k=>!tubes[k].form_ok))throw Error('Clear both stay bend errors before exporting a rear layout.')
 if(slice){
   const c=rearSlice(ctx,at,pair)
   const name=sectionName(pair)+' section '+compact(at)+' mm'
   const o=new Drawing(name,'Looking forward from behind. X toward drive, Y up from BB. At '+compact(at)+' mm forward of the axle. Untrimmed profiles at the joints.')
   if(!c.left.curves.length&&!c.right.curves.length)throw Error('No stays at this station. Select a position within the pair.')
   const heights=[...c.left.curves,...c.right.curves].flat().map(p=>p.y)
   const y=(Math.max(...heights)+Math.min(...heights))/2
   o.line('FRAME_CL',pt(0,Math.min(...heights)-20),pt(0,Math.max(...heights)+20),8)
   if(wheel)for(const curve of c.tire)o.poly('TIRE_XSEC',curve,true,8)
   for(const q of c.ring)o.poly('RING_XSEC',q,true,9)
   for(const r of [c.left,c.right]){
     const name=r.id.endsWith('L')?'LEFT':'DRIVE'
     for(const loop of r.curves)o.poly(name+'_OUTER',loop,true,name==='LEFT'?3:5)
     for(const a of r.centers)o.cross(name+'_AXIS',a.p,2)
   }
   return o
 }
 const o=new Drawing(sectionName(pair)+' pair','Top view. Rear axle at 0,0. X forward, Y toward non-drive. Installed envelopes, bend tangents and joint centers in mm.')
 const anchor=(p0:V)=>off(p0,-p.rear.x,0)
 const project=(p0:V)=>anchor(projectRear(p0,'plan'))
 if(wheel)o.poly('TIRE_PLAN',tirePlan(ctx).map(anchor),true,8)
 for(const id of ids){
   const l=id.endsWith('L'),k=(l?'LEFT_':'DRIVE_')+pair.toUpperCase()
   const t=tubes[id]
   const a=projectedTube(t,'plan')
   o.poly(k+'_SKIN',a.outline.map(anchor),true,l?3:5)
   o.poly(k+'_AXIS',a.axis.map(anchor),false,8)
   for(const b of t.bends){
      o.cross(k+'_TANGENTS',project(b.start),2,4)
      o.cross(k+'_TANGENTS',project(b.end),2,4)
      o.cross(k+'_CORNERS',project(b.corner),2,6)
   }
   for(const v of [t.a,t.b])o.cross(k+'_JOINTS',project(v),3,1)
 }
 const b=pair==='cs'?'cbr':'sbr'
 if(tubes[b]&&(pair==='cs'?g.enableCSBridge:g.enableSSBridge)){
    const v=tubes[b],w=doc.design.tubes[b].h/2
    const a=project(v.a),e=project(v.b),d=sub(e,a),n=mul(pt(-d.y,d.x),w/Math.max(1e-8,Math.hypot(d.x,d.y)))
    o.line('BRIDGE_AXIS',a,e,8)
    o.poly('BRIDGE',[add(a,n),sub(a,n),sub(e,n),add(e,n)],true,4)
 }
 o.line('AXLE',pt(0,-g.hubWidth/2),pt(0,g.hubWidth/2),7)
 o.line('FRAME_CL',pt(-15,0),pt(m.chainX+15,0),8)
 o.line('SECTION',pt(at,-g.hubWidth/2-12),pt(at,g.hubWidth/2+12),1)
 o.cross('REAR',pt(0,0),5,6);o.cross('BB',pt(m.chainX,0),5,6)
 if(g.bbPresent){
   const a=m.chainX-doc.design.tubes.bb.h/2,b=m.chainX+doc.design.tubes.bb.h/2,w=g.bbWidth/2
   o.poly('SHELL',[pt(a,w),pt(b,w),pt(b,-w),pt(a,-w)],true,7)
 }
 return o
}

/** A fork jig has its own datum, separate from the BB. Both views share the
 * crown race Y zero. The front view's X zero is labeled when views are paired. */
export function forkDxf(scene:Scene,view:'both'|'front'|'side'='both',centers=true){
 const {s,doc}=scene,{m,p,tubes}=s,{g,forkBuild:f}=doc.design
 if(!f)throw Error('Create a fork build first.')
 const ids=activeIds(doc.design,s).filter(k=>k.startsWith('f'))
 if(ids.some(k=>!tubes[k].form_ok||!tubes[k].pattern_ok))throw Error('Resolve held fork bends and contours before DXF export.')
 const ax=forkAxes(scene),sMax=forkBounds(scene,'side').maxX,fMin=forkBounds(scene,'front').minX
 const sep=view==='both'?Math.ceil((sMax-fMin+72)/10)*10:0
 const out=new Drawing('Fork '+(view==='both'?'projections':view),view==='both'?'Race seat at (0, 0) for the drive side and ('+sep+', 0) for the front. Y up, drive on the left in front view. Projected tubes run to the joint datums.':'Origin at the race seat. Y up. '+(view==='front'?'Drive on the left.':'Forward to the right.')+' Projected tubes run to the joint datums.')
 const a=m.forkAxial
 for(const name of (['side','front'] as const)){
   if(view!=='both'&&view!==name)continue
   const front=name==='front',origin=front?sep:0,pre=front?'FRONT_':'SIDE_'
   const project=(v:V)=>{const p=ax[name](v);return pt(origin+p.x,-p.y)}
   const A=project(p.front)
   const line=(k:string,v:V,w:V,c=5)=>out.line(pre+k,v,w,c)
   const box=(k:string,x:number,y:number,left:number,right:number,h:number)=>out.poly(pre+k,[pt(x-left,y-h),pt(x+right,y-h),pt(x+right,y+h),pt(x-left,y+h)],true)
   if(centers){
     line('REFERENCE',pt(origin,m.steererAboveRace+6),pt(origin,-a-25),8)
     line('OFFSET',pt(origin,-a),A,5)
     out.cross(pre+'AXLE',A,6,5)
   }
   line('RACE',pt(origin-g.crownRace/2-5,0),pt(origin+g.crownRace/2+5,0))
   if(f.kind==='socket'){
     const mouth=project(p.fbMouth),leg=tubes.fb.stations.at(-1)!
     const r=front?Math.abs(mouth.x-origin)+leg.w/2:Math.max(tubes.fs.stations[0].h/2+2,Math.abs(f.lead)+leg.h/2)
     box('SOCKET_REF',origin,-g.crownDepth/2,r,r,g.crownDepth/2)
   }
   for(const id of ids){
     if(!front&&id.endsWith('L'))continue
     const t=tubes[id],key=pre+id.toUpperCase(),x=project(t.a),z=project(t.b)
     if(id.startsWith('fc')&&dist(x,z)<.001)out.ring(key+'_SKIN',x,t.stations[0].h/2)
     else out.poly(key+'_SKIN',envelope(scene,t,project),true)
     if(id.startsWith('fb')&&f.dropout==='socket')line('END_REF',x,pt(front?x.x:A.x,-a),8)
     if(centers){
       out.poly(key+'_AXIS',t.stations.map(st=>project(st.p)),false,5)
       for(const point of [x,z])out.cross(pre+'JOINT',point,3)
       for(const b of t.bends){
         out.poly(key+'_BEND',[b.start,b.corner,b.end].map(project),false,4)
         for(const v of [b.start,b.end])out.cross(key+'_TANGENT',project(v),2.6,3)
       }
       if(id.startsWith('fb')&&f.kind==='socket')out.cross(pre+'MOUTH',project(p[id+'Mouth']),4,2)
     }
   }
   for(const [k,row] of s.mounts.entries()){
     const r=row.spec
     if(!centers||!r.enabled||!r.tube.startsWith('fb')||r.mockup||row.holds.length)continue
     const key='BOSS_'+(k+1)+'_'+r.tube.toUpperCase()
     for(const b of row.marks){
       const skin=project(b.skin),tip=project(add(b.skin,mul(b.normal,r.height+(b.shim??0)+6)))
       out.cross(pre+key,skin,2.5,5)
       if(dist(skin,tip)>.001)line(key+'_AXIS',skin,tip)
     }
   }
   const r=f.dropout==='barrel'?f.bossDiameter/2:13.5,width=f.dropout==='barrel'?f.bossWidth:Math.max(8,f.outset+6)
   if(front){
     box('AXLE',origin,-a,g.frontHub/2,g.frontHub/2,g.frontAxle/2)
     for(const side of [-1,1])box('END_REF',origin+side*(g.frontHub+width)/2,-a,width/2,width/2,r)
   }else{
     out.ring(pre+'END_REF',A,r);out.ring(pre+'AXLE',A,g.frontAxle/2)
   }
   out.label('NOTES',pt(origin-26,m.steererAboveRace+16),front?'Front   /   R on left':'Drive side   /   forward >',5,5)
   out.label('NOTES',pt(origin-28,-a-Math.max(r,20)-20),front?'Hub  '+compact(g.frontHub)+' mm':'Parallel  '+fmt(a,2)+'   /   offset  '+compact(g.rake),4)
 }
 return out
}
