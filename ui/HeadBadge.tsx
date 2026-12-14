import React,{useRef,useState} from 'react'
import {ImagePlus,RefreshCw,Trash2,Box,AlignVerticalJustifyCenter} from 'lucide-react'
import {useV} from './studio'
import {Button,NumberBox,Hint,Segment,IconButton} from './Controls'
import {Logo,hasBadge} from './Decal'
import {badgePosition} from './Badge'
import {clamp,compact} from './math'
import {tubePaint} from './paint'
import {errorText} from './bridge'

import {readLocalArt} from './localArt'

export function HeadBadge(){
 const v=useV(),{doc,s}=v,k=doc.style,t=s.tubes.ht
 const file=useRef<HTMLInputElement>(null)
 const [error,report]=useState(''),[busy,lock]=useState(false)
 const art=k.badgeArt,visible=hasBadge(k),photo=art&&'png' in art
 const {r,w,h,z,clipped}=badgePosition(t,k)
 const ratio=art?art.view[2]/art.view[3]:1
 const auto=(aspect:number)=>clamp(Math.round(Math.min(42,t.length*.62,1.45*r/aspect)*10)/10,.1,200)
 const upload=async(f:File)=>{
   report('');lock(true)
   try{
     const badgeArt=await readLocalArt(f)
     const size='fileHeight' in badgeArt?badgeArt.fileHeight:undefined
     await v.patch({style:{badgeArt,badgeMode:'original',badgeHeight:size??auto(badgeArt.view[2]/badgeArt.view[3])}},true,doc)
     v.setModel('bike')
   }catch(e){report(errorText(e))}
   finally{lock(false)}
 }
 const set=(values:Partial<typeof k>)=>v.paint(values)
 const span=Math.max(w,h,1)*1.22
 return <>
   <input type="file" ref={file} hidden aria-label="Choose head badge file" accept=".svg,.png,.jpg,.jpeg,.webp,image/svg+xml,image/png,image/jpeg,image/webp" onChange={e=>{
      const f=e.target.files?.[0];e.target.value='';if(f)void upload(f)
   }}/>
   {art&&<div className="badgePlate">
      <svg aria-label="Head badge artwork" style={{background:tubePaint(k,'ht')}} viewBox={`${-span/2} ${-span/2} ${span} ${span}`}>
        <g transform={`scale(1 -1) rotate(${k.badgeAngle})`}><Logo style={k} id="badge-preview" badge/></g>
      </svg>
      <div><b title={art.name}>{art.name}</b><small>Flat artwork</small><small>{compact(w)} × {compact(h)} mm</small></div>
      <IconButton title="Remove head badge" icon={Trash2} onClick={()=>{report('');set({badgeArt:null,badgeMode:'off'})}}/>
   </div>}
   <Button icon={art?RefreshCw:ImagePlus} disabled={busy} onClick={()=>file.current?.click()}>{busy?'Checking badge…':art?'Replace head badge':'Import head badge'}</Button>
   {error&&<div role="alert"><Hint warning>{error}</Hint></div>}
   {!art&&<Hint>Use a transparent PNG, JPEG, WebP or outlined SVG. Try Samples / Crest.svg. Your down tube decal stays in place.</Hint>}
   {art&&<Segment label="Head badge colors" value={k.badgeMode} options={photo?[['off','Hide'],['original','Show']]:[['off','Hide'],['original','SVG colors'],['ink','One color']]} onChange={badgeMode=>set({badgeMode})}/>}
   {visible&&art&&<>
     <Segment label="Badge faces" value={k.badgeFace} options={[['front','Front'],['drive','Drive'],['left','Left']]} onChange={badgeFace=>set({badgeFace})}/>
     <NumberBox label="Badge width" v={w} min={.1*ratio} max={200*ratio} set={x=>set({badgeHeight:clamp(x/ratio,.1,200)})}/>
     <NumberBox label="Badge height" v={h} min={.1} max={200} set={badgeHeight=>set({badgeHeight})}/>
     <div className="decalSize">
      <button className="rpLink" onClick={()=>set({badgeHeight:auto(ratio)})}>Auto size</button>
      {'fileHeight' in art&&art.fileHeight!=null&&<button className="rpLink" onClick={()=>set({badgeHeight:art.fileHeight!})}>File size · {compact(art.fileHeight*ratio)} × {compact(art.fileHeight)} mm</button>}
     </div>
     <NumberBox label="Center from top" v={t.length-z} min={0} max={t.length} set={x=>set({badgeAt:clamp(100*x/t.length,0,100)})}/>
     <NumberBox label="Badge rotation" v={k.badgeAngle} unit="°" min={-180} max={180} set={badgeAngle=>set({badgeAngle})}/>
     <button className="rpLink" onClick={()=>set({badgeAt:50,badgeAngle:0})}><AlignVerticalJustifyCenter size={14}/>Center and straighten</button>
     {clipped&&<Hint warning>Part of the badge may be clipped. Check its height and wrap on the head tube.</Hint>}
     <Button kind="primary" icon={Box} onClick={()=>{v.setSub('badge-view');v.setView('spatial')}}>Inspect badge in 3D</Button>
     <Hint>{k.badgeFace==='front'?'A forward-facing badge appears half visible from the side.':k.badgeFace==='left'?'The left face is hidden in the drive-side drawing.':'On the drive side. Check the edges against both joints.'} Center follows the head tube proportionally.</Hint>
   </>}
 </>
}
