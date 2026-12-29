import {Mount,MountPlan,Scene} from './types'
export const bladeMount=(tube:string)=>tube==='fb'||tube==='fbL'
export const mountDefault=(tube:Mount['tube']='dt'):Mount=>({
    tube,enabled:true,fromB:false,below:tube==='st',offset:tube==='dt'?285:tube==='st'?100:125,
    pitch:64,count:2,diameter:9,height:2,flush:false,cargo:tube!=='tt'&&!bladeMount(tube),
    length:210,width:74,base:45,lift:14,reverse:false,extract:0,
})
export const bottleRows=(rows:Mount[],tubes:Mount['tube'][])=>{
 const order:[Mount['tube'],boolean][]=[['dt',false],['st',true],['tt',true],['dt',true],['tt',false],['brace',false],['brace',true],['st',false]]
 for(const tube of tubes)if(tube.startsWith('x'))order.push([tube,false],[tube,true])
 const available=order.filter(([tube])=>tubes.includes(tube))
 const [tube,below]=available.find(([tube,below])=>!rows.some(r=>r.tube===tube&&r.below===below))??available[0]??['st',true]
 return [...rows,{...mountDefault(tube),below,cargo:true,mockup:true,length:215,base:15}]
}
export const loadTypes=[['bottle','Water bottle'],['keg','Tool keg'],['bag','Stuff sack'],['brad','Wolf Tooth B-RAD · Strap & mount'],['pump','Frame pump'],['pockethv','Lezyne Pocket Drive HV']] as const
export const loadName=(q:Mount)=>q.cargo?(loadTypes.find(([v])=>v===q.load)?.[1]||'Water bottle'):'Bosses'
export const presetLoad=(value:string):Partial<Mount>=>{
 const load=value as Mount['load']
 const dims=load==='bag'?[100,245,45,8]:load==='keg'?[74,145,15,14]:load==='brad'?[66,160,48,7]:load==='pump'?[28,315,120,8]:load==='pockethv'?[30,145,40.5,8]:[74,215,15,14]
 return {load,width:dims[0],length:dims[1],base:dims[2],lift:dims[3],extract:0,grams:0,contentsGrams:0}
}
export const railRange=(rail?:number)=>rail===2?54:rail===3?118:rail===4?201:0
export const apparatus=(q:Mount)=>{
 const isPump=q.load==='pump'||q.load==='pockethv',brad=q.load==='brad'
 const slide=(q.slide??0)*(q.reverse?-1:1),run=(q.count-1)*q.pitch
 const railStart=q.base-Math.max(0,slide)-10,railEnd=q.base+run-Math.min(0,slide)+10
 return {isPump,brad,railStart,railEnd,center:q.base+run/2,span:brad?80:run+10}
}
// Shared axial fractions and radii keep the side view and GLB consistent.
export function loadProfile(q:Mount){
 const {isPump,brad,center}=apparatus(q)
 if(isPump)return {
   body:[[0,.77],[.012,.94],[.04,1],[.25,1],[.266,.94],[.27,.85],[.72,.85],[.725,.96],[.74,1],[.87,1],[.88,.91],[.91,.91]],
   cap:[[.91,.91],[.92,.98],[.97,.98],[.991,.87],[1,.71]],
   straps:[q.base-4,q.base+(q.count-1)*q.pitch-4].map(at=>[at,8]),bodyColor:'#667781'
 }
 const sack=q.load==='bag'||brad,keg=q.load==='keg'
 const body=sack?[[0,.62],[.025,.86],[.09,.98],[.27,1],[.66,1],[.83,.92],[.9,.6],[.935,.73]]
 :keg?[[0,.86],[.027,.96],[.08,1],[.78,1],[.82,.96],[.86,.91]]
 :[[0,.8],[.012,.918],[.035,.992],[.06,1],[.57,1],[.602,.93],[.628,.88],[.66,.88],[.69,.967],[.706,.99],[.758,.99],[.819,.78],[.847,.726]]
 const cap=sack?[[.935,.73],[.956,.81],[.974,.78],[1,.67]]
 :keg?[[.86,.96],[.885,1],[.962,1],[.99,.97],[1,.86]]
 :[[.847,.76],[.854,.827],[.88,.827],[.895,.793],[.918,.72],[.931,.55],[.94,.28],[.976,.196],[.99,.237],[1,.209]]
 return {body,cap,straps:brad?[[center-25,50]]:sack?[[.23*q.length,.049*q.length],[.61*q.length,.049*q.length]]:[],bodyColor:brad?'#9C8669':sack?'#78876E':keg?'#526477':'#C2D8E6'}
}
// Face is defined by the local A → B axis, independent of the end used
// for measuring the first center. Name the actual side in the drawing.
export const mountFaces=(q:Mount,p?:MountPlan):[string,string]=>{
 if(bladeMount(q.tube)){
    const angle=q.azimuth??0
    return [angle?Number(Math.abs(angle).toFixed(2))+'° '+(angle>0?'forward':'rearward'):'Outboard','Outboard']
 }
 if(q.tube==='st')return ['Rearward','Forward']
 if(!q.tube.startsWith('x'))return ['Top','Underside']
 const axis=p?.spec.tube===q.tube?(p.proposed??p.marks)[0]?.axis:null
 if(!axis)return ['Left of A→B','Right of A→B']
 return Math.abs(axis.x)>=Math.abs(axis.y)?axis.x>0?['Top','Underside']:['Underside','Top']:axis.y>0?['Rearward','Forward']:['Forward','Rearward']
}
export const face=(q:Mount,p?:MountPlan)=>mountFaces(q,p)[+q.below]
export const mountTitle=(q:Mount,i:number,p?:MountPlan)=>(i+1)+' · '+(bladeMount(q.tube)?(q.tube==='fb'?'Right blade':'Left blade'):q.tube.toUpperCase())+' · '+face(q,p)+(!q.enabled?' · off':'')
export const bossPattern=(m:Mount)=>[m.tube,m.below,m.azimuth??0,m.fromB,m.offset,m.count,m.pitch,m.diameter,m.height,m.flush]
export const mountEnds=(tube:Mount['tube'])=>bladeMount(tube)?['Blade tip','Crown']:tube.startsWith('x')?['End A','End B']:tube==='brace'?['Seat joint','Down joint']:[tube==='tt'?'Seat joint':'BB joint',tube==='st'?'Seat lip':'Head joint']
export type Trial={row:number,ranges:[number,number][],suggestion:null|{offset:number,gap:number|null,nearest:string,stop:number|null}}
export const mountRisk=(p:MountPlan,s:Scene['s'],target=.01)=>!!(p.holds.length||p.gap!=null&&p.gap<Math.max(.01,target)||p.stop!=null&&p.stop===s.m.postAvailable&&s.m.postMargin<-.01)

