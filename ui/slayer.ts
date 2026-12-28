import {Pattern,V,Shop,Unit} from './types'
import {fmt,fmtU} from './math'
import {cutterSize} from './shop'

export type SlayerOptions={rod:boolean,pinned:boolean,left:boolean,flip:boolean,driveDown:boolean,confirmed:boolean,rodOd:number,post:number,inset:number,forward:number,plate:number,station:number}
export const defaults:SlayerOptions={rod:false,pinned:true,left:false,flip:false,driveDown:false,confirmed:false,rodOd:8,post:33,inset:5,forward:40,plate:66,station:90}
// Saved shops can predate individual fixture options. Match the solver's
// per-field defaults when drawing or editing a partially specified setup.
export const fixtureSettings=(shop:Shop):SlayerOptions=>({...defaults,...shop.slayer})
export type Pivot={levelHeight:number,tiltedHeight:number,towardB:number,screenX:number}
export type Tip={fromB:number,rise:number,od:number,draft:boolean,issue:string|null}
export type SlayerSide={
 id:string,a:V,joint:V,direction:V,scale:number,axle:number,axleRise:number,axleHeight:number,
 aToJoint:number,bToJoint:number,cutterRise:number,above:number,below:number,raise:number,angle:number,
 inside:number|null,atHeight:number|null,saw:number|null,tip:Tip|null,approx:boolean
}
export type Spacer={gap:number,drive:number,other:number,shift:number,stock:number|null,extraDrive:number|null,extraOther:number|null}
export type SlayerPlan={pair:'cs'|'ss',receiver:string,sides:SlayerSide[],pivot:Pivot|null,spacer:Spacer|null,holds:string[],notes:string[],tipHolds:string[],preview:boolean}
export type ShopCuts={pats:Pattern[],slayer:SlayerPlan[]}
export const slayerName=(p:SlayerPlan)=>p.pair==='ss'?'Seatstays':'Chainstays'
export const size=(n:number|undefined|null,u:Unit='mm',digits=2)=>n==null?'—':fmtU(n,u,digits)+' '+u
export const sense=(n:number,plus:string,minus:string,zero='Centered',u:Unit='mm',digits=2)=>Math.abs(n)<.005?zero:size(Math.abs(n),u,digits)+' '+(n>0?plus:minus)
export const xword=(n:number,u:Unit='mm',digits=2)=>sense(n,'right','left','No X shift',u,digits)
export const frameRise=(n:number,u:Unit='mm',digits=2)=>sense(n,'frame up','frame down','On stay plane',u,digits)
export const rear=(n:number)=>Math.abs(n)<.005?'A level':n>0?'A up':'A down'
export function slayerReadout(shop:Shop,p:SlayerPlan,tips=false,u:Unit='mm',digits=2){
 const o=fixtureSettings(shop),ss=p.pair==='ss',tilted=ss&&!tips
 const a=p.sides[0],first=tips?'A · Dropout flanges':p.receiver==='tt'?'B · Top tube':ss?'B · Seat tube':'B · BB shell'
 const holds=tips?[...p.holds,...p.tipHolds]:p.holds
 const held=!!holds.length||p.sides.length<2
 const drive=tilted?(o.flip!==o.left?'Drive toward you':'Drive away from you'):(o.driveDown?'Drive down':'Drive up')
 const rise=(n:number)=>sense(n,(!o.driveDown)!==o.left?'away from you':'toward you',(!o.driveDown)!==o.left?'toward you':'away from you','Centered',u,digits)
 const status=held?'HOLD':p.preview?'Preview · confirm fixture':'Check on scrap'
 const ref=o.rod?'Tip rod center':'Dummy axle center'
 const scale=held?'HOLD':size(a.scale,u,digits)
 const diameter=tips?a?.tip?.od:a?.saw
 const saw=held||!diameter?'HOLD':cutterSize(diameter)
 const off=shop.angle==='off'
 const angle=held?'HOLD':!tilted?'On edge':fmt(off?Math.abs(a.raise):a.angle,2)+'° '+(off?'off square':'included')
 const align=tilted&&a?rear(a.raise):o.driveDown?'Drive down':'Drive up'
 const fromZero=tilted&&p.pivot?xword(p.pivot.screenX,u,digits):tilted?'Locate after tilt':tips&&a?.tip?xword((o.left?1:-1)*a.tip.fromB,u,digits):'Pointer center'
 const table=tilted&&p.pivot?xword(-p.pivot.screenX,u,digits):null
 const offset=tilted?'':a?rise(tips?a.tip?.rise??0:a.cutterRise):''
 return {o,ss,tilted,held,holds,a,drive,first,status,ref,scale,saw,angle,align,fromZero,table,offset}
}
