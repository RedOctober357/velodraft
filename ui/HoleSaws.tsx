import React,{useState} from 'react'
import {useV} from './studio'
import {Pattern,Saws} from './types'
import {fmt,compact,clock} from './math'
import {changedTilt,filePeaks,sawRange,sawSize,passName} from './shop'
import {Button,Select,Section,Hint,Stat} from './Controls'

const initial:Saws={mode:'metric',rack:[]}
function measured(text:string){
 const result=Array.from(new Set(text.trim().split(/[,;\s]+/).filter(Boolean).map(Number))).sort((a,b)=>a-b)
 return result.length<=128&&result.every(n=>n>=1&&n<=250)?result:null
}
function SawRack({value,set}:{value:Saws,set:(v:Saws)=>void}){
 const [line,edit]=useState(value.rack.join(', ')),next=measured(line)
 return <>
  <small>Measured cut diameters in mm, separated by commas. The largest matching saw at or below the midpoint wins.</small>
  <div className="sawTools">
   <input aria-label="Measured saw diameters" value={line} placeholder="44, 46, 48, 50.8" onChange={e=>edit(e.target.value)}/>
   <Button disabled={!next||next.join()===value.rack.join()} onClick={()=>next&&set({...value,rack:next})}>Save saws</Button>
  </div>
  {!next&&<Hint warning>Enter up to 128 sizes from 1 to 250 mm.</Hint>}
  {next&&next.join()!==value.rack.join()&&<small>Save to recalculate this setup.</small>}
 </>
}

// Plot in the operator's clock, clockwise looking into the cut end.
// Horizontal distance here is clock position, not developed length.
function FileMap({p}:{p:Pattern}){
 const t=p.trial!,s=p.setups[0],r=t.diameter!/2
 const slope=(s.rise?1:-1)*Math.tan(s.tilt*Math.PI/180)
 const n=p.points.length-1
 const coords=p.points.map((_,i)=>{
   const a=i*2*Math.PI/n,idx=p.end==='A'?i:n-i
   const y=p.height/2*Math.cos(a),z=p.breadth/2*Math.sin(a)
   const raw=s.along+slope*y+Math.hypot(1,slope)*Math.sqrt(Math.max(0,r*r-z*z))
   const file=Math.max(0,p.points[idx][1]-raw)
   return [Math.atan2(z,y)/(2*Math.PI)+(i>n/2?1:0),file]
 })
 const graph=coords.map(([x,y])=>(12+x*226).toFixed(2)+','+(54-46*y/Math.max(.01,t.maxFile)).toFixed(2)).join(' ')
 return <>
  <small>Material left along the tube · look into {p.end}</small>
  <svg viewBox="0 0 250 74" className="filePlot" role="img" aria-label={'Estimated filing, up to '+fmt(t.maxFile,2)+' mm near '+clock(t.fileClock)}>
   <path d={'M12 54 L'+graph+' L238 54Z'} fill="#e29437" fillOpacity=".20"/>
   <polyline points={graph} stroke="#d36c0c" strokeWidth="1.7" fill="none"/>
   {[12,3,6,9,12].map((hr,i)=><g key={i} transform={'translate('+(12+56.5*i)+',0)'}>
     <line y1="5" y2="58" stroke="currentColor" strokeDasharray="2 2" opacity=".32"/>
     <text y="70" textAnchor="middle" fontSize="11" fill="currentColor">{hr}</text>
   </g>)}
   <path d="M12 54H238" stroke="currentColor" opacity=".6"/>
  </svg>
 </>
}
export function SawControls({pats,show}:{pats:Pattern[],show:boolean}){
 const v=useV(),saws=v.prefs.shop.saws||initial,set=(saws:Saws)=>v.setShop({saws})
 const p=pats.find(p=>!!p.trial),t=p?.trial
 if(!show&&!p)return null
 return <Section name={p?'Tapered head tube':'Hole saw'}>
  {show&&pats.map(p=><React.Fragment key={p.end}>{p.setups.map((s,i)=><React.Fragment key={i}>
    <Stat label={p.end+' · '+passName(p,i)} n={sawSize(p,s)} u=""/>
    {sawRange(s)&&<small>{sawRange(s)}</small>}
  </React.Fragment>)}</React.Fragment>)}
  {p&&t&&<>
   <Select label="Saw selection" value={saws.mode} set={mode=>set({...saws,mode:mode as Saws['mode']})} options={[
    ['metric','Midpoint ↓ whole mm'],['inch','Midpoint ↓ 1/16 inch'],['rack','My measured saws'],['midpoint','Exact midpoint · trial'],['minimum','Smallest contact · trial']]}/>
   {saws.mode==='rack'&&<SawRack value={saws} set={set}/>}
   <Stat label="Target midpoint" n={fmt(t.midpoint,2)+' mm'} u=""/>
   <Stat label="Upper / lower OD" n={fmt(t.upper,2)+' / '+fmt(t.lower,2)+' mm'} u=""/>
   {t.reason?<Hint warning>{t.reason}</Hint>:<>
     <Stat label="Roughing saw" n={sawSize(p,p.setups[0])} u=""/>
     <Stat label="Axis setback included" n={fmt(t.backoff,2)+' mm'} u=""/>
     {changedTilt(p,p.setups[0])&&<Hint warning>The centerline angle points the free end {t.nominalRise?'up':'down'}. For this taper, set the free end <b>{t.nominalRise?'down':'up'}</b>.</Hint>}
     <FileMap p={p}/>
     <Stat label={'Peak near '+filePeaks(t.fileClock)} n={fmt(t.maxFile,2)+' mm'} u=""/>
     <small>Some handfile cleanup required. The saw angle follows the two contact edges. Setback is already included in the axis position. Trace the finished wrap and check a test cut.</small>
   </>}
  </>}
  {!p&&pats.some(p=>p.setups.some(s=>s.shaped))&&<Hint warning>Use the contour for this shaped joint. Check fit against the actual part.</Hint>}
 </Section>
}
