import React from 'react'
import {Check,Undo2,RotateCcw} from 'lucide-react'
import type {DxfData} from './hardwareDxf'
import {Button,NumberBox,Segment,Switch,Hint,Select} from './Controls'
import {compact,fmt,signed,pt,polar,linePath} from './math'
import {type Calibration,type TraceSpec,type TraceFit,onPage} from './hoodTrace'

// Trace points use drawing coordinates. All returned dimensions are mm
// at the present axle, regardless of scale, orientation and zoom.
type Marks={trace:TraceSpec,fit?:TraceFit,r:number,cal:Calibration,assigned?:boolean}
export function TraceMarks({trace,fit,r,cal,assigned}:Marks){
 const {points,target}=trace
 const color=target==='cs'?'#0069be':target==='ss'?'#b64517':'#00786e'
 const page=(p:Parameters<typeof onPage>[0])=>onPage(p,cal)
 const origin=fit&&page(fit.center)
 const path=fit?linePath(Array.from({length:181},(_,i)=>page(polar(fit.center,fit.clock+fit.arc*(i/180-.5),fit.od/2)))):''
 return <g pointerEvents="none" data-trace={target} fill="none" stroke={color}>
    {origin&&fit&&<>
       {!assigned&&<circle cx={origin.x} cy={origin.y} r={fit.od/(2*cal.scale)} opacity=".65" strokeWidth={r*.21} strokeDasharray={r+' '+r*.62}/>}
       <path d={linePath([points[0],origin,points[2]])} opacity=".67" strokeWidth={r*.22} strokeDasharray={r+' '+r*.62}/>
       <path d={path} stroke="white" strokeWidth={r*1.18}/>
       <path d={path} strokeWidth={r*.67}/>
       <path d={linePath([pt(origin.x-2*r,origin.y),pt(origin.x+2*r,origin.y)])+linePath([pt(origin.x,origin.y-2*r),pt(origin.x,origin.y+2*r)])} strokeWidth={r*.34}/>
       <circle cx={origin.x} cy={origin.y} r={r*.75} strokeWidth={r*.24} fill="white"/>
       {!assigned&&fit.checks.map(c=><path d={linePath([points[c.index],page(c.nearest)])} stroke="#b94219" strokeWidth={r*.37} key={c.index}/>)}
    </>}
    {!assigned&&points.map(({x,y},i)=>{
       const warn=fit?.checks.find(m=>m.index===i&&(!m.inside||m.error>.1))
       const dx=(origin&&x<origin.x?-1:1)*3.8*r,dy=(origin&&y<origin.y?-1:1)*3.1*r
       return <g key={i} stroke={warn?'#bc451a':color}>
          <circle cx={x} cy={y} r={1.24*r} strokeWidth={r*.85} stroke="white"/>
          <circle cx={x} cy={y} r={1.24*r} strokeWidth={r*.44}/>
          <circle cx={x} cy={y} r={.26*r} fill={color}/>
          {i<3&&<><circle cx={x+dx} cy={y+dy} r={1.8*r} fill={color} stroke="white" strokeWidth={r*.22}/>
          <text x={x+dx} y={y+dy} dy=".35em" fill="white" stroke="none" textAnchor="middle" fontWeight="700" fontSize={r*2.1}>{i+1}</text></>}
       </g>
    })}
 </g>
}

type Options={
 dxf?:DxfData,scale:number,
 trace:TraceSpec,fit?:TraceFit,problem?:string,demo:boolean,slider:boolean,edit:(fields:Partial<TraceSpec>)=>void,
 replacing:boolean
}
export function TracePanel({dxf,scale,trace:t,fit:f,problem,demo,slider,edit,replacing}:Options){
 const n=t.points.length
 const hasWidth=t.width>=.1&&t.wall>=.1
 const outside=f?.checks.some(k=>!k.inside)
 const wall=!!f&&t.wall*2>=f.od
 const last=f?.checks.at(-1)
 const known=t.locked
 return <>
    <div className="traceTitle"><h3>Trace a round hood</h3><span>{Math.min(n,3)} / 3</span></div>
    <Segment label="Hood for" options={[['cs','Chainstay'],['ss','Seatstay'],['both','Both']]} value={t.target} onChange={target=>edit({target})}/>
    <small>{t.target==='both'?'Use both only when the stays meet the same cylinder.':demo?'Lower blue arc for the chainstay. Upper orange arc for the seatstay.':'Use a flat side view. Follow one outer edge from end to end.'}</small>
    {!!dxf?.curves.length&&<Select label="DXF arc" inline value={String(dxf.curves.findIndex(c=>c.a===t.points[0]&&c.m===t.points[1]&&c.b===t.points[2]))}
       options={[['-1','Pick directly on drawing'],...dxf.curves.slice(0,384).map((c,i)=>[String(i),'#'+(i+1)+' · Ø'+compact(2*c.r*scale,4)+' · '+compact(Math.abs(c.sweep),2)+'°'] as [string,string])]}
       set={id=>{const q=dxf.curves[+id];edit({points:q?[q.a,q.m,q.b]:[]})}}/>}
    <div className="traceProgress">{['First end','On curve','Last end'].map((s,i)=><span key={s} className={i===n?'now':i<n?'done':''}>{i<n?<Check size={12}/>:i+1} {s}</span>)}</div>
    <div className="traceActions"><Button icon={Undo2} disabled={!n} onClick={()=>edit({points:t.points.slice(0,-1)})}>Back a point</Button>
     <Button icon={RotateCcw} disabled={!n} onClick={()=>edit({points:[]})}>Start over</Button></div>
    <div className="traceCard" aria-live="polite">
       {problem?<Hint warning>{problem}</Hint>:f?<>
          <div className="traceMajor"><strong>Ø{compact(f.od,3)} mm</strong><b>{compact(f.arc,2)}° arc</b></div>
          <div><span>Radius</span><b>{compact(f.od/2,4)} mm</b></div>
          <div title="Measured from the rear axle in the bike view"><span>Center · forward / up</span><b>{compact(f.center.x,3)} / {compact(f.center.y,3)}</b></div>
          {slider&&<div><span>On body · X / Y</span><b>{compact(f.body.x,3)} / {compact(f.body.y,3)}</b></div>}
          <div><span>Midpoint on body</span><b>{compact(f.body.clock,2)}°</b></div>
          {known&&<div><span>Three picks alone</span><b>Ø{compact(f.measuredOd,3)} mm</b></div>}
          {known&&<div><span>Center moved</span><b>{fmt(f.centerShift,3)} mm</b></div>}
          {(n>3||known)&&<div><span>Largest miss</span><b>{fmt(f.peakError,3)} mm</b></div>}
          {n>3&&last&&<div><span>Last check · {n-3} of 29</span><b>{last.inside?signed(last.radial,3)+' mm':'Outside arc'}</b></div>}
       </>:<small>{n===3?'Measuring…':'Pick the two ends and one point between them. Use extra clicks to check the edge without changing the circle.'}</small>}
    </div>
    {f&&(outside||f.peakError>.1)&&<Hint warning>{outside?'A pick is beyond the arc.':'The edge differs from the circle by more than 0.1 mm.'} Verify scale and picks. A side drawing can hide a bevel.</Hint>}
    <Switch label="Hold a known diameter" value={known} set={b=>edit({locked:b,diameter:t.diameter||f?.od||0})}/>
    {known&&<NumberBox label="Known hood OD" v={t.diameter} digits={4} min={2} max={300} set={diameter=>edit({diameter})}/>}
    <button className="textlink traceDso" onClick={()=>edit({locked:true,diameter:34.925,width:22,wall:2})}>Use DSO-22 · 1 3/8″ saw, 22 wide, 2 wall</button>
    {known&&t.diameter===34.925&&<small>DSO-22 uses a nominal 90° arc. Check the two ends and the inner edge on this part.</small>}
    <h3>Measure across the part</h3>
    <NumberBox label="Usable width" v={t.width} digits={3} min={.1} max={300} set={width=>edit({width})}/>
    <NumberBox label="Hood wall" v={t.wall} digits={3} min={.1} max={150} set={wall=>edit({wall})}/>
    <NumberBox label="Inner edge out" v={t.inner} digits={3} min={-250} max={250} set={inner=>edit({inner})}/>
    <small>Start at the hub face. Positive goes outboard. Use a negative value toward the wheel.</small>
    <Segment label="Stay point" options={[['keep','Keep points'],['center','Through center']]} value={t.through?'center':'keep'} onChange={v=>edit({through:v==='center'})}/>
    <small>{t.through?'Aim through the center at half width. Move the actual landing in Hardware fit.':'Keep your marked stay points or current bike coordinates, including depth.'}</small>
    {wall&&<Hint warning>Wall must be less than the hood radius.</Hint>}
    {replacing&&<Hint warning>This replaces an assigned plug or socket on the selected end.</Hint>}
    {!hasWidth&&<small>Enter the measured width and wall to use this arc.</small>}
    <small>Draft only. Check the surface and both stay outlines before confirming.</small>
 </>
}
