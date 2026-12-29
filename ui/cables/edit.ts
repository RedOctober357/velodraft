import {CableKey,Fitting,Patch,Pin,Scene,V} from '../types'
import {clamp,compact,cos,pt} from '../math'
import {fitting} from '../fittings'
import {axis,free,locate,nearest,pin,projectPin,Rail,Rails,resolvePin} from './anchors'
import {insertion,Run,sketchStop,Stop} from './paths'

export type Tool='select'|'point'|'guide'|'port'|'pan'
export type Edit={index:number,stops:Stop[],fitting?:Fitting,note:string}
export type Position='auto'|'last'|'selected'
const round=(x:number,n=2)=>Number(compact(x,n))
export function fitTo(key:CableKey,r:Rail,at:number,height:number,kind:string,existing?:Fitting):Fitting{
 const next=existing||{...fitting(kind),service:key,fromB:false}
 const span=r.length
 const clock=existing?.clock??(Math.abs(height)<r.radius(at)*.38?key==='brake'?270:90:height>0?0:180)
 // Station inversion supplies developed mm. Keep the original datum on a drag.
 return {...next,tube:r.id,side:false,clock,offset:Math.min(span,round((next.fromB?1-at:at)*span))}
}
function fittingStop(f:Fitting,r:Rail,row:number):Stop{
 const u=clamp(f.fromB?1-f.offset/r.length:f.offset/r.length,0,1)
 const off=cos(f.clock)*(r.radius(u)+(f.kind==='guide'?f.width/2:0))
 return {p:locate(r,u,off),axis:axis(r,u),port:f.kind==='port',row,order:0,name:f.kind==='port'?'Port':'Guide',problem:''}
}
export function plan(scene:Scene,run:Run,rails:Rails,p:V,tool:Tool,tolerance:number,lock:string,forceFree=false,drag=-1,position:Position='auto',selected=-1):Edit|null{
 const stops=run.stops.slice()
 const current=stops[drag]
 const base=current?.row!=null?scene.s.routes[current.row]?.spec:undefined
 const hardware=base?.kind||(drag<0&&(tool==='guide'||tool==='port')?tool:'')
 const key=run.key
 const i=current?drag:position==='selected'&&selected>=0?selected+1:position==='last'||key==='power'?stops.length:insertion(run,p)
 let next:Stop,spec:Fitting|undefined,note=''
 if(hardware){
   if(key==='frontBrake')return null
   const hit=nearest(rails,p,key,true,lock)
   if(!hit||hit.distance>hit.rail.radius(hit.at)+tolerance+(base?.width||0))return null
   spec=fitTo(key,hit.rail,hit.at,hit.offset,hardware,base)
   next=fittingStop(spec,hit.rail,current?.row??scene.s.routes.length)
   note=hit.rail.name+' · '+compact(spec.offset)+' mm from '+(spec.fromB?'B':'A')+' · '+compact(spec.clock)+'°'
 }else{
   if(!current&&tool!=='point')return null
   const q=forceFree||lock==='free'?free(p):projectPin(rails,p,key,tolerance,lock,current?.pin?.lower)
   if(lock&&q.target!==lock&&!forceFree)return null
   if(Math.max(Math.abs(q.x),Math.abs(q.y))>10000)return null
   const point={...q,z:current?.pin?.z,lower:q.target==='fork'?current?.pin?.lower:undefined,offset:round(q.offset),at:round(q.at,6),x:round(q.x),y:round(q.y),port:!!current?.port}
   next=sketchStop(point,rails,i)
   note=q.target==='free'?'BB  '+compact(q.x,1)+' , '+compact(q.y,1)+' mm':next.name+' · '+compact(100*q.at,1)+'%'
 }
 stops.splice(i,current?1:0,next)
 return {stops,index:i,fitting:spec,note}
}

// Pins and physical fittings share a per-line sequence. Only rows actually
// affected by a placement are changed. The parts list retains its order.
export function editPatch(scene:Scene,run:Run,edit:Edit,removeRow?:number):Patch{
 const pins:Pin[]=[],rows=scene.s.routes.map(r=>r.spec)
 let changed=false
 edit.stops.forEach((stop,i)=>{
   const order=i+1
   if(stop.pin)pins.push({...stop.pin,order})
   if(stop.row==null)return
   const f=edit.fitting&&i===edit.index?edit.fitting:rows[stop.row]
   if(!f)return
   if(f!==rows[stop.row]||f.order!==order){
      rows[stop.row]={...f,order}
      changed=true
   }
 })
 if(removeRow!=null){rows.splice(removeRow,1);changed=true}
 const line={...run.line,pins,manual:true}
 return {cables:{[run.key]:line},...changed?{routes:rows}:{}}
}
export function replaceAt(run:Run,index:number,stop:Stop|null,spec?:Fitting):Edit{
 const stops=run.stops.slice()
 if(stop)stops[index]=stop
 else stops.splice(index,1)
 return {stops,index,fitting:spec,note:''}
}
export function convert(scene:Scene,run:Run,rails:Rails,index:number,kind:'guide'|'port'):Edit|null{
 const stop=run.stops[index],q=stop?.pin
 if(!q||!stop.p)return null
 const r=rails[q.target]
 if(!r?.physical||run.key==='frontBrake')return null
 const f=fitTo(run.key,r,q.at,q.offset,kind)
 return replaceAt(run,index,fittingStop(f,r,scene.s.routes.length),f)
}
export function retarget(q:Pin,rails:Rails,id:string){
 const p=resolvePin(rails,q)||pt(q.x,q.y)
 const r=rails[id]
 const u=nearest(rails,p,'brake',false,id)
 const next=r?pin(id,u?.at??.5,0):free(p)
 return {...next,port:q.port,z:q.z,lower:id==='fork'?q.lower:undefined}
}
