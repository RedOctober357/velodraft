import React from 'react'
import {NumberBox} from './Controls'
import {useV} from './studio'
import {builtin,installedPart,type RearPart} from './rearPartsData'
import {yokeDims} from './hardwareFit'
import {compactU,compact} from './math'
import type {Design} from './types'

type Props={design:Design,id:string,part?:RearPart,preview?:boolean,set?:(f:number)=>void,brief?:boolean}

// F is an absolute placement dimension along the yoke axis. It is never
// applied to the BB tube or to the separate lateral dimension Z.
export function YokeOffset({design:d,id,part,preview,set,brief}:Props){
 const v=useV(),g=d.g,{unit,digits}=v.prefs
 const p=part??installedPart(v.doc,'yoke')
 const left=id==='csL'&&g.yokeSplit,split=g.yokeSplit&&!g.yokeDs
 const {x,f,length}=yokeDims(g,id)
 const move=(value:number)=>set?set(value):v.geo(left?{leftYokeOffset:value}:{yokeOffset:value})
 const j=d.stayJoints?.find(q=>q.id===id&&q.end==='B')
 const to=j?.datum==='cut'?'cut':j?.kind==='socket'?'mouth':j||p?.id.startsWith('strato-')?'shoulder':'point'
 const label=split&&!set?(left?'Non-drive':'Drive')+' BB offset (F)':'BB offset (F)'
 const t47Id=p?.id.startsWith('strato-')?p.id.replace(/-(bsa|imported)$/,'-t47'):undefined
 const t47=t47Id?builtin.yoke.find(row=>row.id===t47Id)?.bbOffset:undefined
 const suggest=!!t47&&(p?.shell==='T47'||g.bbStandard.includes('T47')||!p?.shell&&d.tubes.bb.h>=49)
 const rigid=p?.sidewinder&&p.shellOD
 const read=(mm:number,places=digits)=>compactU(mm,unit,places)+' '+unit
 const locked=!!v.doc.setups?.locked
 const meaning='Positive moves toward the rear axle. Negative moves toward the BB. X stays fixed.'
 const exact='X '+compact(x,5)+' mm + F ('+compact(f,5)+' mm) = '+compact(length,5)+' mm along the '+((left?g.leftYokeFixed:g.yokeFixed)?'yoke':'stay')+' axis.'
 return <div className="yokeOffset" data-offset-side={left?'left':split||g.yokeDs?'drive':'both'}>
   {preview?<div className="yoDistance"><span>{label}</span><b>{f>0?'+':''}{read(f)}</b></div>
    :<NumberBox label={label} help={meaning} v={f} min={Math.max(-1000,-x+.001)} max={1000} disabled={locked} step={unit==='in'?.254:.1} set={move}/>}
   {!brief&&!preview&&<small>{rigid?'Stock BB miter uses zero. Check any change in Hardware fit.':'+ toward rear axle · − toward BB'}</small>}
   {(!brief||preview)&&<div title={exact} className="yoDistance"><span>BB to {to} · X + F</span><b>{read(length)}</b></div>}
   {!preview&&!brief&&!locked&&<div className="yoButtons">
     {Math.abs(f)>1e-7&&x>0&&<button type="button" className="textlink" onClick={()=>move(0)}>Zero offset</button>}
     {suggest&&Math.abs(f-t47)>1e-7&&<button type="button" className="textlink"
       title="Set this offset once. Keeps the selected yoke and shell." onClick={()=>move(t47)}>T47 · +{read(t47,2)}</button>}
   </div>}
 </div>
}
