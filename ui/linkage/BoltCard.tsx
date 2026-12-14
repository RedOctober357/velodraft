import React,{useState} from 'react'
import {Check,ChevronRight,PenTool} from 'lucide-react'
import {Button,Segment,Hint} from '../Controls'
import {parseField} from '../math'
import {Bolt,Plan,ThreadFit,Trial,dimension,mmText,failedThread} from './axles'

type Key=keyof Bolt
type Field=[Key,string,number,number]
const head:Field[]=[['diameter','Shank OD',1,80],['headOd','Head OD',1,180],['headHeight','Head height',.1,120]]
const shaft:Field[]=[['length','Length to tip',.1,800],['start','First usable thread',0,800],['end','Last usable thread',.1,800]]
const nut:Field[]=[['nutOd','Receiver OD',1,180],['nutHeight','Receiver height',.1,180],['inset','Thread inset',0,180],
 ['depth','Usable depth',.01,180],['bottom','Blind floor',.01,180],['target','Overlap target',.001,180]]
const fields=[...head,...shaft,...nut]
export function readBolt(strings:Record<Key,string>){
 const b={} as Bolt
 const issues:string[]=[]
 for(const [k,label,min,max] of fields){
   const n=parseField(strings[k])
   if(!strings[k].trim()&&(k==='bottom'||k==='target')){b[k]=null;continue}
   if(!Number.isFinite(n)||n<min||n>max)issues.push(label+' needs '+min+' to '+max+' mm.')
   b[k]=n
 }
 if(b.headOd<=b.diameter||b.nutOd<=b.diameter)issues.push('The head and receiver must be wider than the shank.')
 if(b.start>=b.end||b.end>b.length)issues.push('Check the first and last thread positions against length to tip.')
 if(b.bottom!=null&&b.nutHeight-b.bottom<=1e-7)issues.push('Leave a positive wall thickness behind the blind floor, or clear the depth for an open nut.')
 if(b.inset+b.depth>(b.bottom??b.nutHeight)+1e-7)issues.push('The thread inset plus usable depth exceeds the receiver.')
 return {b,issues}
}
type Edit={plan:Plan,update:(v:Partial<Trial>)=>void}
function BoltForm({plan,apply,cancel}:{plan:Plan,apply:(b:Bolt)=>void,cancel:()=>void}){
 const initial=plan.spec.bolt
 const [strings,put]=useState(()=>Object.fromEntries(fields.map(([k])=>[k,String(initial?.[k]??'')])) as Record<Key,string>)
 const {b,issues}=readBolt(strings)
 const [tried,checked]=useState(false)
 const group=(list:Field[])=>list.map(([key,name])=>
    <label key={key}><span>{name}</span>
     <div className="well"><input aria-label={name} value={strings[key]} type="text" inputMode="decimal" autoComplete="off"
       placeholder={key==='bottom'?'Open':key==='target'?'Optional':'mm'}
       onFocus={e=>e.target.select()} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation()}}}
       onChange={e=>put({...strings,[key]:e.target.value})}/><small>mm</small></div></label>)
 return <div className="axleEntry">
   <h3>Bolt and external receiver</h3>
   <p>Measure from under the head along the bolt. Use the start and end of the usable threads. The overall length stamped on a part may use another datum.</p>
   <div className="axleFields">{group(head)}{group(shaft)}</div>
   <h4>Receiver at the opposite face</h4>
   <p>Measure the inset to the first usable thread, then the usable thread depth. For a closed receiver also measure the distance from its face to the blind floor. Leave it blank for an open nut.</p>
   <div className="axleFields">{group(nut)}</div>
   {tried&&issues.length>0&&<Hint warning>{issues[0]}</Hint>}
   <div className="rpSpread">
     <small>Use your own overlap target. Omitting it leaves the overlap unchecked.</small>
     <div className="axleActions">
       <Button onClick={cancel}>Cancel</Button>
       <Button kind="primary" icon={Check} onClick={()=>{checked(true);if(!issues.length)apply(b)}}>Compare bolt</Button>
     </div>
   </div>
 </div>
}

// Compare the two *usable* intervals along the assembled bolt. The lower
// ruler is cropped to the thread region to keep a small overlap legible.
function Threads({b,grip,f}:{b:Bolt,grip:number,f:ThreadFit}){
 const from=Math.max(0,Math.min(b.start,grip)-2),to=Math.max(b.length,grip+b.nutHeight)+1.5
 const x=(v:number)=>109+(v-from)*448/(to-from)
 const near=grip+b.inset,far=near+b.depth
 const overlap=Math.max(b.start,near)
 return <div className="axleThreads">
   <svg viewBox="0 0 620 143" role="img" aria-label={'Usable thread overlap '+dimension(f.overlap)+' at '+dimension(grip)+' grip'}>
     <defs><pattern id="axleHatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
       <path d="M0 0V5" stroke="white" opacity=".64" strokeWidth="1.9"/>
     </pattern></defs>
     <text x="10" y="17" fontWeight="600" fill="#3a5269">Thread region</text>
     <text x="109" y="17">{mmText(from)} mm</text>
     <text x="557" y="17" textAnchor="end">{mmText(to)} mm</text>
     <path d="M109 27H557" stroke="#9aaec1"/>
     {Array.from({length:21},(_,i)=><path key={i} d={`M${109+22.4*i} 27v-${i%5===0?6:3}`} stroke="#9aaec1"/>)}
     <rect x="109" width={x(b.length)-109} y="41" height="17" rx="2" fill="#d0dce9"/>
     <rect x={x(grip)} y="72" width={x(grip+b.nutHeight)-x(grip)} height="17" rx="2" fill="#e1deeb"/>
     {[[41,b.start,b.end],[72,near,far]].map(([y,a,z],i)=><g key={y}>
       <rect x={x(a)} y={y} width={x(z)-x(a)} height="17" fill={i?'#8066a5':'#3c638f'}/>
       <rect x={x(a)} y={y} width={x(z)-x(a)} height="17" fill="url(#axleHatch)"/>
     </g>)}
     {f.overlap>0&&<rect x={x(overlap)} y="103" width={x(overlap+f.overlap)-x(overlap)} height="14" rx="1" fill={failedThread(f)?'#bf481f':'#137669'}/>}
     <g fill="#29435c" fontWeight="600"><text x="10" y="54">Bolt</text><text x="10" y="85">Receiver</text><text x="10" y="115">Shared</text></g>
     <text x="610" y="54" textAnchor="end">{mmText(b.end-b.start)}</text>
     <text x="610" y="85" textAnchor="end">{mmText(b.depth)}</text>
     <text x="610" y="115" textAnchor="end" fontWeight="700">{mmText(f.overlap)}</text>
     <path d={`M${x(grip)} 31V121`} stroke="#516679" strokeDasharray="3 3"/>
     {b.bottom!=null&&<path d={`M${x(grip+b.bottom)} 65V94`} stroke="#bd4523" strokeWidth="2"/>}
     <text x="109" y="136">Seat at {dimension(grip)} from under the head</text>
     <text x="557" y="136" textAnchor="end">{b.bottom==null?'Open receiver':'Red mark · blind floor'}</text>
   </svg>
 </div>
}
export function BoltCard({plan,update}:Edit){
 const b=plan.spec.bolt
 const [editing,set]=useState(false)
 const [side,choose]=useState('0')
 const path=plan.paths[Number(side)]??plan.paths[0]
 const [use,which]=useState('design')
 const different=path.measuredGrip!=null&&Math.abs(path.measuredGrip-path.grip)>1e-7
 const actual=use==='measured'&&different
 const grip=actual?path.measuredGrip!:path.grip
 const f=actual?path.measuredFit:path.fit
 if(editing)return <div className="motionPaper"><BoltForm plan={plan} cancel={()=>set(false)} apply={bolt=>{update({bolt});set(false)}}/></div>
 return <div className="motionPaper axBolt">
  <div className="rpSpread"><h3>{b?'Thread overlap':'Compare a bolt'}</h3>
   <div className="axleActions">
    {b&&<button className="rpLink" onClick={()=>update({bolt:null})}>Remove bolt</button>}
    <Button onClick={()=>set(true)} icon={b?PenTool:ChevronRight}>{b?'Edit bolt':'Enter dimensions'}</Button>
   </div>
  </div>
  {!b||!f?<p>Check a measured through bolt and an external nut or cap. Grip is the distance between the underside of the head and the receiver face. Threaded bosses, collets and trunnions need their own checks.</p>:<>
    <div className="rpSpread axBoltChoice">
      {plan.split?<Segment value={side} onChange={choose} label="Bolt to compare" options={[[ '0','Drive bolt'],['1','Non-drive bolt']]}/>:<b>Head on {path.head>0?'drive':'non-drive'}</b>}
      {different&&<Segment value={use} onChange={which} label="Stack for overlap" options={[[ 'design','Drawing'],['measured','Measured']]}/>}
    </div>
    <div className="axBoltRead">
     <Threads b={b} grip={grip} f={f}/>
     <dl>
      <dt>Grip</dt><dd>{dimension(grip)}</dd>
      <dt>Thread overlap</dt><dd className={f.overlap<=0?'flagged':''}>{dimension(f.overlap)}</dd>
      <dt>Overlap target</dt><dd className={f.targetMargin!=null&&f.targetMargin< -1e-7?'flagged':''}>{b.target?dimension(b.target):'Unset'}</dd>
      <dt>{f.shoulderRoom< -1e-7?'Shoulder conflict':'Shoulder room'}</dt><dd className={f.shoulderRoom< -1e-7?'flagged':''}>{dimension(Math.abs(f.shoulderRoom))}</dd>
      {f.bottomRoom!=null?<><dt>{f.bottomRoom< -1e-7?'Past blind floor':'To blind floor'}</dt><dd className={f.bottomRoom<=1e-7?'flagged':''}>{dimension(Math.abs(f.bottomRoom))}</dd></>:
         <><dt>{f.tail>1e-7?'Exposed tip':'Tip inset'}</dt><dd>{dimension(Math.abs(f.tail))}</dd></>}
     </dl>
    </div>
    <small>Hatching marks usable thread. Shoulder room is the distance from the start of bolt threads to the first receiver thread. {actual?'The measured stack assumes closed contacts. ':''}Check pitch, fit and loads independently.</small>
  </>}
 </div>
}
