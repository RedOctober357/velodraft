import {Mount,MountPlan,Scene} from './types'
export const mountDefault=(tube:Mount['tube']='dt'):Mount=>({
    tube,enabled:true,fromB:false,below:tube==='st',offset:tube==='dt'?285:tube==='st'?100:125,
    pitch:64,count:2,diameter:9,height:2,flush:false,cargo:tube!=='tt',
    length:210,width:74,base:45,lift:14,reverse:false,extract:0,
})
export const face=(q:Mount)=>q.tube==='st'?q.below?'Forward':'Rearward':q.below?'Underside':'Top'
export const mountTitle=(q:Mount,i:number)=>(i+1)+' · '+q.tube.toUpperCase()+' · '+face(q)+(!q.enabled?' · off':'')
export const mountEnds=(tube:Mount['tube'])=>[tube==='tt'?'Seat joint':'BB joint',tube==='st'?'Seat lip':'Head joint']
export type Trial={row:number,ranges:[number,number][],suggestion:null|{offset:number,gap:number|null,nearest:string,stop:number|null}}
export const mountRisk=(p:MountPlan,s:Scene['s'])=>!!(p.holds.length||p.gap!=null&&p.gap<=.01||p.stop!=null&&p.stop===s.m.postAvailable&&s.m.postMargin<-.01)

