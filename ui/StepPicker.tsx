import React,{useState} from 'react'
import type {Location} from './hardwareMap'
import type {Cylinder,SeatPick} from './stepFaces'
import {Button,NumberBox,Segment,Select} from './Controls'
import {pt,cos,sin,perp,sub,unit,mul,add,xy,linePath,compact} from './math'

export function CylinderLines({rows,current,choose,reverse,r,useB}:{rows:Cylinder[],current?:Cylinder,choose:(index:number)=>void,reverse:boolean,r:number,useB:boolean}){
 const points=(c:Cylinder)=>{
    const {a,b,midpoint:p,face,across,clock,arc}=c
    const radius=face.diameter/2
    if(across){
       const n=Math.max(4,Math.ceil(arc/3))
       return linePath(Array.from({length:n+1},(_,i)=>{
         const t=clock+arc*(i/n-.5)
         return pt(p.x+cos(t)*radius*(reverse?-1:1),p.y-sin(t)*radius)
       }))
    }
    const out=mul(unit(perp(xy(sub(b,a)))),radius)
    return linePath([add(a,out),add(b,out),sub(b,out),sub(a,out)],true)
 }
 return <g fill="none" stroke="#007672" className="stepProjection">
    {rows.map(c=><g key={c.n}>
      <path className="faceHit" d={points(c)} strokeWidth={Math.min(r*1.8,c.face.diameter/5)} stroke="transparent"
       onClick={e=>{e.stopPropagation();choose(c.n)}}><title>{c.caption}</title></path>
      {c.across&&<circle cx={c.a.x} cy={c.a.y} r={.6*r} fill="#fff" strokeWidth={.23*r} pointerEvents="none"/>}
    </g>)}
    {current&&<g pointerEvents="none">
       <path d={points(current)} stroke="#fff" strokeWidth={r*1.1}/>
       <path d={points(current)} strokeWidth={r*.65}/>
       {!current.across&&<line x1={current.a.x} y1={current.a.y} x2={current.b.x} y2={current.b.y} strokeWidth={r*.45} strokeDasharray={r+' '+r*.6}/>}
       {(current.across?[current.a]:[current.a,current.b]).map((p,n)=>
        <g key={n} transform={`translate(${p.x} ${p.y})`}>
          <circle r={r*1.45} strokeWidth={r*.35} fill={current.across||n===+useB?'#007672':'white'}/>
          {!current.across&&<text fill={n===+useB?'white':'#007672'} stroke="none" textAnchor="middle" dy=".35em" fontSize={r*2} fontWeight={800}>{n+1}</text>}
        </g>)}
    </g>}
 </g>
}
type Options={
 assigned?:SeatPick,rows:Cylinder[],current?:Cylinder,choose:(n:number)=>void,target:Location|null,
 yoke:boolean,put:(seat?:SeatPick)=>void,useB:boolean,swap:(b:boolean)=>void
}
export function StepPicker({assigned,rows,current,choose,target,yoke,put,useB,swap}:Options){
 return <div className="stepPicker">
   <Select label="STEP cylinder" inline value={String(current?.n??-1)}
    options={[['-1','Select a face or click its outline'],...rows.map(c=>[String(c.n),c.caption] as const)]} set={v=>choose(+v)}/>
   {current&&target&&<SeatChoice assigned={assigned} key={current.n+'-'+target} c={current} target={target} yoke={yoke} put={put} useB={useB} swap={swap}/>}
 </div>
}
function SeatChoice({assigned,c,target,yoke,put,useB,swap}:Omit<Options,'current'|'rows'|'choose'>&{c:Cylinder}){
 const [wall,measure]=useState(assigned?.n===c.n?assigned.wall:c.wall)
 const origin=target==='zero'
 const pin=target==='cs'||target==='ss'
 const role=origin?yoke?'BB':'axle':target==='ss'?'seatstay':'chainstay'
 const kind=c.across?'hood':c.face.inward?'socket':'plug'
 const applicable=pin&&!((yoke||c.face.inward)&&c.across)
 const good=applicable&&c.od>=2&&c.od<=300&&c.width>=.1&&c.width<=300&&
   (kind==='hood'?c.arc>=1&&wall>=.1&&wall<c.od/2:c.arc>=359.999)
 const from=kind==='plug'?'Shoulder':'Mouth'
 return <>
   {!c.across&&<Segment label={from+' end'} options={[['a',from+' at 1'],['b',from+' at 2']]} value={useB?'b':'a'} onChange={q=>swap(q==='b')}/>}
   {applicable&&kind!=='plug'&&<NumberBox label={kind==='hood'?'Hood wall':'Socket wall'} v={wall} min={0} max={100} digits={3} set={measure}/>}
   <div className="stepActions">
     {(origin||pin)?<>
       <Button kind={applicable?'quiet':'primary'} onClick={()=>put()}>{origin?'Set '+role+' center':'Point only'}</Button>
       {applicable&&<Button kind="primary" disabled={!good} onClick={()=>put({n:c.n,kind,useB,wall})}>Use as {role} {kind}</Button>}
     </>:<small>Choose a point on the right to assign this cylinder.</small>}
   </div>
   {origin&&!c.across&&<small>Check the side view. This axis runs across the picture.</small>}
   {applicable&&<small>
     {kind==='hood'?(c.fromBore?'Wall suggested from Ø'+compact(c.fromBore,3)+' bore. Verify it. ':'Measure the wall. '):c.arc<359.999?'Choose a full cylinder for the joint. ':from+' at '+(useB?'2':'1')+'. '}
     {c.face.count>1?c.face.count+' adjoining faces. ':''}{c.face.partial?'Interrupted surface. ':''}
     Check usable {kind==='hood'?'arc and width':'depth'} in Hardware fit.
   </small>}
 </>
}
