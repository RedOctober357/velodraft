import React,{useState,useEffect,useMemo} from 'react'
import {Scissors,Check,ArrowRightLeft,RotateCcw} from 'lucide-react'
import {useV} from './studio'
import {ModalBox,NumberBox,Button,Select,Metric,Stat,Hint,StandardSelect,IconButton} from './Controls'
import {G,Solution,Scene,Doc,series} from './types'
import {selectedPart} from './partData'
import {compact,fmt,clamp,sin,cos,signed} from './math'
import {solveDesign,rpc,errorText} from './bridge'
const candidates=series('bar').filter(c=>c.g?.barMethod==='sweep')
export function BarFigure({g,m,original}:{g:G,m:Solution['m'],original:G}){
 const stock=g.barStock/2,w=g.barWidth/2,holder=g.stemFace/2
 const pos=(c:G,t:number,top:boolean)=>{
    const x=-Math.max(0,t-c.barStraight)*Math.tan(c.barSweep*Math.PI/180)
    const y=c.barRise-(c.barStock/2-t)*Math.tan(c.barUpsweep*Math.PI/180)
    return top?x*cos(c.barAngle)-y*sin(c.barAngle):y*cos(c.barAngle)+x*sin(c.barAngle)
 }
 const orig=original.barMethod==='sweep'&&original.barStyle!=='drop'
 const hand=w-g.gripWidth/2
 const edge=Math.max(stock,w,orig?original.barWidth/2:0,1)
 const pic=(top:boolean,cy:number)=>{
   const heights=[0,pos(g,w,top),pos(g,stock,top),pos(g,g.barStraight,top),pos(g,hand,top),pos(g,Math.max(0,w-g.gripWidth),top),...(orig?[pos(original,original.barWidth/2,top)]:[])]
   const hi=Math.max(...heights),lo=Math.min(...heights)
   const k=Math.min(306/edge,74/Math.max(1,hi-lo)),base=cy+(hi+lo)*.5*k
   const y=(c:G,t:number)=>base-pos(c,t,top)*k
   const line=(c:G,a:number,b:number)=>`M${a*k} ${y(c,a)}L${b*k} ${y(c,b)}`
   const arm=(c:G,wide:number)=>{
      const h=c.stemFace/2*k,j=Math.max(h+3,Math.min(wide*.65,c.barStraight)*k)
      const q=Math.min(wide*.85,Math.max(c.barStraight+45,c.stemFace/2+10))
      return `M0 ${base}H${h} C${j} ${base}, ${Math.max(h+3,q*k-18)} ${y(c,q-18/k)}, ${q*k} ${y(c,q)} L${wide*k} ${y(c,wide)}`
   }
   return <g>
    <text x="13" y={cy-63} fontSize="11" fontWeight="650" fill="#486581">{top?'TOP  /  FRONT ↑':'FRONT  /  UP ↑'}</text>
    <path stroke="#c0cfe2" strokeWidth="1" strokeDasharray="5 4" d={`M17 ${base}H663M340 ${cy-64}v134`}/>
    {[1,-1].map(side=><g key={side} transform={`translate(340 0) scale(${side} 1)`}>
     {orig&&<path d={arm(original,original.barWidth/2)} stroke="#99b0cb" strokeWidth="17" fill="none" opacity=".62"/>}
     {stock>w&&<path d={line(g,w,stock)} stroke="#e28b41" strokeWidth="16"/>}
     <path d={arm(g,w)} fill="none" stroke="#263d57" strokeWidth={Math.max(7,19*k)} strokeLinecap="butt"/>
     <path d={arm(g,w)} fill="none" stroke="#536c87" strokeWidth={Math.max(3,8*k)} transform="translate(0 -1)"/>
     <path d={line(g,w-g.gripWidth,w)} stroke="#246ae3" strokeWidth={Math.max(10,25*k)}/>
     <path d={line(g,w-g.gripWidth,w)} stroke="#82aff8" strokeWidth="2.5" strokeDasharray="1 3" transform="translate(0 -3)"/>
     <circle cx={hand*k} cy={y(g,hand)} r={5} stroke="#1447a2" strokeWidth="2" fill="#fff"/>
     <path d={`M${w*k} ${y(g,w)-17}v34`} stroke="#e98b38" strokeWidth="1.6" strokeDasharray="4 2"/>
    </g>)}
    <rect x={340-holder*k} y={base-12} width={g.stemFace*k} height={24} rx="5" fill="#1e3148" stroke="#8796aa"/>
    {[-1,1].map(s=><circle key={s} cx={340+s*holder*k*.64} cy={base} r="3" fill="#8394a7"/>)}
    {top?<g>
      <path d={`M${340-hand*k} ${y(g,hand)+11}V${cy+63}h${2*hand*k}V${y(g,hand)+11}`} stroke="#6d98d5" fill="none"/>
      <rect x="259" y={cy+49} width="162" height="23" fill="white" rx="8"/>
      <text x="340" y={cy+67} textAnchor="middle" fontSize="13" fontWeight="600" fill="#145bc6">{compact(m.gripSpan)} mm hand centers</text>
    </g>:<g>
      <path d={`M${340-w*k} ${y(g,w)+17}V${cy+63}h${2*w*k}V${y(g,w)+17}`} stroke="#7b92ae" fill="none"/>
      <rect x="260" y={cy+48} width="160" height="23" fill="white" rx="8"/>
      <text x="340" y={cy+67} textAnchor="middle" fontSize="13" fill="#253f60" fontWeight="650">{compact(2*w)} mm cut width</text>
    </g>}
   </g>
 }
 return <svg viewBox="0 0 680 342" role="img" aria-label="Handlebar sweep and rise with trim positions">{pic(true,83)}<path d="M10 170H670" stroke="#e3eaf3"/>{pic(false,257)}</svg>
}
export function BarDialog(){
 const v=useV(),{g,doc,m}=v
 const start=selectedPart(doc,'bar'),compatible=g.barStyle!=='drop'&&g.barMethod==='sweep'
 const useStart=compatible&&(start.changed||!candidates.some(c=>c.id===start.id))
 const [id,pick]=useState(useStart?'current':compatible&&start.id?start.id:'v2-800-35')
 const preset=id==='current'?g:candidates.find(c=>c.id===id)!.g as G
 const [width,trim]=useState(compatible?g.barWidth:preset.barWidth)
 const [roll,rotate]=useState(g.barAngle)
 const [length,grips]=useState(g.gripWidth)
 const [offset,sweep]=useState(compatible?g.barStraight:90)
 const [data,set]=useState<(Scene&{key:string})>(),[error,fail]=useState('')
 const key=[id,width,roll,length,offset].join('/')
 const request=useMemo(()=>({choices:id==='current'?{}:{bar:id},g:{barAngle:roll,barWidth:width,gripWidth:length,barStraight:offset}}),[key])
 const choose=(n:string)=>{
   const b=n==='current'?g:candidates.find(c=>c.id===n)!.g as G
   pick(n);trim(clamp(width,b.barMinWidth||Math.min(600,b.barWidth),b.barStock));sweep(b.barStraight)
 }
 useEffect(()=>{
   let active=true;fail('')
   const timer=setTimeout(async()=>{
     try{
      const next=await rpc<Doc>('update',{doc,patch:request})
      const s=await solveDesign(next)
      if(active)set({doc:next,s,key})
     }catch(e){if(active)fail(errorText(e))}
   },35)
   return()=>{active=false;clearTimeout(timer)}
 },[request,doc])
 const b=data?.doc.design.g,r=data?.s.m,issues=data?.s.issues.filter(i=>i.area==='cockpit')||[]
 const invalid=!b||!r||key!==data?.key||!!error||issues.some(i=>i.level==='error')||width/2-length<=offset
 const min=preset.barMinWidth||Math.min(520,preset.barStock)
 const fields=[['gripX','Hand X'],['gripY','Hand Y'],['gripSpan','Hand spacing'],['reach','Frame reach'],['stack','Frame stack']]
 const options=candidates.map(o=>[o.id,o.title] as const)
 return <ModalBox units wide extra="barDialog" title="Compare bars & cuts" tag="Cockpit · grip center estimates" foot={<>
   <span className="minor">{b?`Ø${compact(b.barClamp)} mm  ·  ${b.barSweep}° back  ·  ${b.barUpsweep}° up  ·  ${b.barRise} mm rise`:''}</span><div className="grow"/>
   <Button onClick={v.dismiss}>Cancel</Button>
   <Button kind="primary" disabled={invalid} icon={Check} onClick={async()=>{if(data&&!invalid&&await v.commit({doc:data.doc,s:data.s})){v.dismiss()}}}>Use this setup</Button></>}>
 <div className="bardown">
   <div className="baradjust">
    <Select label="Handlebar" value={id} set={choose} options={useStart?[['current','Current bar'],...options]:options}/>
    <div className="rangewide">
     <NumberBox label="Cut width" v={width} set={trim} min={1} max={2000} step={5}/>
     <input type="range" aria-label="Trim slider" value={width} onChange={e=>trim(+e.target.value)} min={min} max={preset.barStock} step={1}/>
     <div><span>{preset.barMinWidth?min+' min':'Preview'}</span><span>{preset.barStock} stock</span></div>
    </div>
    <NumberBox label="Bar roll" unit="°" min={-90} max={90} v={roll} set={rotate}/>
    <NumberBox label="Grip length" min={20} max={400} v={length} set={grips}/>
    <NumberBox label="Sweep start" min={0} max={450} v={offset} set={sweep}/>
    <Button icon={RotateCcw} onClick={()=>{trim(preset.barStock);rotate(0);sweep(preset.barStraight);grips(134)}}>Reset to full width</Button>
    <Hint>Hand centers use the middle of each grip. Sweep starts the entered distance from bar center. Measure this on the actual bar.</Hint>
    {preset.barMinWidth?<Hint>Minimum width {preset.barMinWidth} mm. Confirm trim markings, lever space and stem fit before cutting.</Hint>:<Hint warning>Generic bar. Enter the maker’s minimum width in Bar blank and verify trim limits.</Hint>}
   </div>
   <div className="barresult">
    {b&&r&&<>
    <div className="postmetrics">
     <Metric name="Trim each end" value={r.barCutEach} highlight/>
     <Metric name="Hand setback" value={r.barX-r.gripX}/><Metric name="Hand rise" value={r.gripY-r.barY}/>
     <Metric name="Hand spacing" value={r.gripSpan}/>
    </div>
    <div className="barfigure"><BarFigure g={b} m={r} original={g}/></div>
    <div className="barlegend"><span>Grip</span><span>Trim line</span><span>Current bar</span><span>Relative to stem · mm</span></div>
    <table className="table barsummary"><thead><tr><th>From BB · mm</th>{fields.map(([k,l])=><th key={k}>{l}</th>)}</tr></thead>
    <tbody>{['Current','Preview','Change'].map((l,i)=><tr key={i}><td>{l}</td>{fields.map(([k])=><td key={k}>{i===2?signed(r[k]-m[k]):fmt(i?r[k]:m[k])}</td>)}</tr>)}</tbody></table>
    </>}
    {error&&<Hint warning>{error}</Hint>}{issues.map(i=><Hint key={i.text} warning>{i.text}</Hint>)}
    {width/2-length<=offset&&<Hint warning>Check the sweep start and available grip area.</Hint>}
   </div>
 </div>
 </ModalBox>
}
