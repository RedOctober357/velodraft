import {V,G,Doc,Scene,NumberKey} from './types'
import {add,pt,sub,mul,unit,perp,dot,dist,angle,len,vec,rad,cos,sin,delta,clamp} from './math'
export type FitOptions={speed:number,mode:'body'|'joints'|'both',angles:boolean,track:boolean,plumb:boolean,load:boolean,alpha:number}
export const startingFit:FitOptions={speed:50,mode:'both',angles:true,track:false,plumb:false,load:false,alpha:.93}
export const jointAngle=(a:V,b:V,c:V)=>Math.abs(delta(angle(sub(a,b))-angle(sub(c,b))))
export function legAt(scene:Scene,crank:number){
 const g=scene.doc.design.g,{p}=scene.s
 const pedal=!g.bbPresent&&p.footContact?p.footContact:vec(crank,g.crank),ankle=add(p.ankleOffset,pedal),toAnkle=sub(ankle,p.hip),d=Math.max(len(toAnkle),1e-8)
 const l=(g.femur*g.femur-g.tibia*g.tibia+d*d)/(2*d),u=unit(toAnkle)
 const knee=add(p.hip,add(mul(u,clamp(l,-g.femur,g.femur)),mul(perp(u),Math.sqrt(Math.max(0,g.femur*g.femur-l*l)))))
 const reachable=d>=Math.abs(g.femur-g.tibia)&&d<=g.femur+g.tibia
 return {pedal,knee,ankle,reachable,kneeAngle:jointAngle(p.hip,knee,ankle),hipAngle:jointAngle(p.shoulder,p.hip,knee)}
}
export const bodyKeys=['height','inseam','foot','torso','femur','tibia','arm','forearm','shoulders','riderMass','ankleFromHeel','ankleAbove','hipSetback','hipRise','wristBack','wristRise','torsoAngle','ankleAngle','shoeLength','cleat','fitWidth'] as const
export const bodyFields=(g:G)=>Object.fromEntries(bodyKeys.map(k=>[k,g[k]])) as Partial<G>
export function scaledBody(g:G){
 const h=g.height/1780,i=g.inseam/833,f=g.foot/267
 return {torso:Math.round((g.height-g.inseam)*588/947),femur:Math.round(458*i),tibia:Math.round(442*i),arm:Math.round(635*h),forearm:Math.round(315*h),shoulders:Math.round(410*h),ankleAbove:Math.round(59*f),ankleFromHeel:Math.round(51*f),shoeLength:Math.round(270*f),cleat:Math.round(87*f)}
}
export const checks=(scene:Scene)=>{
 const {m}=scene.s,g=scene.doc.design.g
 const issues:string[]=[]
 if(!m.fitLegs&&!g.bbPresent)issues.push('Leg segments do not reach the level-ground pose. Check the saddle, hip and ankle heights.')
 if(!m.fitLegs&&g.bbPresent)issues.push(m.legReserve<0?'Legs fall short by up to '+(-m.legReserve).toFixed(1)+' mm. Check pedal, saddle and joint dimensions.':'Leg segment lengths cannot close the full pedal cycle.')
 if(!m.fitArms)issues.push(m.armReserve<0?'Wrist target is '+(-m.armReserve).toFixed(1)+' mm beyond arm reach.':'Check upper arm and forearm proportions.')
 if(m.standGap<0)issues.push('Top tube is above the entered inseam at this standover point.')
 if(!g.bbPresent&&m.saddleAboveGround>g.inseam)issues.push('The saddle reference is above the entered inseam. Check ground contact with the actual rider.')
 return issues
}
