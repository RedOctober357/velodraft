import type {Frame,Layout,Points} from '../linkage/model'
import type {Doc,Scene,V} from '../types'
import {O,add,sub,angle,delta,dist,pt,rot,cos,sin} from '../math'
import type {Chunk} from '../scene/render'

export type Mounting={on:'frame'|'link',pair?:'lower'|'coupler',atEnd?:boolean,x:number,y:number,turn:number}
export type Attachment=Mounting&{layout:Layout,choice:string,source?:string}
export type Source={choice:string,base?:Scene,error?:string}
export type Transform={origin:V,turn:number}
export const fixed:Mounting={on:'frame',x:0,y:0,turn:0}
export const place=(v:V,p:Transform)=>add(p.origin,rot(v,p.turn))
export const local=(v:V,p:Transform)=>rot(sub(v,p.origin),-p.turn)

export function attachment(doc:Doc,choice:string,m:Mounting):Attachment{
 if(!doc.design.linkage)throw Error('Choose a suspension layout first.')
 return {choice,layout:doc.design.linkage.layout,on:m.on,x:m.x,y:m.y,turn:m.turn,
   ...(m.on==='link'?{pair:m.pair??'lower',atEnd:m.atEnd===true}:{}),
   ...(choice==='installed'?{source:doc.hardware.choices?.yoke||''}:{})}
}
export function incompatible(doc:Doc){
 const saved=doc.drawing.suspensionYoke,a=doc.design.linkage
 if(!saved||!a)return
 if(a.layout!==saved.layout)return 'The suspension layout changed. Review the attachment and reattach the yoke.'
 if(!doc.design.g.bbPresent)return 'Restore the BB reference or remove the saved suspension yoke.'
 if(saved.choice==='installed'&&(!doc.design.g.yoke||saved.source!==(doc.hardware.choices?.yoke||'')))return 'The original yoke changed. Choose a surface and reattach it.'
 if(a.layout==='direct'&&saved.pair==='coupler')return 'This single pivot has no B–C member. Choose the lower arm.'
}
export const axisNames=(m:Mounting,direct:boolean)=>m.pair==='coupler'?['B','C']:['A',direct?'R':'B']
export function hostName(m:Mounting,direct=false){
 if(m.on==='frame')return 'Frame at BB'
 const pair=axisNames(m,direct)
 return (m.pair==='coupler'?'Coupler':'Lower link')+' '+pair.join('–')+' at '+pair[m.atEnd?1:0]
}
function point(q:Points,id:string){
 const p=q[id]
 if(!p||!p.every(Number.isFinite))throw Error('The yoke host is missing point '+id+'.')
 return pt(...p)
}
// Both translation and rotation are in the top-out frame. The offset is
// transported by the current rigid host, including when its anchor moves.
export function onFrame(m:Mounting,home:Points,row:Points):Transform{
 const offset=pt(m.x,m.y)
 if(m.on==='frame')return {origin:offset,turn:m.turn}
 const [a,b]=axisNames(m,!home.B)
 const h0=point(home,a),h1=point(home,b),p=point(row,a),q=point(row,b)
 const d=dist(h0,h1)
 if(d<.0001||Math.abs(dist(p,q)-d)>.001)throw Error('The selected yoke host has no stable axis. Check the pivots.')
 const spin=delta(angle(sub(q,p))-angle(sub(h1,h0)))
 return {origin:add(m.atEnd?q:p,rot(offset,spin)),turn:spin+m.turn}
}
export function canShowModels({doc,s}:Scene){
 if(!s.motion)return !!doc.drawing.models?.length
 return !!(s.suspensionYoke?.base&&doc.drawing.suspensionYoke?.choice==='installed'&&
      doc.drawing.models?.some(m=>m.mount==='yoke'&&m.visible))
}
export function mounted(scene:Scene,frame?:Frame){
 const {s,doc}=scene,saved=doc.drawing.suspensionYoke,home=s.motion?.unloaded
 const current=frame||s.pose||home,source=s.suspensionYoke
 if(!home||!saved||!current||!source?.base||saved.choice!==source.choice||source.error||incompatible(doc))return
 try{
   const pose=onFrame(saved,home.points,current.points)
   const base=source.base.doc
   // Model visibility and finish are drawing edits. Always read the latest
   // versions, even when the hardtail geometry can be reused.
   const models=saved.choice==='installed'?doc.drawing.models:undefined
   const neutral:Scene={s:source.base.s,doc:{...base,style:doc.style,drawing:{...base.drawing,models}}}
   return {pose,neutral,saved}
 }catch{return}
}
export function posedChunk(part:Chunk,pose:Transform):Chunk{
 const offset=place(part.shift,pose)
 if(!pose.turn&&!offset.x&&!offset.y&&!offset.z)return part
 const data=part.data.slice(),c=cos(pose.turn),s=sin(pose.turn)
 // Bake translations into positions only. Viewer shift is an explosion vector.
 for(let i=0;i<data.length;i+=3){
    const x=data[i],y=data[i+1]
    data[i]=c*x-s*y;data[i+1]=s*x+c*y
    if(i%6===0){data[i]+=offset.x;data[i+1]+=offset.y;data[i+2]+=offset.z}
 }
 return {...part,data,shift:O}
}
