import React from 'react'
import fontkit from '@pdf-lib/fontkit'
import regular from '@fontsource/inter/files/inter-latin-400-normal.woff'
import heavy from '@fontsource/inter/files/inter-latin-800-normal.woff'
import {sfnt} from './print/fonts'
import type {Scene,Style} from './types'
import {activeIds} from './types'
import {cos,sin,compact} from './math'
import {Logo,hasBadge,hasLogo} from './Decal'
import {sectionAt} from './sections'
import {surfaceCheck,developedPerimeter} from './paintPlan'
import {endNames} from './stock'

const faces=new Map<Uint8Array,ReturnType<typeof fontkit.create>>()
function loadFace(bytes:Uint8Array){
 if(!faces.has(bytes))faces.set(bytes,fontkit.create(sfnt(bytes)))
 return faces.get(bytes)!
}
// Match the illustration to the physical transfer. Outline the actual
// glyphs so another shop does not need to install a matching font.
export function lettering(k:Style,top:boolean){
 const text=top?k.topLabel:k.wordmark
 if(!text.trim()||text.length>90)return
 const face=loadFace(k.decalStyle==='light'?regular:heavy)
 if([...text].some(ch=>!face.hasGlyphForCodePoint(ch.codePointAt(0)!)))return
 const size=top?k.topSize:k.decalSize,sx=top?1:k.decalWidth/100
 if(size<=0||size>140||sx<=0||sx>4)return
 const glyphs=face.layout(text,{liga:false}),scale=size/face.unitsPerEm
 const skew=k.decalStyle==='italic'?Math.tan(11*Math.PI/180):0
 const track=face.unitsPerEm*(k.decalStyle==='spaced'?.38:.13)
 let pen=0,lo=Infinity,hi=-Infinity,below=Infinity,above=-Infinity
 const paths=glyphs.glyphs.flatMap((g,i)=>{
   const pos=glyphs.positions[i],x=pen+pos.xOffset,y=pos.yOffset
   pen+=pos.xAdvance+track
   const d=g.path.toSVG()
   if(!d)return []
   const {minX,maxX,minY,maxY}=g.bbox
   lo=Math.min(lo,x+minX+skew*(minY+y))
   hi=Math.max(hi,x+maxX+skew*(maxY+y))
   below=Math.min(below,y+minY);above=Math.max(above,y+maxY)
   return [{d,x,y}]
 })
 if(!paths.length||!Number.isFinite(hi-lo)||!Number.isFinite(above-below))return
 const w=(hi-lo)*scale*sx,h=(above-below)*scale
 const transform='matrix('+[scale*sx,0,scale*sx*skew,scale,-(hi+lo)/2*scale*sx,-(above+below)/2*scale].join(' ')+')'
 return {paths,transform,w,h}
}
type Outline=NonNullable<ReturnType<typeof lettering>>
function Letters({run,color}:{run:Outline,color:string}){
 return <g transform={run.transform} fill={color} stroke="none">
   {run.paths.map((p,i)=><path key={i} d={p.d} transform={'translate('+p.x+' '+p.y+')'}/>)}
 </g>
}
export const Wordmark=React.memo(function Wordmark({k,top}:{k:Style,top:boolean}){
 const run=lettering(k,top),size=top?k.topSize:k.decalSize,text=top?k.topLabel:k.wordmark
 return run?<g data-lettering={top?'model':'wordmark'} aria-label={text}><Letters run={run} color={k.ink}/></g>:
 <g transform={'scale('+(top?1:k.decalWidth/100)+' -1) skewX('+(k.decalStyle==='italic'?-11:0)+')'}>
   <text textAnchor="middle" y={size*.36} fill={k.ink} fontSize={size} fontWeight={k.decalStyle==='light'?480:850} letterSpacing={size*(k.decalStyle==='spaced'?.38:.13)}>{text}</text>
 </g>
})

export type Graphic={
 id:'dt'|'tt'|'ht',name:string,kind:'Lettering'|'Badge'|'Logo'|'Photo',
 w:number,h:number,angle:number,at:number,fromB:number,ends:string[],face:string,check:string,held:boolean,letters?:Outline
}
export function finishArt(scene:Scene){
 const {doc,s}=scene,k=doc.style
 const ids=activeIds(doc.design,s)
 const result:Graphic[]=[]
 for(const id of ['dt','tt','ht'] as const){
    if(!ids.includes(id))continue
    const badge=id==='ht',top=id==='tt',t=s.tubes[id]
    const art=badge?hasBadge(k)&&k.badgeArt:id==='dt'&&hasLogo(k)&&k.decalArt
    if(!art&&(badge||!(top?k.topLabel:k.wordmark).trim()))continue
    const letters=art?undefined:lettering(k,top)
    const angle=badge?k.badgeAngle:top?0:k.decalAngle
    const center=t.length*(badge?100-k.badgeAt:top?k.topAt:k.decalOffset)/100
    const width=badge?k.badgeHeight:k.decalHeight
    const a=art?width*art.view[2]/art.view[3]:letters?.w??0,b=art?width:letters?.h??0
    const w=a*Math.abs(cos(angle))+b*Math.abs(sin(angle)),h=b*Math.abs(cos(angle))+a*Math.abs(sin(angle))
    const along=badge?h:w,across=badge?w:h
    const face=badge?({drive:'Drive',left:'Non-drive',front:'Front'})[k.badgeFace]:'Drive'
    const held=!Number.isFinite(w+h)||Math.min(w,h)<.01||Math.max(w,h)>1500
    const check=held?(art||letters?'Check size':'Use outlined SVG'):
      surfaceCheck(t,center-along/2,center+along/2)||(across>developedPerimeter(sectionAt(t,center))/2?'Check wrap':'')
    const kind=art?'png' in art?'Photo':badge?'Badge':'Logo':'Lettering'
    result.push({id,name:badge?'Head badge':top?'Top tube':'Down tube',kind,w,h,at:center,fromB:t.length-center,ends:endNames(scene,id),check,held,angle,face,letters})
 }
 return result
}
// Coordinates are millimeters and the artboard has a transparent background.
// XMLSerializer only sees our path outlines or the checked Logo primitives.
export function TransferArt({row:r,k}:{row:Graphic,k:Style}){
 if(r.held)return null
 return <svg width={compact(r.w,6)+'mm'} height={compact(r.h,6)+'mm'} data-transfer={r.id} viewBox={[-r.w/2,-r.h/2,r.w,r.h].join(' ')}>
   <g transform={'scale(1 -1) rotate('+r.angle+')'}>
     {r.letters?<Letters run={r.letters} color={k.ink}/>:<Logo id={'finish-transfer-'+r.id} style={k} badge={r.id==='ht'}/>}
   </g>
 </svg>
}
