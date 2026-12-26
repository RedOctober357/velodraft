import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Check,ExternalLink,Search} from 'lucide-react'
import {Button,Hint,ModalBox,Segment,Select} from './Controls'
import {series,type Doc,type Scene,type Preset} from './types'
import {useV} from './studio'
import {rpc,solveDesign,errorText} from './bridge'
import {compact,fmt,signed} from './math'
import {StemArt} from './StemArt'
import {libraryRows,type LibraryRow} from './presets'
import {transferPart} from './hardwareShelf'
import {applyComponent} from './customParts'
import {selectedPart} from './partData'
import './stemFit.css'

const presets=series('stem')
const catalog=new Map(presets.map(p=>[p.id,p]))
const preset=(r?:LibraryRow)=>catalog.get(r?.patch?.choices?.stem||'')
const family=(r:LibraryRow)=>{
 if(r.type==='custom')return 'My presets'
 if(r.type==='installed')return 'Local components'
 const group=preset(r)?.group
 return group?.startsWith('ENVE IN-Route')?'ENVE IN-Route':group||'Other'
}
const high=(row?:Preset)=>row?.source==='enveHigh'
const length=(r:LibraryRow)=>preset(r)?.g?.stem??r.patch?.g?.stem
const nearest=(rows:LibraryRow[],size:number)=>rows.reduce((a,b)=>
 Math.abs((length(b)??Infinity)-size)<Math.abs((length(a)??Infinity)-size)?b:a,rows[0])

function FitDrawing({scene}:{scene:Scene}){
 const {g}=scene.doc.design,{m,p}=scene.s
 const x=m.stemFitReach,y=m.stemFitStack,head=g.headAngle
 const right=Math.max(98,x+33),top=Math.max(68,y+33,g.collar+18),bottom=Math.max(19,25-y)
 const left=Math.min(-37,x-40,-g.collarDia/2-9)
 const width=right-left+10,height=top+bottom+22
 const textSize=Math.max(6.7,Math.min(12,Math.max(width/30,height/17)))
 return <svg role="img" aria-label="Bar center in steerer coordinates" viewBox={`${left} ${-top-13} ${width} ${height}`}>
   <g transform={`scale(1 -1) rotate(${head-90}) translate(${-p.stemFoot.x} ${-p.stemFoot.y})`}>
    <g transform={`translate(${p.stemFoot.x} ${p.stemFoot.y}) rotate(${90-head})`}>
     <rect x={-g.steerer/2} y="-15" width={g.steerer} height={g.collar+15} fill="#b6c4d1"/>
     <rect x={-g.collarDia/2} width={g.collarDia} height={g.collar} rx="3" fill={scene.doc.style.bar}/>
    </g>
    <StemArt scene={scene}/>
   </g>
   <g fill="none" stroke="var(--blue)" strokeWidth=".73">
    <path d={`M0 16 V${-top} M${left+5} 0 H${right+4} M${x} ${Math.max(-y,0)+4} V${-top} M${x-5} ${-y} H${right+4}`} strokeDasharray="2.4 2.2"/>
    <path d={`M0 ${-top+2} H${x} m-3 -2 l3 2 -3 2 M3 ${-top} l-3 2 3 2 M${right} 0 V${-y}`}/>
    <circle cx={x} cy={-y} r="2.3" fill="white"/>
   </g>
   <g fontSize={textSize} fill="var(--blue)" fontWeight="600" textAnchor="middle">
    <text x={x/2} y={-top-3}>{fmt(x)} reach</text>
    <text x={right-12} y={bottom-3}>{fmt(y)} stack</text>
   </g>
   <text x="0" y={bottom+4} fill="var(--muted)" fontSize={textSize*.93} textAnchor="middle">Stem base</text>
 </svg>
}

export function StemFit(){
 const v=useV(),{doc,parts,prefs}=v
 const all=useMemo(()=>libraryRows(parts,prefs).filter(r=>r.target==='stem'||r.part?.category==='STEM'||r.type==='custom'&&r.category==='Stem'),[parts,prefs.parts])
 const groups=Array.from(new Set(all.map(family)))
 const current=selectedPart(doc,'stem')
 const installed=doc.hardware.installed?.STEM
 // An edited catalog id may remain as provenance when a saved set of
 // dimensions is applied. Reopen on the matching saved dimensions.
 const saved=(!current.part||current.changed)?all.find(r=>{
   const g=r.component?.patch?.g??r.patch?.g
   return r.type==='custom'&&g?.stem!=null&&Object.entries(g).every(([k,n])=>v.g[k as keyof typeof v.g]===n)
 }):undefined
 const initial=saved||(installed?all.find(r=>r.part?.name===installed):undefined)
   ||all.find(r=>r.target==='stem'&&preset(r)?.id===current.id)
   ||nearest(all.filter(r=>r.target==='stem'&&r.patch&&preset(r)?.g?.stemClamp===v.g.barClamp),v.g.stem)||all[0]
 const [key,pick]=useState(initial.key),[query,search]=useState('')
 const selected=all.find(r=>r.key===key)??initial,part=preset(selected)
 const group=family(selected),enve=group==='ENVE IN-Route',isHigh=high(part)
 const labeled=selected.type!=='catalog'
 const sizes=all.filter(r=>family(r)===group&&(!enve||high(preset(r))===isHigh))
 const visible=sizes.filter(r=>r.label.toLowerCase().includes(query.trim().toLowerCase()))
 const active=visible.includes(selected)?selected:visible[0]
 const list=useRef<HTMLDivElement>(null)
 const choose=(name:string,rise=false)=>{
   const rows=all.filter(r=>family(r)===name&&(name!=='ENVE IN-Route'||high(preset(r))===rise))
   const item=nearest(rows,length(active||selected)??v.g.stem)
   if(item){search('');pick(item.key)}
 }
 const [result,set]=useState<{key:string,base:Doc,scene?:Scene,error?:string}>()
 useEffect(()=>{
   list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'})
   if(!active)return
   let live=true
   const timer=window.setTimeout(async()=>{
    try{
     let preview:Doc
     if(active.part)preview=await rpc<Doc>('component',{doc,category:active.part.category,file:active.part.file})
     else if(active.component)preview=await applyComponent(doc,active.component,rpc)
     else preview=await transferPart(doc,active.category,active.patch)
     if(!live)return
     const s=await solveDesign(preview)
     if(live)set({key:active.key,base:doc,scene:{doc:preview,s}})
    }catch(e){if(live)set({key:active.key,base:doc,error:errorText(e)})}
   },active.part?90:0)
   return ()=>{live=false;window.clearTimeout(timer)}
 },[active,doc])
 const ready=active&&result?.key===active.key&&result.base===doc?result:undefined
 const next=ready?.scene,m=next?.s.m,g=next?.doc.design.g
 const source=(key:string)=>rpc('openReference',{key}).catch(v.problem)
 const frameMoves=['hands','bar','triangle'].includes(v.g.frontMode)
 const ref=isHigh?'enveHighTable':part?.source
 return <ModalBox title="Compare stems" extra="stemDialog" tag="Cockpit  /  Compare on this bike" foot={<>
   {ref&&<Button kind="quiet" icon={ExternalLink} onClick={()=>source(ref)}>{enve?'Size table':'Part details'}</Button>}
   <span className="grow"/><Button onClick={v.dismiss}>Cancel</Button>
   <Button kind="primary" icon={Check} disabled={!next} onClick={async()=>{if(next&&active&&await v.commit(next)){v.dismiss();v.say('Applied '+active.label+'. Undo restores the previous stem.','ok')}}}>Apply stem</Button>
 </>}>
  <div className="pad stemChooser">
   <div className="stemSizes">
    <Select label="Stem family" value={group} set={name=>choose(name)} options={groups.map(name=>[name,`${name} · ${all.filter(r=>family(r)===name).length}`])}/>
    {enve&&<Segment label="ENVE model" value={isHigh?'high':'aero'} options={[['aero','Aero Road · −7°'],['high','High Rise · +12°']]} onChange={k=>choose(group,k==='high')}/>}
    {labeled&&<label className="stemFind"><Search size={15}/><input aria-label="Filter stems" value={query} onChange={e=>search(e.target.value)} placeholder="Filter stems"/></label>}
    <div className={'sizeList'+(labeled?' stemNames':'')} ref={list}>
     {!labeled&&<div><span>Length</span><span>{enve?'Reach':'Angle'}</span><span>{enve?'Stack':'Clamp'}</span><span>Mass</span></div>}
     {visible.map(row=>{
      const spec=preset(row)
      return <button key={row.key} aria-pressed={active===row} aria-label={row.label} onClick={()=>pick(row.key)}>
       {labeled||!spec?.g?<b>{row.label}</b>:<>
        <b>{spec.g.stem} mm</b><span>{enve?fmt(spec.g.stemReach!):compact(spec.g.stemAngle!)+'°'}</span>
        <span>{enve?fmt(spec.g.stemStack!):'Ø'+compact(spec.g.stemClamp!)}</span><span>{spec.grams?spec.grams+' g':'—'}</span>
       </>}
      </button>
     })}
     {!visible.length&&<p>No matching stems. Try a shorter name.</p>}
    </div>
    <p>Reach runs across the steerer. Stack runs up from the stem base. Both locate the bar center in mm.</p>
    <p className="stemCurrent"><b>On this bike</b><br/>{saved?.label||installed||current.label}<br/>{fmt(v.m.stemFitReach)} reach · {fmt(v.m.stemFitStack)} stack · Ø{compact(v.g.stemClamp)} mm</p>
   </div>
   <div className="stemCompare">
    <div className="stemTrial">
     <strong>{active?.label||'Select a stem'}</strong>
     {next&&<FitDrawing scene={next}/>}
     {ready?.error&&<Hint warning>{ready.error}</Hint>}
    </div>
    {m&&<div className="stemChange" aria-live="polite">
     <strong>Change from the current bike</strong>
     {[['barX','Bar X · forward'],['barY','Bar height'],['steererLength','Steerer']].map(([id,label])=><div key={id}><small>{label}</small><b>{signed(m[id]-v.m[id])} mm</b></div>)}
    </div>}
    {frameMoves&&<Hint warning>Fit drives this frame. Check the new head tube and frame reach before applying.</Hint>}
    {g&&Math.abs(v.g.barClamp-g.stemClamp)>.05&&<Hint warning>The current bar has a {compact(v.g.barClamp)} mm clamp. Select a {compact(g.stemClamp)} mm bar to match this stem.</Hint>}
    {enve&&!isHigh&&v.g.spacers>40&&<Hint warning>ENVE lists a 40 mm maximum spacer height for the Aero Road. This bike has {compact(v.g.spacers)} mm.</Hint>}
    {enve&&!isHigh&&Math.abs(v.g.steerer-28.6)>.1&&<Hint warning>Check the steerer. The Aero Road requires a 1⅛ inch upper steerer.</Hint>}
    {doc.design.weights?.stem!=null&&<Hint warning>Your entered stem weight overrides the table until cleared in Weight.</Hint>}
    {g&&<p>Ø{compact(g.stemClamp)} bar · {compact(g.stemFace)} mm face · {compact(g.collar)} mm steerer clamp. {isHigh?'The clamp height is a family reference. Measure the High Rise before cutting.':g.stemReach>0?'Uses the bar center dimensions.':'Bar center calculated from length, angle and clamp dimensions.'}</p>}
    {active?.part&&<Hint>Local stems keep the current bar clamp diameter and face width. Verify both on the actual stem.</Hint>}
    {next?.doc.sourceWarnings?.filter(t=>!doc.sourceWarnings.includes(t)).map(t=><Hint key={t} warning>{t}</Hint>)}
    {enve&&<button className="textlink" onClick={()=>source('enveClamps')}>ENVE clamp dimensions <ExternalLink size={13}/></button>}
   </div>
  </div>
 </ModalBox>
}
