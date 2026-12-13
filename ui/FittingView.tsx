import React from 'react'
import {FittingPlan,Scene,activeIds,profile,shopName,V} from './types'
import {unit,perp,xy,fmt,compact,clamp,sub,pt,mul,add,linePath,dist} from './math'
import {Line,Disc} from './RunningGear'
import {colorFor,ends,display} from './fittings'

export function FittingDrawing({p,selected=false,ink=false}:{p:FittingPlan,selected?:boolean,ink?:boolean}){
 const a=p.mark,f=p.spec
 if(!a)return null
 const color=p.holds.length?'#b74025':selected?colorFor(f):'#435268'
 const center=f.kind==='guide'?add(a.skin,mul(a.ray,f.width*.5)):a.skin
 const l=f.kind==='guide'?f.length:Math.max(.01,f.length-f.width)
 const u=mul(a.axis,l*.5),from=sub(center,u),to=add(center,u)
 if(ink){
   const turn=Math.atan2(a.axis.y,a.axis.x)*180/Math.PI
   const radius=f.kind==='guide'?0:f.width*.5
   const length=dist(xy(from),xy(to))+2*radius
   return <g transform={`translate(${center.x} ${center.y}) rotate(${turn})`} fill="white" stroke="#38475a" strokeWidth={1.3}>
     <rect x={-length/2} y={-f.width/2} width={length} height={f.width} rx={radius}/>
     {f.kind==='boss'&&<circle r={f.width*.21}/>}
   </g>
 }
 const round=f.kind==='guide'?'butt':'round'
 return <g opacity={!selected&&(a.ray.z<-.15||f.tube.endsWith('L'))?.63:1}>
   <Line a={from} b={to} w={f.width+1} c={color} strokeLinecap={round}/>
   <Line a={from} b={to} w={f.width*.68} c={f.kind==='port'?'#172335':'#dce4ef'} strokeLinecap={round}/>
   {f.kind==='boss'&&<Disc p={a.skin} r={f.width*.21} fill={color}/>}
 </g>
}

export function FittingView({scene,pick,sel}:{scene:Scene,pick:(i:number)=>void,sel:number}){
 const {s,doc}=scene,selected=s.routes[sel],tube=selected?.spec.tube
 const ids=activeIds(doc.design,s).filter(id=>id!=='bb'&&(!id.endsWith('L')||id===tube))
 const points=ids.flatMap(id=>s.tubes[id].stations.map(v=>v.p))
 const x=Math.min(...points.map(p=>p.x))-70,y=Math.max(...points.map(p=>p.y))+70
 const w=Math.max(...points.map(p=>p.x))-x+70,h=y-Math.min(...points.map(p=>p.y))+70
 const ext=(a:V)=>pt(a.x,-a.y)
 const label=(a:V,text:string,x:number,y:number)=>{
   const b=add(ext(a),pt(x,y))
   return <g>
     <Line a={ext(a)} b={b} c="#496681" w={2.6}/>
     <Disc p={b} r={21} fill="#273f5c"/><text x={b.x} y={b.y+8.5} fontSize={25} fontWeight={650} fill="white" textAnchor="middle">{text}</text>
   </g>
 }
 const active=s.tubes[tube]
 // A drive and non-drive pair often projects to precisely the same dot.
 // Place paired numbers on opposite sides of the tube with leaders.
 const limit=(p:V)=>pt(clamp(p.x,x+33,x+w-33),clamp(p.y,33-y,h-y-33))
 const anchored=s.routes.map((p,i)=>p.mark&&(p.spec.enabled||i===sel)?ext(p.mark.skin):null)
 const occupied:V[]=active?[add(ext(active.a),pt(tube==='st'?45:-38,32)),add(ext(active.b),pt(tube==='st'?-15:37,-30))]:[]
 const spots=anchored.map((m,i)=>{
   const a=s.routes[i].mark
   if(!m||!a)return null
   const nearby=anchored.some((b,j)=>j!==i&&b&&dist(m,b)<59)
   const side=a.skin.z>=0?1:-1,u=unit(ext(xy(a.axis))),v=mul(perp(u),side)
   const candidates:V[]=nearby?[]:[m]
   for(const amount of [56,87,120,155])for(const scale of [1,-1])for(const d of [0,56,-56])candidates.push(limit(add(m,add(mul(v,scale*amount),mul(u,d)))))
   const z=candidates.find(z=>occupied.every(p=>dist(p,z)>53)&&anchored.every((a,j)=>j===i||!a||dist(a,z)>35))||m
   occupied.push(z)
   return z
 })
 return <svg viewBox={`${x} ${-y} ${w} ${h}`} className="fittingBike" aria-label="Cable fitting positions">
    {!s.motion&&doc.design.g.yoke&&<Line a={ext(s.tubes.cs.b)} b={pt(0,0)} w={26} c="#c6d4e4"/>}
    {['ss','cs'].map(k=><Line key={k} a={ext(s.p.rear)} b={ext(s.tubes[k].a)} w={20} c="#b8c9df"/>)}
    <Disc p={ext(s.p.rear)} r={14} fill="white" stroke="#8095ae" w={6}/>
    {ids.map(id=>{
      const t=s.tubes[id],current=id===tube,outline=t.stations.map(a=>ext(a.p))
      const size=profile(doc.design,id).h
      return <g key={id}>
        <path d={linePath(outline)} strokeWidth={size+3.5} fill="none" stroke={current?'#2e73bd':'#8497ab'}/>
        <path d={linePath(outline)} strokeWidth={size} fill="none" stroke={current?'#b5d6ff':'#dbe3ef'}/>
      </g>
    })}
    {doc.design.g.bbPresent&&<Disc p={pt(0,0)} r={doc.design.tubes.bb.h*.5} fill="white" stroke="#8497ab" w={3}/>}
    {active&&<>
     {label(active.a,'A',tube==='st'?45:-38,32)}
     {label(active.b,'B',tube==='st'?-15:37,-30)}
    </>}
    {s.mounts.filter(x=>x.spec.enabled).flatMap((v,i)=>v.marks.map((a,j)=><Disc key={i+'-'+j} p={ext(a.skin)} r={8} fill="#8997a5" stroke="white" w={2}/>))}
    {s.routes.map((row,i)=>{
      const a=row.mark,focus=i===sel
      if(!a||(!row.spec.enabled&&!focus))return null
      const color=row.holds.length?'#ad411b':colorFor(row.spec),m=ext(a.skin),z=spots[i]||m
      return <g key={i} onClick={()=>pick(i)} style={{cursor:'pointer'}} opacity={row.spec.enabled?1:.6}>
        <g transform="scale(1 -1)"><FittingDrawing p={row} selected={focus}/></g>
        {z!==m&&<><Line a={m} b={z} c={color} w={2.8}/><Disc p={m} r={6} fill={color}/></>}
        <g transform={`translate(${z.x} ${z.y})`} data-station={i+1}>
          {focus&&<Disc r={31} stroke={color} w={3.5} fill="none"/>}
          <Disc r={focus?23:20} fill={row.spec.tube.endsWith('L')?'white':color} stroke={row.spec.tube.endsWith('L')?color:'white'} w={3}/>
          <text y={8.5} fontSize={24} fontWeight={650} fill={row.spec.tube.endsWith('L')?color:'white'} textAnchor="middle">{i+1}</text>
        </g>
      </g>
    })}
 </svg>
}
export function StationStrip({scene,r,select,move}:{scene:Scene,r:FittingPlan,select:(n:number)=>void,move:(v:number)=>void}){
 const f=r.spec,id=f.tube,model=scene.s.tubes[id],name=ends(scene,id)
 if(!model||!model.length)return null
 const x=(d:number)=>22+440*clamp(d/model.length,0,1)
 const marks=scene.s.routes.map((p,i)=>({p,i})).filter(({p})=>p.spec.tube===id&&p.mark&&(p.spec.enabled||p===r))
 const d=r.mark?.a??0
 return <div className="fittingStation">
  <div><span>A · {name[0]}</span><b>Along tube · {fmt(model.length,2)} mm</b><span>B · {name[1]}</span></div>
  <svg viewBox="0 0 484 39" aria-label="Developed tube, bends and end cuts">
   <rect x={22} width={440} y={14} height={11} rx={3} fill="#d0e0f3"/>
   {[0,model.length].map((n,j)=><text key={n} x={x(n)+(j?11:-11)} y={23.4} fontWeight={600} textAnchor="middle" fontSize={12} fill="#5d738e">{j?'B':'A'}</text>)}
   {[[0,model.stock_plan.deep_a],[model.length-model.stock_plan.deep_b,model.length]].map(([a,b],i)=><rect key={i} x={x(a)} y={14} width={Math.max(0,x(b)-x(a))} height={11} fill="#d8a884"/>)}
   {model.bends.map((b,i)=><rect key={i} x={x(b.run)} y={14} width={Math.max(0,x(b.run+b.arc)-x(b.run))} height={11} fill="#d8a884"/>)}
   {marks.map(({p,i})=><g key={i} onClick={()=>select(i)} style={{cursor:'pointer'}}>
    <line x1={x(p.mark!.a)} y1={6} x2={x(p.mark!.a)} y2={33} stroke={p===r?'#1c62bd':'#617892'} strokeWidth={p===r?2:1}/>
    <circle cx={x(p.mark!.a)} r={p===r?10:8} cy={19.5} fill={p.holds.length?'#b34c26':colorFor(p.spec)}/>
    <text x={x(p.mark!.a)} y={23} textAnchor="middle" fontSize={10.5} fontWeight={600} fill="white">{i+1}</text>
   </g>)}
  </svg>
  <input aria-label="Developed station from A" min={0} max={model.length} step={1} type="range" value={d} onChange={ev=>move(+ev.target.value)}/>
 </div>
}
