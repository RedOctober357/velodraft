import {V,Jig,JigStyle,Scene,Shop,firstPrefs,Unit} from './types'
import {pt,rot,dist,mul,add,cos,sin,fmt,fmtU,compactU} from './math'
import styles from '../src/fixtures.json'

export const fixtureOptions=Object.entries(styles).map(([id,v])=>[id,v.name] as const)
export type Adjustment='htx'|'hty'|'dax'|'day'|'seat'|'diff'|'arm'|'armAngle'|'headAngle'|'seatAngle'
export type Reading={key:Adjustment,code:string,title:string,ref:number,adjust:number,read:number,dir:string,rawDir:string,unit:string,positive:string,negative:string,warning:string}
export const fixtureKind=(j:Jig):JigStyle=>j.system&&Object.hasOwn(styles,j.system)?j.system:'creator'
export function defaultJig(system:JigStyle):Jig{
 const spec=styles[system]
 return {...firstPrefs.shop.jig,system,...('limits' in spec?{range:spec.limits}:{})}
}
// Each physical fixture has its own zeros, cone offsets, adapters and limits.
export function switchFixture(shop:Shop,next:Jig):Partial<Shop>{
 const a=fixtureKind(shop.jig),b=fixtureKind(next)
 if(a===b)return {jig:next}
 const memory={...shop.jigMemory,[a]:shop.jig}
 delete memory[b]
 return {jig:next,jigMemory:memory}
}
export const roundTrip=(shop:Shop,key:JigStyle)=>switchFixture(shop,shop.jigMemory?.[key]||defaultJig(key))
export function fixture(scene:Scene,shop:Shop,display:Unit='mm',digits=2){
 const {s,doc}=scene,{m,p}=s,g=doc.design.g,j=shop.jig
 const system=fixtureKind(j),style=styles[system],vertical=style.mode==='head',arm=style.mode==='arm'
 const axes=vertical?'Head axis vertical':'Level X/Y'
 const proj=(v:V)=>vertical?rot(v,g.headAngle-90):pt(v.x,v.y)
 const lower=proj(p.htBottom),upper=proj(p.htTop)
 const height=j.face==='middle'?m.headLength/2:j.face==='top'?m.headLength:0
 const up=vertical?pt(0,1):pt(-cos(g.headAngle),sin(g.headAngle))
 const forward=pt(up.y,-up.x)
 const face=add(lower,mul(up,height))
 const head=add(add(face,mul(up,-(j.extension||0))),mul(forward,j.normal||0))
 const axle=proj(p.rear),origin=pt(0,0)
 const direction=(x:number,pos:string,neg:string)=>Math.abs(x)<.005?'Zero':x>0?pos:neg
 const warning=(key:Adjustment,value:number)=>{
    const limit=j.range?.[key]
    return limit?.lo!=null&&value<limit.lo-.000001?'Below scale':limit?.hi!=null&&value>limit.hi+.000001?'Above scale':''
 }
 const entry=(key:Adjustment,code:string,title:string,ref:number,positive:string,negative:string,unit='mm'):Reading=>{
   const adjust=j[key]||0,read=ref+adjust
   return {key,code,title,ref,warning:warning(key,read),adjust,read,positive,negative,unit,
     dir:direction(read,positive,negative),rawDir:direction(ref,positive,negative)}
 }
 const rows=[
  entry('htx','H1',vertical?'Head position':'Head X',head.x,'Forward','Back'),
  entry('hty','H2',vertical?'Head height':'Head Y',head.y,'Up','Down'),
  ...(!vertical?[entry('headAngle','H3','Head angle',m.headAngle,'From level','Reverse','°')]:[]),
  ...(arm?[
    entry('arm','R1','Arm length',Math.hypot(axle.x,axle.y),'Back','Forward'),
    entry('armAngle','R2','Arm angle',Math.atan2(axle.y,-axle.x)*180/Math.PI,'Up','Down','°')
  ]:[
    entry('dax','R1',vertical?'Rear position':system==='anvil'?'Rear X · ECL':'Rear X',-axle.x,'Back','Forward'),
    entry('day','R2',vertical?'Rear height':'Rear Y',axle.y,'Up','Down')
  ]),
  vertical?entry('diff','S1','Seat angle',m.staDiff,'To head','To rear','°'):entry('seatAngle','S1','Seat angle',m.seatAngle,'From level','Reverse','°'),
  entry('seat','S2','Post axis offset',m.jigSeatOffset,'Forward','Back')
 ]
 const read=(k:Adjustment)=>rows.find(t=>t.key===k)!
 const jigWord=({top:'Top face',middle:'Midpoint',bottom:'Bottom face'})[j.face||'bottom']
 const footrest=!g.bbPresent&&g.footrestWidth>0
 const zero=g.bbPresent?'BB zero':footrest?'Footrest top center':'Frame datum'
 const shell=g.bbPresent?(j.raw>0?j.raw:g.bbWidth):0,allowance=g.bbPresent?(shell-g.bbWidth)/2:0
 const diagonal=dist(head,axle)
 const raw=isUDH(g.hanger)
 const opening=j.bare?j.measured||m.bareFrameMin:g.hubWidth
 const span=opening-j.left-j.right
 const nds=g.hubWidth/2-j.left,ds=opening-g.hubWidth/2-j.right
 const adapter=g.bbPresent?j.adapter||0:0,shim=j.shim||.25
 const spacer=adapter?(adapter-shell)/2:0
 const count=Math.max(0,Math.floor((spacer+.000001)/shim))
 const balance=spacer-shim*count
 const center=(ds-nds)/2
 const warnings=rows.filter(r=>r.warning).map(r=>r.code+' '+r.warning.toLowerCase())
 if('maxHead' in style&&m.headLength>style.maxHead+1e-6)warnings.push('Head tube exceeds '+compactU(style.maxHead,display,digits)+' '+display+' cone spacing')
 if(!g.bbPresent)warnings.push('No BB shell. Verify a separate locator at the '+zero.toLowerCase()+'.')
 if(allowance<-.0001)warnings.push('Shell is below finished width')
 if(spacer<-.0001)warnings.push('Adapter is narrower than the blank')
 if(balance>.0001)warnings.push('Exact spacer stack needs another thickness')
 if(Math.min(ds,nds)<=0)warnings.push('Inserts reach or pass the centerline')
 if(j.bare&&raw&&(opening<m.bareFrameMin-.001||opening>m.bareFrameMax+.001))warnings.push('Bare opening outside the UDH drawing range')
 const orientation=j.mirror?'Drive side in':'Drive side out'
 const cosine=vertical?cos(m.staDiff):sin(m.seatAngle)
 const postAtZero=Math.abs(cosine)>.0001?m.jigSeatOffset/cosine:null
 return {j,system,style,vertical,arm,axes,face,orientation,zero,footrest,adapter,shim,spacer,count,balance,center,warnings,postAtZero,proj,rows,head,axle,origin,jigWord,shell,allowance,read,diagonal,lower,upper,raw,opening,span,nds,ds}
}
export const isUDH=(hanger:string)=>['udh','full'].includes(hanger)
export const jigNumber=(v:number,d=2)=>fmt(Math.abs(v),d)
export const withDir=(n:Reading,adjusted=true,display?:Unit,digits=2)=>{
 const amount=adjusted?n.read:n.ref,dir=adjusted?n.dir:n.rawDir
 const text=n.unit==='°'?jigNumber(amount)+'°':display?fmtU(Math.abs(amount),display,digits)+' '+display:jigNumber(amount)
 return text+(dir==='Zero'?'':' '+dir.toLowerCase())
}
export function fixtureOffsets(scene:Scene,shop:Shop){
 const {j,rows}=fixture(scene,shop)
 return rows.filter(r=>Math.abs(r.adjust)>.001).length
}

