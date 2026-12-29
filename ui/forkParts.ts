import {G} from './types'
import {clamp} from './math'
import type {Pose} from './linkage/model'

export function forkCompression(g:G,pose:Pose){
 if(g.forkType!=='suspension'||pose==='unloaded')return 0
 return pose==='bottomOut'?g.travel:clamp(g.sag,0,g.travel)
}

// Keep arch orientation separate from casting shape, leg offset and fork rake.
const rearByModel=(g:G)=>['fox32sc','fox32tc','rstF1rst16','mezzerExpert'].includes(g.forkModel)
export const hasArch=(g:G)=>g.forkType==='suspension'&&!['wren','foxpodium'].includes(g.forkModel)
export const forkArchSide=(g:G)=>!hasArch(g)?'none':g.forkArch==='rear'||(g.forkArch!=='front'&&rearByModel(g))?'rear':'front'
export const archOptions=(g:G):readonly (readonly [string,string])[]=>[
 ['auto',rearByModel(g)?'Auto · Rear (reverse)':'Auto · Front'],
 ['front','Front · ahead of legs'],['rear','Rear · reverse arch']
]

// X runs down the steer axis. Y points ahead. Upper and lower legs slide
// independently of the installed axle location, including at full bump.
export function forkLeg(g:G,axial:number){
 const key=g.forkModel||''
 const fox=key.startsWith('fox')
 const dual=key==='fox40',inverse=key==='foxpodium'||key==='wren'
 const stepCast=key==='fox32sc'||key==='fox32tc',gravel=key==='fox32tc',reverse=forkArchSide(g)==='rear'
 const u=clamp(g.stanchion,15,65)/2
 const lug=dual?34:inverse?20:gravel?g.rake*.78:stepCast?30:Math.sign(g.rake)*Math.min(Math.abs(g.rake)*.76,fox?34:29)
 const line=g.rake-lug
 const r=inverse?u+5.5:u+(gravel?3.8:4.9)
 const crown=dual?25:gravel?35:fox?Math.round(34+1.47*u):47
 const extension=g.forkMode==='axial'?g.forkLength:Math.sqrt(Math.max(0,g.forkLength**2-g.rake**2))
 const compressed=extension-g.travel
 const wiper=inverse?clamp(compressed-58,52,axial-47):clamp(axial-compressed+crown+10,crown+1,axial-64)
 const gold=g.forkTrim==='Factory'||g.forkTrim==='Gold'
 const silver=g.forkTrim==='Silver'
 const letter=({fox32sc:'32',fox32tc:'32',fox34:'34',fox34sl:'34',fox36sl:'36',fox36:'36',fox38:'38',fox38prev:'38',fox40:'40',foxpodium:'P',sidSl:'SID',sid:'SID',pike:'PIKE',lyrik:'LYRIK',zeb:'ZEB',wren:'WR',rstF1rst16:'RST',mezzerExpert:'MEZZER'} as Record<string,string>)[key]||String(g.travel)
 const tag=({fox32sc:'SC',fox32tc:'TC',fox34sl:'SL',fox36sl:'SL',foxpodium:'INVERTED',fox40:'DH',sidSl:'SL'} as Record<string,string>)[key]||''
 return {key,fox,dual,inverse,reverse,stepCast,gravel,u,lug,line,r,crown,extension,compressed,wiper,gold,silver,letter,tag}
}
// Sketch of the arch casting in fork-local coordinates. Axial station and
// lateral spread follow the lowers. Reversing mirrors only the fore/aft
// departure from the leg centerline. No tire clearance is certified here.
export function forkBridge(g:G,axial:number){
 if(!hasArch(g))return []
 const {r,line,wiper,reverse}=forkLeg(g,axial)
 const half=(g.forkHub||g.frontHub)*.5+8
 const diameter=g.forkMaxDiameter||(g.forkBsd>0&&g.forkMaxWidth>0?g.forkBsd+2*g.forkMaxWidth:0)
 const gap=diameter?diameter/2+14:g.frontDia/2+20
 const center=axial-gap,base=wiper+19
 const span=(reverse?-1:1)*(r+clamp(half*.47,23,34))
 return Array.from({length:25},(_,i)=>{
   const theta=i*Math.PI/24,rise=Math.sin(theta),lateral=Math.cos(theta)
   return {x:base+(center-base)*rise*(1.65-.65*rise),y:line+span*rise,z:half*lateral,radius:9.6+3*Math.abs(lateral)}
 })
}
// Side silhouette of one half of the symmetric arch, including the round
// transition across the top of the tire. Both drawing styles and PDF use it.
export function forkBridgeSide(g:G,axial:number){
 const bridge=forkBridge(g,axial)
 if(!bridge.length)return []
 const half=bridge.slice(0,(bridge.length+1)/2)
 const angle=half.map((p,i)=>{
   const a=half[Math.max(0,i-1)],b=half[Math.min(half.length-1,i+1)]
   return Math.atan2(b.y-a.y,b.x-a.x)
 })
 const edge=(i:number,turn:number)=>{
   const p=half[i],a=angle[i]+turn*Math.PI/2
   return {x:p.x+p.radius*Math.cos(a),y:p.y+p.radius*Math.sin(a),z:0}
 }
 return [...half.map((_,i)=>edge(i,1)),...Array.from({length:7},(_,i)=>edge(half.length-1,.75-i*.25)),...half.map((_,i)=>edge(i,-1)).reverse()]
}
export function forkFinish(g:G){
 if(g.forkType!=='suspension')return ''
 const fox=g.forkModel?.startsWith('fox')
 return g.forkTrim==='Factory'&&fox?'Factory · Kashima':g.forkTrim==='Gold'?'Gold':g.forkTrim==='Silver'?'Silver':'Black'
}
export const trimOptions=(g:G):readonly (readonly [string,string])[]=>g.forkModel?.startsWith('fox')?
  [['Factory','Factory · Kashima gold'],['Black','Performance style · black'],['Silver','Custom · silver']]:
  [['Black','Black anodized'],['Gold','Gold'],['Silver','Polished silver']]
export const frontMatch=(g:G):Partial<G>=>{
 const change:Partial<G>={}
 if(g.forkHub&&g.forkAxle&&(g.frontHub!==g.forkHub||g.frontAxle!==g.forkAxle)){
   change.frontHub=g.forkHub;change.frontAxle=g.forkAxle
 }
 if(g.forkMinBrake&&g.brakes==='disc'&&(g.frontRotor<g.forkMinBrake||g.forkMaxBrake&&g.frontRotor>g.forkMaxBrake))change.frontRotor=g.forkMinBrake
 return change
}
export const frontAction=(change:Partial<G>)=>[change.frontHub?change.frontAxle+' × '+change.frontHub+' front hub':'',change.frontRotor?change.frontRotor+' mm rotor':''].filter(Boolean).join(' and ')
