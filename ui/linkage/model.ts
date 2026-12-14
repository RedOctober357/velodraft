import type {ShockFit,Reservoir,Envelope} from './fit'
import type {Bank,Joint,Plate,PlateSetup,HardwareChange} from './plates'
import type {Doc,V,Patch,Scene} from '../types'
import {pt,fmt} from '../math'

export const layouts={
 horst:'Horst four-bar',direct:'Single pivot',driven:'Linkage-driven pivot',
 twin:'Short dual link',high:'High pivot',floating:'Floating shock',six:'Six-bar'
}
export type Layout=keyof typeof layouts
export const layoutList=Object.entries(layouts) as [Layout,string][]
export const starters:[string,string][]=[['hardtail','Hardtail / rigid'],...layoutList]
export type Pair=[number,number]
export type Points=Record<string,Pair>
export type Maybe=number|null|undefined
export type Kit={
 members?:Record<string,import('./members').PairSpec>,
 banks?:Record<string,Bank>,plates?:PlateSetup,
 shockFit?:ShockFit,shock:string,bodyAtF:boolean,bodyDia:number,bodyLen:number,shaftDia:number,piggy:boolean,canDia:number,canLen:number,canOffset:number,canSide:number,
 trunnion:boolean,tab:number,boltE:number,boltF:number,gapE:number,gapF:number,widthE:number,widthF:number,spacerE:number,spacerF:number,
 bearingId:number,bearingOd:number,bearingWidth:number,bearingCount:number,offsets:Points,flareAt:number,spread:Pair,upperSpread:Pair,od:number,wall:number,rocker:number,density:number,
 bridge:boolean,bridgeAt:number,bridgeOd:number,hose:boolean,hoseAnchor:Pair,hoseEnd:Pair,hoseFree:number,hoseSide:number,minimum:number
}
export type Assembly={
 layout:Layout,points:Points,stroke:number,sag:number,cog:number,cgHeight:number,cgX:number,center:'constant'|'frame',reference:'fixed'|'level',
 fork:'extended'|'static'|'paired',hub:'fixed'|'rolling'|'coasting',brake:'carrier'|'arm'|'none',chain:'direct'|'fixed'|'arm'|'rocker'|'none',
 idlerTeeth:number,under:boolean,rate:number,preload:number,spring:'coil'|'table',curve:Pair[],locks:string[],lengths:Record<string,number>,hardware:Kit
}
export type Edit=Partial<Omit<Assembly,'hardware'>>&{hardware?:HardwareChange}
export type Bar={part:string,code:string,side:string,class:string,start:V,end:V,length:number,radius:number}
export type Frame={targets?:import('./members').Target[],reservoir?:Reservoir|null,joints?:Joint[],points:Points,pivots:string[],bars:Bar[],shock:Bar[],idler:number|null,chain:boolean,front?:Pair}
export type Pose='unloaded'|'sagged'|'bottomOut'
export type Ground={bb:number,pedal:number,fork:number,head:number,seat:number,pitch:number,reach:number,stack:number,trail:number,wheelbase:number,front:Pair}
export type Row={
 normcalc?:{squat:Maybe,rise:Maybe},
 s:number,travel:number,path:number,dx:number,lengthChange:number,lr:number,pathLr:number,slope:number,eye:number,rate:Maybe,ic:Pair|null,points:Points,ground:Ground,frame?:Frame,
 force:{ahead:Pair,back:Pair,target:Pair,brakeCenter:Pair|null,groundLr:number,span:number,offset:number,height:number,issue:string|null,rise:Maybe,shockForce:number,wheelForce:Maybe,
 drive:{squat:Maybe,growth:number,wrap:number,tangent:number,wind:Maybe,kick:Maybe,drivePoint:Pair|null,spans:[Pair,Pair][],ringRadius:number,cogRadius:number}|null}
}
export type Gap={check:string,compression:number,detail:string,start:V,end:V,side:string,status:string,travel:number,value:number,minimum:number,fork:number}
export type LinkCard={key:string,name:string,pins:string[],centers:Points}
export type PivotBoard={fixed:string[],cards:LinkCard[]}
export type Report={
 armTubes?:import('./members').Arm[],
 board:PivotBoard,
 layout:Layout,name:string,nodes:{id:string,body:string}[],members:{id:string,length:number}[],warnings:string[],
 eye:number,stroke:number,mean:number,start:number,end:number,path:number,travel:number,progression:number,rearward:number,rearwardAt:number,
 setup:{front:Pair,rear:Pair,frontRadius:number,rearRadius:number,hub:number,forkSag:number,forkTravel:number,ring:number,pitch:number,points:Points},
 bike:Ground[],rows:Row[],sag:Row,travelSag:Row,readings:Row[],gears:{cog:number,values:[Maybe,Maybe][]}[],gaps:Gap[],gapFrames?:Frame[],
 hardware:{shockFit?:Envelope|null,eyes:{eye:'E'|'F',gap:number,width:number,spacer:number,bolt:number,trunnion:boolean,grip:number|null,residual:number}[],
 hardwareMass:{bearings:number,pivots:number,eyes:number,total:number,legacy:boolean,scaledCount:number},
 pivots:Joint[],rockers:Plate[],holds:string[],bars:Bar[],bottom:number,room:number,bearings:number,tubeMass:number,plateMass:number}
}
export type Study={a:Assembly,r:Report,scene:Scene}
export type Axis='shock'|'shockPercent'|'travel'|'travelPercent'
export const probes:Record<Axis,string>={shock:'Shock · mm',shockPercent:'Shock · %',travel:'Vertical travel · mm',travelPercent:'Vertical travel · %'}
export type Reading={axis:Axis,at:number,fork?:number}
export const xyz=(a:Pair,z=0)=>pt(a[0],a[1],z)
export const val=(x:Maybe,d=1,u='')=>x==null||!Number.isFinite(x)?'—':fmt(x,d)+u
export const pct=(r:Report,q:Row)=>100*q.s/r.stroke
export const held=(r:Report)=>r.gaps.filter(g=>g.value<g.minimum)
export const notices=(r:Report)=>[...r.warnings,...r.hardware.holds,...held(r).map(g=>`${g.check} · ${g.side} · ${val(g.value,2)} mm (need ${val(g.minimum,1)} mm)`)]
export const nodeName=(a:Assembly,id:string)=>({
 A:'Main pivot',B:a.layout==='horst'?'Horst pivot':'Lower joint',C:'Upper joint',D:'Rocker pivot',E:a.layout==='floating'?'Moving eye':'Frame eye',F:'Driven eye',
 R:'Rear axle',I:'Idler',G:'Second pivot',H:'Second joint',J:'Coupler',M:'Brake link',N:'Brake anchor'
} as Record<string,string>)[id]||id
export const motionScene=(scene:Scene,pose:Pose):Scene=>{
 const {s}=scene,f=s.motion?.[pose]
 if(!f)return scene
 const p:Record<string,V>={...s.p,rear:xyz(f.points.R)}
 for(const [id,q] of Object.entries(f.points))p['link'+id]=xyz(q)
 return {...scene,s:{...s,p,pose:f}}
}
export type Change=(patch:Patch)=>Promise<void>
