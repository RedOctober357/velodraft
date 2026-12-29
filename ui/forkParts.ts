import {G} from './types'
import {clamp} from './math'
import type {Pose} from './linkage/model'

export function forkCompression(g:G,pose:Pose){
 if(g.forkType!=='suspension'||pose==='unloaded')return 0
 return pose==='bottomOut'?g.travel:clamp(g.sag,0,g.travel)
}

// X runs down the steer axis. Y points ahead. Upper and lower legs slide
// independently of the installed axle location, including at full bump.
export function forkLeg(g:G,axial:number){
 const key=g.forkModel||''
 const fox=key.startsWith('fox')
 const dual=key==='fox40',inverse=key==='foxpodium'||key==='wren'
 const reverse=key==='fox32sc'||key==='fox32tc',gravel=key==='fox32tc'
 const u=clamp(g.stanchion,15,65)/2
 const lug=dual?34:inverse?20:gravel?g.rake*.78:reverse?30:Math.sign(g.rake)*Math.min(Math.abs(g.rake)*.76,fox?34:29)
 const line=g.rake-lug
 const r=inverse?u+5.5:u+(gravel?3.8:4.9)
 const crown=dual?25:gravel?35:fox?Math.round(34+1.47*u):47
 const extension=g.forkMode==='axial'?g.forkLength:Math.sqrt(Math.max(0,g.forkLength**2-g.rake**2))
 const compressed=extension-g.travel
 const wiper=inverse?clamp(compressed-58,52,axial-47):clamp(axial-compressed+crown+10,crown+1,axial-64)
 const gold=g.forkTrim==='Factory'||g.forkTrim==='Gold'
 const silver=g.forkTrim==='Silver'
 const letter=({fox32sc:'32',fox32tc:'32',fox34:'34',fox34sl:'34',fox36sl:'36',fox36:'36',fox38:'38',fox38prev:'38',fox40:'40',foxpodium:'P',sidSl:'SID',sid:'SID',pike:'PIKE',lyrik:'LYRIK',zeb:'ZEB',wren:'WR'} as Record<string,string>)[key]||String(g.travel)
 const tag=({fox32sc:'SC',fox32tc:'TC',fox34sl:'SL',fox36sl:'SL',foxpodium:'INVERTED',fox40:'DH',sidSl:'SL'} as Record<string,string>)[key]||''
 return {key,fox,dual,inverse,reverse,gravel,u,lug,line,r,crown,extension,compressed,wiper,gold,silver,letter,tag}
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
