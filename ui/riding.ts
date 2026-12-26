import type {Doc,G,Patch,Scene} from './types'
import type {Pose} from './linkage/model'
import {motionScene} from './linkage/model'
import {rpc,solveDesign} from './bridge'
import {compact,rot} from './math'

export type RideAction='duplicate'|'switch'|'remove'|'lock'|'unlock'|'rename'
export const named=(doc:Doc)=>doc.setups?.active||'Original'
export const stored=(doc:Doc)=>doc.setups?.saved||[]
export const atSag=(g:Partial<G>)=>g.forkType==='suspension'&&g.travel?100*(g.sag||0)/g.travel:0
export const rolling=(g:Partial<G>)=>{
 const wheel=(d?:number)=>({406:'20″',507:'24″',559:'26″',584:'27.5″',622:(g.rearTire||g.frontTire||0)>48?'29″':'700C',686:'32″'}[d||0]||((d||0)+' mm'))
 const front=wheel(g.frontBsd),rear=wheel(g.rearBsd)
 return (front===rear?front:front+' / '+rear)+' · '+(g.forkType==='suspension'?compact(g.travel||0)+' mm':'Rigid')
}
export async function rideScene(doc:Doc,action:RideAction,name?:string,patch?:Patch):Promise<Scene>{
 let next=await rpc<Doc>('ride_setup',{doc,action,name})
 if(patch)next=await rpc<Doc>('update',{doc:next,patch})
 return {doc:next,s:await solveDesign(next)}
}
export const readouts=[
 ['Head angle','HeadAngle','°'],['Reach','Reach','mm'],['Stack','Stack','mm'],
 ['BB height','BbHeight','mm'],['Trail','Trail','mm'],['Wheelbase','Wheelbase','mm']
] as const
export function changes(now:Scene,base:Scene,pose:Pose){
 return readouts.map(([name,k,unit])=>{
    const a=now.s.m[pose+k],b=base.s.m[pose+k]
    return {name,unit,a,b,d:a-b,digits:unit==='°'?2:1}
 })
}
// Project each pose independently. The drawing origin is the BB. Align
// the rear wheel contact points on the ground when the wheel sizes differ.
export function align(now:Scene,reference:Scene,pose:Pose){
 const info=(scene:Scene)=>{
    const current=motionScene(scene,pose),{m,p}=current.s,pitch=m[pose+'Pitch']||0
    return {current,pitch,x:rot(p.rear,pitch).x,bb:m[pose+'BbHeight']??m.bbHeight,front:p[pose+'Axle']||p.front}
 }
 const n=info(now),r=info(reference)
 return {...r,dx:n.x-r.x,dy:r.bb-n.bb}
}
