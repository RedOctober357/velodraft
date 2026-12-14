import React,{useRef,useState} from 'react'
import {ImagePlus,Trash2,RefreshCw} from 'lucide-react'
import {rpc,errorText} from './bridge'
import {useV} from './studio'
import {Button,IconButton,Hint,NumberBox,Segment} from './Controls'
import {Decal,hasLogo,Logo} from './Decal'
import {clamp,compact,cos,sin} from './math'
import {sectionAt} from './sections'
import {tubePaint} from './paint'

export function DecalControls(){
 const v=useV(),{doc,s}=v,k=doc.style,art=k.decalArt,show=hasLogo(k)
 const file=useRef<HTMLInputElement>(null)
 const [error,report]=useState(''),[busy,lock]=useState(false)
 const t=s.tubes.dt,center=t.length*k.decalOffset/100
 const tall=sectionAt(t,center).h
 const ratio=art?art.view[2]/art.view[3]:1
 const fits=Math.abs(sin(k.decalAngle))*k.decalHeight*ratio+Math.abs(cos(k.decalAngle))*k.decalHeight<=tall
 const long=(Math.abs(cos(k.decalAngle))*ratio+Math.abs(sin(k.decalAngle)))*k.decalHeight
 const height=(r:number)=>clamp(Math.round(10*Math.min(22,.72*tall,t.length*.66/r))/10,.1,200)
 const upload=async(f:File)=>{
   report('');lock(true)
   try{
     if(f.size>524288)throw Error('Choose an SVG no larger than 512 KB.')
     const decalArt=await rpc<Decal>('import_decal',{name:f.name,text:await f.text()})
     const [, ,w,h]=decalArt.view
     await v.patch({style:{decalArt,decalMode:'original',decalHeight:decalArt.fileHeight??height(w/h)}},true,doc)
     v.setModel('bike')
   }catch(e){report(errorText(e))}
   finally{lock(false)}
 }
 return <>
   <input ref={file} type="file" accept=".svg,image/svg+xml" hidden aria-label="Choose down tube SVG" onChange={e=>{
     const f=e.target.files?.[0];e.target.value='';if(f)void upload(f)
   }}/>
   {art&&<Segment label="Down tube artwork" value={k.decalMode} options={[['text','Text'],['original','SVG colors'],['ink','One color']]} onChange={decalMode=>v.paint({decalMode})}/>}
   {art&&<div className="decalBadge">
     <svg style={{background:tubePaint(k,'dt')}} viewBox={`-${k.decalHeight*ratio*.55} -${k.decalHeight*.55} ${k.decalHeight*ratio*1.1} ${k.decalHeight*1.1}`} aria-label="Decal preview">
       <g transform="scale(1 -1)"><Logo id="preview-decal" style={k}/></g>
     </svg>
     <span title={art.name}>{art.name}</span>
     <IconButton title="Remove SVG" icon={Trash2} onClick={()=>{report('');v.paint({decalArt:null,decalMode:'text'})}}/>
   </div>}
   <Button icon={art?RefreshCw:ImagePlus} disabled={busy} onClick={()=>file.current?.click()}>{busy?'Checking SVG…':art?'Replace SVG':'Import SVG decal'}</Button>
   {error&&<div role="alert"><Hint warning>{error}</Hint></div>}
   {show?<><NumberBox label="Logo width" v={k.decalHeight*ratio} min={.1*ratio} max={200*ratio} set={x=>v.paint({decalHeight:clamp(x/ratio,.1,200)})}/>
    <NumberBox label="Logo height" v={k.decalHeight} min={.1} max={200} set={decalHeight=>v.paint({decalHeight})}/>
    {art?.fileHeight!=null&&<div className="decalSize">
       <button type="button" className="rpLink" disabled={Math.abs(k.decalHeight-art.fileHeight)<.00001}
           onClick={()=>v.paint({decalHeight:art.fileHeight!})}>File size · {compact(art.fileHeight*ratio,2)} × {compact(art.fileHeight,2)} mm</button>
       <button type="button" className="rpLink" onClick={()=>v.paint({decalHeight:height(ratio)})}>Auto size</button>
    </div>}
    <Hint>Width and height scale together. {k.decalMode==='ink'?'Uses the Lettering color. ':''}Saved in this bike and its color illustrations.</Hint>
    {(!fits||long/2>Math.min(center,t.length-center))&&<Hint warning>Some artwork may be clipped. Check size and position on the bike.</Hint>}
   </>:<>
    <label className="fitname"><span>Wordmark</span><input value={k.wordmark} aria-label="Wordmark" onChange={e=>v.paint({wordmark:e.target.value})} maxLength={90}/></label>
    <NumberBox v={k.decalSize} label="Letter size" min={1} max={140} set={decalSize=>v.paint({decalSize})}/>
   </>}
   {!v.g.downPresent&&<Hint warning>Turn on the down tube to see the decal.</Hint>}
   {v.model!=='bike'&&<Button onClick={()=>v.setModel('bike')}>Show color illustration</Button>}
 </>
}
