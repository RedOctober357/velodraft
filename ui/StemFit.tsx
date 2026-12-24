import React,{useEffect,useState} from 'react'
import {Check,ExternalLink} from 'lucide-react'
import {Button,Hint,ModalBox,Segment} from './Controls'
import {series,type Doc,type Scene} from './types'
import {useV} from './studio'
import {rpc,solveDesign,errorText} from './bridge'
import {compact,fmt,signed} from './math'
import {StemArt} from './StemArt'
import './stemFit.css'

const rows=series('stem').filter(s=>s.id.startsWith('enve-'))
export function StemFit(){
 const v=useV(),current=rows.find(q=>q.id===v.doc.hardware.choices?.stem)
 const [family,setFamily]=useState(current?.source==='enveHigh'?'high':'aero')
 const [size,pick]=useState(current?.g?.stem??100)
 const part=rows.find(q=>q.id===`enve-${family}-${size}`)!,g=part.g!
 const [result,set]=useState<{id:string,base:Doc,scene?:Scene,error?:string}>()
 useEffect(()=>{
    let live=true
    const id=part.id,base=v.doc
    rpc<Doc>('update',{doc:base,patch:{choices:{stem:id}}}).then(async doc=>{
       const s=await solveDesign(doc)
       if(live)set({id,base,scene:{doc,s}})
    }).catch(e=>{if(live)set({id,base,error:errorText(e)})})
    return ()=>{live=false}
 },[part.id,v.doc])
 const ready=result?.id===part.id&&result?.base===v.doc?result:undefined
 const next=ready?.scene,m=next?.s.m
 const high=family==='high'
 const source=(key:string)=>rpc('openReference',{key}).catch(v.problem)
 const frameMoves=['hands','bar','triangle'].includes(v.g.frontMode)
 return <ModalBox title="ENVE IN-Route stems" extra="stemDialog" tag="Cockpit  /  Compare on this bike" foot={<>
   <Button kind="quiet" icon={ExternalLink} onClick={()=>source(high?'enveHighTable':'enveAero')}>Size table</Button>
   <span className="grow"/><Button onClick={v.dismiss}>Cancel</Button>
   <Button kind="primary" icon={Check} disabled={!next} onClick={()=>{if(next){v.commit(next);v.dismiss();v.say('Applied '+part.title+'. Undo restores the previous stem.','ok')}}}>Apply stem</Button>
 </>}>
  <div className="pad stemChooser">
   <div className="stemSizes">
    <Segment label="ENVE model" value={family} options={[['aero','Aero Road · −7°'],['high','High Rise · +12°']]} onChange={setFamily}/>
    <div className="sizeList">
     <div><span>Length</span><span>Reach</span><span>Stack</span><span>Mass</span></div>
     {rows.filter(s=>s.id.startsWith('enve-'+family+'-')).map(s=><button key={s.id} aria-pressed={part===s} aria-label={s.title} onClick={()=>pick(s.g!.stem!)}>
      <b>{s.g!.stem} mm</b><span>{fmt(s.g!.stemReach!)}</span><span>{fmt(s.g!.stemStack!)}</span><span>{s.grams} g</span>
     </button>)}
    </div>
    <p>Reach is measured across the steerer. Stack runs up the steerer from the bottom of the stem. Both locate the bar center in mm.</p>
   </div>
   <div className="stemCompare">
    <div className="stemTrial">
     <strong>{part.title}</strong>
     {next&&<svg role="img" aria-label="Bar center in steerer coordinates" viewBox="-53 -90 225 131">
      <g transform={`scale(1 -1) rotate(${v.g.headAngle-90}) translate(${-next.s.p.stemFoot.x} ${-next.s.p.stemFoot.y})`}>
        <g transform={`translate(${next.s.p.stemFoot.x} ${next.s.p.stemFoot.y}) rotate(${90-v.g.headAngle})`}>
         <rect x="-14.3" y="-15" width="28.6" height={g.collar!+15} fill="#c3ced7"/>
         <rect x={-g.collarDia!/2} y="0" width={g.collarDia} height={g.collar} rx="3" fill={v.doc.style.bar}/>
        </g>
        <StemArt scene={next}/>
      </g>
      <g fill="none" stroke="var(--blue)" strokeWidth=".73">
       <path d={`M0 16 V-78 M-29 0 H160 M${g.stemReach} 5 V-78 M${g.stemReach!-5} ${-g.stemStack!} H160`} strokeDasharray="2.4 2.2"/>
       <path d={`M0 -76 H${g.stemReach} m-3 -2 l3 2 -3 2 M3 -78 l-3 2 3 2 M155 0 V${-g.stemStack!}`}/>
       <circle cx={g.stemReach} cy={-g.stemStack!} r="2.3" fill="white"/>
      </g>
      <g fontSize="7.2" fill="var(--blue)" fontWeight="600" textAnchor="middle">
       <text x={g.stemReach!/2} y="-80">{fmt(g.stemReach!)} reach</text>
       <text x="147" y="13">{fmt(g.stemStack!)}</text><text x="147" y="21">stack</text>
      </g>
      <text x="0" y="25" fill="var(--muted)" fontSize="6.8" textAnchor="middle">Stem base</text>
     </svg>}
     {ready?.error&&<Hint warning>{ready.error}</Hint>}
    </div>
    {m&&<div className="stemChange" aria-live="polite">
     <strong>Change from the current bike</strong>
     {[['barX','Bar X · forward'],['barY','Bar height'],['steererLength','Steerer']].map(([id,label])=><div key={id}><small>{label}</small><b>{signed(m[id]-v.m[id])} mm</b></div>)}
    </div>}
    {frameMoves&&<Hint warning>Fit drives this frame. Check the new head tube and frame reach before applying.</Hint>}
    {Math.abs(v.g.barClamp-31.8)>.05&&<Hint warning>The current bar has a {compact(v.g.barClamp)} mm clamp. Select a 31.8 mm bar to match this stem.</Hint>}
    {!high&&v.g.spacers>40&&<Hint warning>ENVE lists a 40 mm maximum spacer height for the Aero Road. This bike has {compact(v.g.spacers)} mm.</Hint>}
    {!high&&Math.abs(v.g.steerer-28.6)>.1&&<Hint warning>Check the steerer. The Aero Road requires a 1⅛ inch upper steerer.</Hint>}
    {v.doc.design.weights?.stem!=null&&<Hint warning>Your entered stem weight overrides the table until cleared in Weight.</Hint>}
    <p>Ø31.8 bar · 42 mm face · 39.5 mm steerer clamp. {high?'The clamp height is a family reference. Measure the High Rise before cutting.':'Verify your cover and spacers.'}</p>
    <button className="textlink" onClick={()=>source('enveClamps')}>ENVE clamp dimensions <ExternalLink size={13}/></button>
   </div>
  </div>
 </ModalBox>
}
