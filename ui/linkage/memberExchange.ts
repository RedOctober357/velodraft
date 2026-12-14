import {compact,off,pt} from '../math'
import {Drawing} from '../output/dxf'
import type {Cell,DataTable} from '../output/csv'
import type {PrintCtx} from '../print/draft'
import type {Report} from './model'
import {armAxes,Arm,armTitle,armState,pathKey,pairName,sideSign,riseText} from './members'
import {memberSetting,profileCheck,spin,stripePlace} from './memberShop'
import {arrange,guideTicks} from './memberProfile'
import {ends} from './memberMill'

export const requireArms=(r?:Report)=>{
 const arms=r?.armTubes
 if(!arms?.length)throw Error('Set up a pair under Suspension → Arms and wait for the sweep.')
 return arms
}
export function memberTable(ctx:PrintCtx,r?:Report):DataTable{
 const arms=requireArms(r),{doc,shop}=ctx
 const common=['Bike','Revision','Arm','Part','Hand','Input','Status','Hold or review','Record','Index','Start at','Finish at','Material','OD mm','Wall mm','Density g/cm3','Stock ID','Rough cut mm',
   'Pivot line mm','3D chord mm','Developed mm','Tip span mm','Root span mm','Center trim mm','Gross g','Lead mm','Tail mm','Blank mm','After last arc mm','Die position CW deg']
 const bends=['Feed mm','Start from raw mm','End from raw mm','Stock turn','Stock CW deg','Single stripe CW deg','Finished turn deg','CLR mm',
   'Arc mm','Die ID','Die name','Local pointer mm','Local stop deg','Die review','Intersection X mm','Rise mm','From center mm']
 const faces=['End at saw','To right','Included deg','Off square deg','Direction','Single','Double','Single CW deg','Double CW deg','Straight mm',
   'Saw OD mm','Target width mm','Target from center mm','Tip from axis mm','Root from axis mm','Axis trim mm','Inboard room mm','Outboard room mm','Straight past cut mm','Pivot X','Pivot Y','Pivot Z']
 const rows:Cell[][]=[]
 for(const m of arms){
   const local=armAxes(m)
   const record=(name:string,index?:number)=>[
      doc.name,doc.revision,m.code,armTitle(r!,m.code),m.side,m.shared?'Shared':'Separate',armState(m),
      [...m.holds,...m.missing.map(k=>'Measure '+k),...m.issues,...profileCheck(shop,m)].join(' / '),name,index,m.code[0],m.code[1],m.material,m.od,m.wall,m.density,m.spec??'',m.roughCut,
      m.projected,m.chord,m.developed,m.tipSpan,m.rootSpan,m.centerTrim,m.grams,m.lead,m.tail,m.blank,m.remaining,m.dieClock]
   const space=(list:string[])=>list.map(()=>null)
   rows.push([...record('Tube'),...space(bends),...space(faces)])
   for(const b of m.bends){
      const d=memberSetting(shop,m,b),k=b.geometry,v=local(k.corner)
      rows.push([...record('Bend',b.ordinal),b.feed,b.mark,b.endMark,spin(b.stockTurn),b.stockTurn,b.stripeClock,k.turn,k.radius,k.arc,
        b.die,d.tool?.name,d.pointer,d.advance,d.warning,v.x,v.y,v.z,...space(faces)])
   }
   for(const i of ends){
     const c=m.cuts[i],d=c.contact
     if(m.developed==null){
       rows.push([...record('End',i+1),...space(bends),c.joint,m.code[1-i],...space(faces.slice(2,-3)),c.pivot.x,c.pivot.y,c.pivot.z])
       continue
     }
     rows.push([...record('End',i+1),...space(bends),c.joint,m.code[1-i],c.included,c.tilt,riseText(c),stripePlace(c.singleClock),stripePlace(c.doubleClock),
       c.singleClock,c.doubleClock,c.straight,d?.diameter,d?.width,d?.center,d?.tip,d?.root,d?.axisTrim,d?.innerRoom,d?.outerRoom,d?.beforeBend,c.pivot.x,c.pivot.y,c.pivot.z])
   }
 }
 return {title:'Moving arms',columns:[...common,...bends,...faces],rows}
}

export function memberDxf(r:Report,centers=true){
 const arms=requireArms(r)
 if(arms.some(m=>m.developed==null))throw Error('Check the bend holds before exporting the arm drawing.')
 const out=new Drawing('Moving arm layouts','1:1 mm · paired projections for checking. No cutter paths.')
 let y=0
 for(const m of arms){
   const {plots,x0,x1}=arrange(m)
   const code=pathKey(m).replace('-','_')
   for(const [index,p] of plots.entries()){
      const key=code+(index?'_OUT':'_SIDE')
      const draw=(v:ReturnType<typeof pt>)=>off(v,0,y-p.y1)
      out.label('NAMES',pt(x0,y+12),pairName(m)+'   '+p.view+'   '+m.code[0]+' to '+m.code[1]+'   mm   '+armState(m),4,7)
      if(centers)out.poly(key+'_CENTER',p.chain.map(draw),false,3)
      for(const pts of p.edges)out.poly(key+'_EDGE',pts.map(draw),false,7)
      for(const i of ends){
        const d=p.targets[i],k=key+'_'+m.code[i]
        if(d){
          if(index)out.poly(k+'_FACE',d.corners.map(draw),true,8)
          else out.ring(k+'_FACE',draw(pt(d.axis,0)),d.rad,8)
        }
        if(centers)out.cross(k+'_PIVOT',draw(p.ends[i]),3,3)
        if(p.strips[i].length)out.poly(k+'_CONTACT',p.strips[i].map(draw),true,5)
      }
      if(centers)for(const [j,pair] of p.tangents.entries()){
        const focus=draw(p.controls[j])
        out.cross(key+'_POINTS',focus,2.4,2)
        for(const v of pair)out.poly(key+'_TANGENTS',guideTicks(draw(v),focus,m.od+5),false,2)
      }
      if(index)out.line(key+'_FRAME_CL',draw(pt(x0,0)),draw(pt(x1,0)),8)
      y-=(p.y1-(index?Math.min(0,p.y0):p.y0))+33
   }
   y-=11
 }
 return out
}
