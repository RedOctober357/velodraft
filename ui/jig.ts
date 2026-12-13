import {V,Jig,Scene,Shop,activeIds,profile} from './types'
import {pt,rot,dist,mid,mul,add,sub,cos,sin,clamp,compact,fmt,signed,angle} from './math'

export type Adjustment='htx'|'hty'|'dax'|'day'|'seat'|'diff'
export type Reading={key:Adjustment,code:string,title:string,ref:number,adjust:number,read:number,dir:string,rawDir:string,unit:string,positive:string,negative:string,warning:string}
export function fixture(scene:Scene,shop:Shop){
 const {s,doc}=scene,{m,p}=s,g=doc.design.g,j=shop.jig
 const proj=(v:V)=>rot(v,g.headAngle-90)
 const height=j.face==='middle'?m.headLength/2:j.face==='top'?m.headLength:0
 const head=pt(m.htx,m.hty+height),axle=pt(m.dax,m.day),origin=pt(0,0)
 const direction=(x:number,pos:string,neg:string)=>Math.abs(x)<.005?'Zero':x>0?pos:neg
 const warning=(key:Adjustment,value:number)=>{
    const limit=j.range?.[key]
    return limit?.lo!=null&&value<limit.lo-.000001?'Below scale':limit?.hi!=null&&value>limit.hi+.000001?'Above scale':''
 }
 const entry=(key:Adjustment,code:string,title:string,ref:number,positive:string,negative:string,unit='mm'):Reading=>({
   key,code,title,ref,warning:warning(key,ref+j[key]),adjust:j[key],read:ref+j[key],positive,negative,
   dir:direction(ref+j[key],positive,negative),rawDir:direction(ref,positive,negative),unit
 })
 const rows=[
  entry('htx','H1','Head position',head.x,'Forward','Back'),
  entry('hty','H2','Head height',head.y,'Up','Down'),
  entry('dax','R1','Rear position',-axle.x,'Back','Forward'),
  entry('day','R2','Rear height',axle.y,'Up','Down'),
  entry('diff','S1','Seat angle',m.staDiff,'To head','To rear','°'),
  entry('seat','S2','Post axis offset',m.jigSeatOffset,'Forward','Back')
 ]
 const read=(k:Adjustment)=>rows.find(t=>t.key===k)!
 const jigWord=({top:'Top face',middle:'Midpoint',bottom:'Bottom face'})[j.face||'bottom']
 const shell=j.raw>0?j.raw:g.bbWidth,allowance=(shell-g.bbWidth)/2
 const lower=proj(p.htBottom),upper=proj(p.htTop)
 const diagonal=dist(head,axle)
 const raw=isUDH(g.hanger)
 const opening=j.bare?j.measured||m.bareFrameMin:g.hubWidth
 const span=opening-j.left-j.right
 const nds=g.hubWidth/2-j.left,ds=opening-g.hubWidth/2-j.right
 const adapter=j.adapter||0,shim=j.shim||.25
 const spacer=adapter?(adapter-shell)/2:0
 const count=Math.max(0,Math.floor((spacer+.000001)/shim))
 const balance=spacer-shim*count
 const center=(ds-nds)/2
 const warnings=rows.filter(r=>r.warning).map(r=>r.code+' '+r.warning.toLowerCase())
 if(allowance<-.0001)warnings.push('Shell is below finished width')
 if(spacer<-.0001)warnings.push('Adapter is narrower than the blank')
 if(balance>.0001)warnings.push('Exact spacer stack needs another thickness')
 if(Math.min(ds,nds)<=0)warnings.push('Inserts reach or pass the centerline')
 if(j.bare&&raw&&(opening<m.bareFrameMin-.001||opening>m.bareFrameMax+.001))warnings.push('Bare opening outside the UDH drawing range')
 const orientation=j.mirror?'Drive side in':'Drive side out'
 const postAtZero=Math.abs(cos(m.staDiff))>.0001?m.jigSeatOffset/cos(m.staDiff):null
 return {j,orientation,adapter,shim,spacer,count,balance,center,warnings,postAtZero,proj,rows,head,axle,origin,jigWord,shell,allowance,read,diagonal,lower,upper,raw,opening,span,nds,ds}
}
export const isUDH=(hanger:string)=>['udh','full'].includes(hanger)
export const jigNumber=(v:number,d=2)=>fmt(Math.abs(v),d)
export const withDir=(n:Reading,adjusted=true)=>{
 const amount=adjusted?n.read:n.ref,dir=adjusted?n.dir:n.rawDir
 return jigNumber(amount)+(n.unit==='°'?'°':'')+(dir==='Zero'?'':' '+dir.toLowerCase())
}
export function fixtureOffsets(scene:Scene,shop:Shop){
 const {j,rows}=fixture(scene,shop)
 return rows.filter(r=>Math.abs(r.adjust)>.001).length
}

