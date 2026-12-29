import React,{useMemo,useRef} from 'react'
import {compact,clamp} from '../math'
import {Axis,Maybe,Row,Report,val,pct,probes} from './model'
import {useStudy} from './session'

type Variable=[label:string,unit:string,digits:number,read:(q:Row)=>Maybe]
export const channels={
 lr:['Leverage ratio','×',3,q=>q.lr],
 rise:['Anti-rise','%',1,q=>q.force.rise],
 squat:['Anti-squat','%',1,q=>q.force.drive?.squat],
 dx:['Rearward axle motion','mm',2,q=>-q.dx],
 kick:['Pedal kickback','°',2,q=>q.force.drive?.kick],
 growth:['Chain growth','mm',2,q=>q.force.drive?.growth],
 center:['BB to axle change','mm',2,q=>q.lengthChange],
 groundLr:['Ground-normal leverage','×',3,q=>q.force.groundLr],
 pathLr:['Path leverage','×',3,q=>q.pathLr],
 wheel:['Wheel force','N',1,q=>q.force.wheelForce],
 rate:['Wheel rate','N/mm',2,q=>q.rate],
 shockForce:['Shock force','N',1,q=>q.force.shockForce],
 travel:['Vertical travel','mm',2,q=>q.travel],
 shock:['Shock compression','mm',2,q=>q.s],
 path:['Axle path length','mm',2,q=>q.path],
 fork:['Fork compression','mm',1,q=>q.ground.fork],
 bb:['BB height','mm',1,q=>q.ground.bb],
 head:['Head angle','°',2,q=>q.ground.head],
 seat:['Seat angle','°',2,q=>q.ground.seat],
 trail:['Trail','mm',1,q=>q.ground.trail],
 span:['Wheelbase','mm',1,q=>q.ground.wheelbase],
 pedal:['Pedal clearance','mm',1,q=>q.ground.pedal],
 icx:['Instant center X','mm',2,q=>q.ic?.[0]],
 icy:['Instant center Y','mm',2,q=>q.ic?.[1]]
} satisfies Record<string,Variable>
export type Var=keyof typeof channels
export const keys=Object.keys(channels) as Var[]
export const niceName=(id:Var)=>channels[id][0]+' ('+channels[id][1]+')'
export const read=(id:Var,q:Row)=>channels[id][3](q)
export const showVar=(id:Var,q:Row)=>val(read(id,q),channels[id][2],channels[id][1])
export const axisVal=(r:Report,q:Row,axis:Axis)=>axis==='shock'?q.s:axis==='shockPercent'?pct(r,q):axis==='travel'?q.travel:100*q.travel/r.travel
const tones:Partial<Record<Var,string>>={lr:'#2469d1',rise:'#9864c5',squat:'#038c82',kick:'#c25a2a',growth:'#da7432',dx:'#6554bc',wheel:'#1779ae',rate:'#21917c'}
export const tone=(id:Var)=>tones[id]||'#3467bd'
export function extent(numbers:number[]){
 let low=Math.min(...numbers),high=Math.max(...numbers)
 if(!numbers.length)return [0,1]
 const pad=(high-low)*.08||Math.max(.05,Math.abs(high)*.05)
 return [low-pad,high+pad]
}
export function Plot({id,axis='shockPercent',gears=false,mini=false,wide=false}:{id:Var,axis?:Axis,gears?:boolean,mini?:boolean,wide?:boolean}){
 const {r,a,pin,row,index,seek,playing}=useStudy()
 const [title,unit,d,get]=channels[id]
 const color=`color-mix(in srgb, ${tone(id)}, white var(--curveLift, 0%))`,gear=gears&&(id==='squat'||id==='kick')
 const width=wide?680:mini?266:365,height=wide?214:mini?100:154
 const x0=mini?41:51,x1=width-16,y0=10,y1=height-22
 const {paths,lo,hi,end}=useMemo(()=>{
   const end=Math.max(...[r,pin?.r].map(k=>k?axisVal(k,k.rows.at(-1)!,axis):0))
   const data=[...(gear?r.gears.filter(g=>g.cog!==a.cog).map(g=>({b:r,values:g.values.map(v=>v[id==='squat'?0:1]),kind:'gear'})):[]),
     ...(pin?[{b:pin.r,values:pin.r.rows.map(get),kind:'pin'}]:[]),{b:r,values:r.rows.map(get),kind:'live'}]
   const values=data.flatMap(x=>x.values.filter((n):n is number=>n!=null&&Number.isFinite(n)))
   const [lo,hi]=extent(values)
   const paths=data.map(({b,values,kind})=>{
      let prev=false,path=''
      values.forEach((q,i)=>{
        if(q==null){prev=false;return}
        const x=x0+(x1-x0)*axisVal(b,b.rows[i],axis)/end,y=y1-(y1-y0)*(q-lo)/(hi-lo)
        path+=(prev?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)
        prev=true
      })
      return {kind,path}
   })
   return {paths,lo,hi,end}
 },[id,r,pin,gear,axis,width,height])
 const X=(q:Row)=>x0+(x1-x0)*axisVal(r,q,axis)/end
 const Y=(q:number)=>y1-(y1-y0)*(q-lo)/(hi-lo)
 const at=get(row)??(id==='rate'?get(r.rows[index]):null)
 const track=(e:React.PointerEvent<SVGSVGElement>)=>{
   const node=e.currentTarget,m=node.getScreenCTM()
   if(!m)return
   const x=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()).x
   const t=clamp((x-x0)/(x1-x0),0,1)*end
   let i=r.rows.findIndex(q=>axisVal(r,q,axis)>=t)
   if(i<0)i=r.rows.length-1
   if(i>0&&Math.abs(axisVal(r,r.rows[i-1],axis)-t)<Math.abs(axisVal(r,r.rows[i],axis)-t))i--
   seek(pct(r,r.rows[i]))
 }
 const ticks=mini?2:4
 return <div className={'motionPlot'+(mini?' mini':'')+(wide?' large':'')} data-curve={id}>
   <div className="plotName"><span style={{background:color}}/>{title}<strong style={{color}}>{val(at,d,' '+unit)}</strong></div>
   <svg aria-label={title+' by '+probes[axis]} viewBox={`0 0 ${width} ${height}`} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);track(e)}} onPointerMove={e=>{if(e.buttons===1)track(e)}}>
     {[0,.5,1].map(i=><g key={i}><path stroke="var(--stroke)" d={`M${x0} ${y1-(y1-y0)*i} H${x1}`}/><text x={x0-6} y={y1-(y1-y0)*i+3.5} textAnchor="end">{compact(lo+(hi-lo)*i,Math.abs(hi-lo)<.1?3:Math.abs(hi-lo)<3?2:1)}</text></g>)}
     {Array.from({length:ticks+1},(_,i)=><text x={x0+(x1-x0)*i/ticks} y={height-5} key={i} textAnchor="middle">{compact(end*i/ticks,1)}</text>)}
     {(id==='squat'||id==='rise')&&lo<100&&hi>100&&<path d={`M${x0} ${Y(100)}H${x1}`} stroke="var(--muted)" strokeDasharray="5 4"/>}
     <path d={`M${X(r.sag)} ${y0}V${y1}`} stroke="var(--muted)" strokeDasharray="3 3"/>
     {paths.map(({kind,path},i)=><path key={i} d={path} stroke={kind==='pin'?'#e89a31':color} strokeWidth={kind==='live'?2.25:kind==='pin'?1.75:1.05} strokeDasharray={kind==='pin'?'5 4':undefined} opacity={kind==='gear'?.3:1} fill="none"/>)}
     <path d={`M${X(row)} ${y0}V${y1}`} stroke={color} opacity=".52"/>
     {at!=null&&<circle cx={X(row)} cy={Y(at)} r={4} fill={color} stroke="var(--base)" strokeWidth="1.6"/>}
   </svg>
 </div>
}
