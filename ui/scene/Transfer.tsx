import React,{useEffect,useRef,useState} from 'react'
import {Logo,hasLogo,hasBadge} from '../Decal'
import {toBase64} from '../bytes'
import type {Style} from '../types'
import type {Texture} from './render'

// Use the same set of checked vector primitives as the color illustration.
// Rasterize once at power-of-two resolution for the 3D material only.
export function useTransfer(style:Style,badge=false,enabled=true,prefix=''){
 const node=useRef<SVGSVGElement>(null)
 const art=!enabled?null:badge?hasBadge(style)?style.badgeArt:null:hasLogo(style)?style.decalArt:null
 const [map,set]=useState<{style:Style,texture?:Texture}>()
 const ratio=art?art.view[2]/art.view[3]:1
 const resolution=(v:number)=>Math.max(16,2**Math.ceil(Math.log2(Math.min(2048,v))))
 const width=resolution(2048*ratio),height=resolution(2048/ratio)
 useEffect(()=>{
   if(!node.current||!art){set(undefined);return}
   let active=true
   const canvas=document.createElement('canvas'),image=new Image()
   const fail=()=>{if(active)set({style})}
   image.onload=()=>{
      if(!active)return
      try{
         canvas.width=width;canvas.height=height
         const ctx=canvas.getContext('2d')
         if(!ctx)return fail()
         ctx.drawImage(image,0,0,width,height)
         const pixels=new Uint8Array(ctx.getImageData(0,0,width,height).data.buffer)
         set({style,texture:{width,height,pixels}})
      }catch{fail()}
   }
   image.onerror=fail
   const xml=new XMLSerializer().serializeToString(node.current)
   image.src='data:image/svg+xml;base64,'+toBase64(new TextEncoder().encode(xml))
   return()=>{active=false;image.onload=null;image.onerror=null}
 },[style,art,width,height])
 const h=badge?style.badgeHeight:style.decalHeight,w=h*ratio
 const source=art?<div hidden aria-hidden="true">
   <svg ref={node} width={width} height={height} preserveAspectRatio="none" viewBox={`${-w/2} ${-h/2} ${w} ${h}`}>
     <g transform="scale(1 -1)"><Logo style={style} badge={badge} id={prefix+(badge?'assembly-badge':'assembly-map')}/></g>
   </svg>
 </div>:null
 return {source,pending:!!art&&map?.style!==style,texture:map?.style===style?map.texture:undefined,failed:!!art&&map?.style===style&&!map.texture}
}
