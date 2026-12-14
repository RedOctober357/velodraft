import React from 'react'
import {ArrowLeftRight,Undo2,RotateCcw} from 'lucide-react'
import {Button,Hint,NumberBox,Segment,Switch,Select} from './Controls'
import {compact,fmt,pt,add,mul,sub,perp,unit,xy,linePath} from './math'
import type {V} from './types'
import {asAxle,onPage,type Calibration} from './hoodTrace'
import {firstPick,lastPick,changeAcross,swapMarks,type Measure,type JointMarks} from './jointTrace'
import {arcWord} from './hardwareFit'

export function JointMarksView({value:t,r,scale,reading:q,assigned=false}:{value:JointMarks,r:number,scale:number,reading:Measure,assigned?:boolean}){
 const [a,b]=t.points
 const plug=t.kind==='plug'
 const stroke=plug?'#0069be':'#02766b'
 const v=a&&b?perp(unit(xy(sub(b,a)))):pt(0,0)
 const side=(p:V,k:number)=>add(p,mul(v,k))
 const band=(d:number)=>{
    const h=d/(2*scale)
    return linePath([side(a,h),side(b,h),side(b,-h),side(a,-h)],true)
 }
 const half=Math.max(2*r,(q.diameter||0)/(2*scale))
 return <g data-measured={t.kind} stroke={stroke} fill="none" pointerEvents="none" strokeLinejoin="round">
    {a&&b&&<>
      {!!q.diameter&&q.diameter<=300&&<>
        {!plug&&t.wall>0&&<path d={band(q.diameter+t.wall*2)} fill={stroke} fillOpacity=".19" strokeWidth={r*.29}/>}
        <path d={band(q.diameter)} fill={plug?stroke:'white'} fillOpacity={plug?.15:.68} strokeWidth={r*.39}/>
      </>}
      <path d={linePath([a,b])} strokeWidth={r*.27} strokeDasharray={r*1.35+' '+r*.55}/>
      <path d={linePath([side(a,half+r),side(a,-half-r)])} strokeWidth={r*.58}/>
      {t.across&&!!t.points[3]&&<path d={linePath(t.points.slice(2,4))} stroke="#00786e" strokeDasharray={r+' '+r*.55} strokeWidth={r*.28}/>}
    </>}
    {!assigned&&t.points.map(({x,y},i)=>{
       const ink=i===0?'#0069be':i===1?'#b64517':'#00786e'
       const label=i===0?firstPick(t.kind):lastPick(t.kind)
       const right=!b||(i===0?a.x>=b.x:b.x>a.x)
       const offset=(right?1:-1)*r*7
       return <g key={i} transform={`translate(${x} ${y})`} stroke={ink}>
         <circle r={r*1.6} strokeWidth={r*.78} stroke="white"/>
         <circle r={r*1.42} strokeWidth={r*.38}/>
         <circle r={r*.36} fill={ink}/>
         {i<2&&<g transform={`translate(${offset} ${-4*r})`}>
           <rect x={-5.5*r} y={-1.8*r} rx={1*r} width={11*r} height={3.6*r} fill={ink} stroke="white" strokeWidth={r*.23}/>
           <text textAnchor="middle" fill="white" stroke="none" fontSize={r*2.03} fontWeight="660" dy=".34em">{label}</text>
         </g>}
       </g>
    })}
 </g>
}


// Edit the two measured centers in installed coordinates. X and Y never
// depend on how the drawing is facing. The third input has the same
// convention as the hardware editor (inset at a hub, outset at a yoke).
export function JointCoordinates({value:t,cal,yoke,reading,edit}:{
 value:JointMarks,cal:Calibration,yoke:boolean,reading:Measure,edit:(next:JointMarks)=>void
}){
 if(!cal.zero||!(cal.scale>0)||t.points.length<1)return null
 const n=t.kind==='plug'?'Shoulder':'Mouth',m=lastPick(t.kind)
 const where=yoke?'From center':'In from face'
 const sign=yoke?1:-1
 const lateral=t.shift==='choose'?null:changeAcross(t)*sign
 const point=(i:number,d:'forward'|'up',v:number)=>{
    const a=asAxle(t.points[i],cal)
    a[d==='forward'?0:1]=v
    edit({...t,points:t.points.map((p,j)=>j===i?onPage(pt(...a),cal):p)})
 }
 const depth=(i:number,v:number)=>{
    if(!i){edit({...t,datum:v});return}
    const move=(v-t.datum)*sign
    edit({...t,shift:Math.abs(move)<1e-8?'same':move<0?'in':'out',travel:Math.abs(move)})
 }
 const a=asAxle(t.points[0],cal),b=t.points[1]&&asAxle(t.points[1],cal)
 const k=reading.feature?(t.kind==='plug'?t.gap/reading.feature.width:1-t.gap/reading.feature.width):null
 return <div className="mapOutput jointCoordinates">
  <table className="table" aria-label="Measured joint coordinates"><thead><tr>
    <th>{yoke?'From BB':'From axle'} · mm</th><th>Forward</th><th>Up</th><th>{where}</th>
  </tr></thead><tbody>
    {t.points.slice(0,2).map((p,i)=>{
      const label=i?m:n,[x,y]=asAxle(p,cal)
      return <tr key={i}>
        <td>{label}</td>
        <td><NumberBox label={label+' forward'} v={x} min={-1000} max={1000} digits={4} unit="" set={x=>point(i,'forward',x)}/></td>
        <td><NumberBox label={label+' up'} v={y} min={-1000} max={1000} digits={4} unit="" set={y=>point(i,'up',y)}/></td>
        <td>{i&&lateral===null?'Choose direction':<NumberBox label={label+' lateral position'} v={t.datum+(i?lateral!:0)} min={yoke?0:-500} max={500} digits={5} unit="" set={z=>depth(i,z)}/>}</td>
      </tr>
    })}
    {b&&k!==null&&lateral!==null&&<tr data-cut="measured">
       <td>Cut center</td><td>{fmt(a[0]+(b[0]-a[0])*k,3)}</td><td>{fmt(a[1]+(b[1]-a[1])*k,3)}</td><td>{fmt(t.datum+k*lateral,3)}</td>
    </tr>}
  </tbody></table>
  <small>Adjust the marked centers here. Changing the {n.toLowerCase()} {yoke?'offset':'inset'} moves both centers sideways.</small>
 </div>
}

type Options={
 value:JointMarks,reading:Measure,yoke:boolean,demo:boolean,replacing:boolean,edit:(fields:Partial<JointMarks>)=>void
}
export function JointTracePanel({value:t,reading:q,yoke,demo,edit,replacing}:Options){
 const plug=t.kind==='plug',part=plug?'plug':'socket',name=firstPick(t.kind),tip=lastPick(t.kind)
 const from=name.toLowerCase(),n=t.points.length
 const across=t.shift!=='choose'&&t.shift!=='same'
 const f=q.feature
 const diameter=plug?'Plug OD':'Socket ID'
 return <>
    <div className="traceTitle"><h3>Measure a tube joint</h3><span>{yoke?'Yoke B':'Dropout A'}</span></div>
    {!yoke&&<Segment label="Tube joint for" value={t.role} options={[['cs','Chainstay'],['ss','Seatstay']]} onChange={role=>edit({role})}/>}
    <Segment label="Measure joint" value={t.kind} options={[['plug','Plug'],['socket','Socket']]} onChange={kind=>edit({kind,diameter:0,wall:0,points:[],shift:'choose',travel:0})}/>
    <small>{plug?'The tube slides over the plug to its shoulder.':'The tube enters the bore at its mouth and stops inside.'} {demo?'Follow blue, then orange. Green marks the diameter.':''}</small>
    <div className="traceProgress">
      <span className={n?'done':'now'}>1 · {name}</span><span className={n>1?'done':n?'now':''}>2 · {tip}</span>
      {t.across&&<span className={n>3?'done':n>=2?'now':''}>3–4 · Ø</span>}
    </div>
    <div className="traceActions"><Button icon={Undo2} disabled={!n} onClick={()=>edit({points:t.points.slice(0,-1)})}>Back</Button>
      <Button icon={ArrowLeftRight} disabled={n<2} onClick={()=>edit(swapMarks(t,yoke))} title="Swap the two marked centers">Swap</Button>
      <Button icon={RotateCcw} disabled={!n} onClick={()=>edit({points:[]})}>Reset</Button></div>
    <div className="traceCard" aria-live="polite">
       <div className="traceMajor"><strong>{q.diameter?'Ø'+compact(q.diameter,3)+' mm':diameter}</strong><b>{q.axial?compact(q.axial,3)+' mm '+(plug?'long':'deep'):'Measure length'}</b></div>
       <div><span>Side projection</span><b>{q.projected!=null?fmt(q.projected,3)+' mm':'—'}</b></div>
       {f&&<>
          <div><span>Tube from {from}</span><b>{arcWord(f.elevation)} · {compact(Math.abs(f.splay),3)}° {f.splay<0?'in':'out'}</b></div>
          <div><span>Engagement</span><b>{fmt(f.width-t.gap,3)} mm</b></div>
       </>}
    </div>
    {!q.issue&&q.offCenter!=null&&q.offCenter>.1&&<Hint warning>Opposite edges are offset {compact(q.offCenter,3)} mm from the marked axis. Check the centers.</Hint>}
    {q.issue&&<Hint warning>{q.issue}</Hint>}
    {f&&Math.abs(f.elevation)>90&&<Hint warning>The tube points away from the {yoke?'rear wheel':'frame'}. Check the order, joint type and front direction.</Hint>}
    <Switch label="Pick diameter on drawing" value={t.across} set={across=>edit({across,points:t.points.slice(0,2)})}/>
    {t.across?<small>Click opposite straight edges of the {plug?'plug':'bore'}. The reading is perpendicular to the axis.</small>:
      <NumberBox label={diameter} v={t.diameter} min={.1} max={300} digits={4} set={diameter=>edit({diameter})}/>}
    {!plug&&<NumberBox label="Socket wall" v={t.wall} min={.01} max={100} digits={3} set={wall=>edit({wall})}/>}
    <NumberBox label="End clearance" v={t.gap} min={0} max={300} digits={3} set={gap=>edit({gap})}/>
    <h3>Across the bike</h3>
    <NumberBox label={name+(yoke?' from center':' inset')} v={t.datum} min={yoke?0:-500} max={500} digits={4} set={datum=>edit({datum})}/>
    <small>{yoke?'Measure out from the bike center plane.':'From the hub face, positive toward the wheel.'} Check a top view for sideways movement.</small>
    <Select label={tip+' relative to '+from} value={t.shift} set={shift=>edit({shift:shift as JointMarks['shift']})} options={[
       ['choose','Choose the lateral direction'],['same','In the same plane'],['in','Closer to bike center'],['out','Farther from bike center']
    ]}/>
    {across&&<NumberBox label="Sideways change" v={t.travel} min={.0001} max={300} digits={5} set={travel=>edit({travel})}/>}
    {replacing&&<Hint warning>This replaces the earlier surface or joint.</Hint>}
    <small>{yoke?'The yoke will be fixed to the BB. ':''}Check the actual {part} axis and both ends in Hardware fit. Draft until confirmed.</small>
 </>
}
