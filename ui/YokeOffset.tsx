import React from 'react'
import {NumberBox,Switch} from './Controls'
import {useV} from './studio'
import {installedPart,type RearPart} from './rearPartsData'
import {yokeDims,offsetForShell} from './hardwareFit'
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
 const ref=p?.bbReferenceOd??g.yokeReferenceOd
 const suggest=ref>0?offsetForShell(d.tubes.bb.h,ref):0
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
     {suggest!==0&&x+suggest>0&&Math.abs(f-suggest)>1e-7&&<button type="button" className="textlink"
       title="Apply the shell radius difference to this end." onClick={()=>move(suggest)}>Use {suggest>0?'+':''}{read(suggest,unit==='in'?4:3)}</button>}
   </div>}
 </div>
}

// One switch controls both arms. Manual F values remain exact until the next
// OD edit. Re-enabling recomputes from the datum in the same undo operation.
export function YokeTracking({atShell=false}:{atShell?:boolean}){
 const v=useV(),d=v.doc.design,g=d.g,{unit}=v.prefs
 if(!g.yoke||d.linkage)return null
 const read=(n:number)=>compactU(n,unit,unit==='in'?4:3)
 const signed=(n:number)=>(n>0?'+':'')+read(n)
 const ref=g.yokeReferenceOd,od=d.tubes.bb.h,expected=offsetForShell(od,ref)
 const both=g.yokeSplit&&!g.yokeDs,auto=g.yokeFollowBb
 const mismatch=ref>0&&(Math.abs(g.yokeOffset-expected)>1e-7||both&&Math.abs(g.leftYokeOffset-expected)>1e-7)
 const locked=!!v.doc.setups?.locked
 const offsets=signed(g.yokeOffset)+(both?' / '+signed(g.leftYokeOffset):'')
 return <div className="yoTrack" data-auto={!!auto}>
   <Switch label="Follow BB OD" value={auto} set={yokeFollowBb=>v.geo({yokeFollowBb})} disabled={locked}/>
   {atShell&&<div className="yoDistance"><span>Yoke F{both?' · D / L':''}</span><b>{offsets} {unit}</b></div>}
   <small>{!auto?'Offset stays fixed when shell OD changes.':ref>0?
    <>({read(od)} − {read(ref)}) ÷ 2 = <b>{signed(expected)} {unit}</b>{mismatch&&<> · Next OD change replaces the saved F.</>}</>:
    'Adds half the change in diameter to F. Verify the BB miter.'}</small>
 </div>
}
