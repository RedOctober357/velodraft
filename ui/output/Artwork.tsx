import React,{useLayoutEffect,useState,useRef} from 'react'
import {Scene,firstPrefs} from '../types'
import {Bike} from '../Bike'
import {Rider} from '../Rider'
import {startingFit} from '../fitMath'
import {toBase64} from '../bridge'

export type Art={bags?:boolean,shopDrawings?:boolean,bottles?:boolean,view:'bike'|'rider'|'frame'|'line',color:'white'|'cream'|'transparent'|'dark',width:number,fork:boolean,lineFork:boolean,extras:boolean,cables:boolean,components:boolean,format:'svg'|'png'}
export const firstArt:Art={view:'bike',color:'white',width:3200,fork:false,lineFork:true,extras:true,cables:false,components:true,format:'png'}

export function Artwork({scene,opt,target}:{scene:Scene,opt:Art,target:React.RefObject<SVGSVGElement|null>}){
 const content=useRef<SVGGElement>(null)
 scene=React.useMemo(()=>({...scene,shopDrawings:opt.shopDrawings===true}),[scene,opt.shopDrawings])
 const [box,shape]=useState({x:-900,y:-900,w:2100,h:1400})
 useLayoutEffect(()=>{
   const r=content.current?.getBBox()
   if(!r||!r.width||!r.height)return
   const margin=Math.max(24,Math.max(r.width,r.height)*.04)
   shape({x:r.x-margin,y:r.y-margin,w:r.width+2*margin,h:r.height+2*margin})
 },[scene,opt])
 const frame=opt.view==='frame',rider=opt.view==='rider'
 const layers={...firstPrefs.layers,bags:!frame&&opt.bags!==false,bottles:!frame&&opt.bottles!==false,fork:opt.view==='line'?opt.lineFork:!frame||opt.fork,wheels:!frame,cockpit:!frame,drive:!frame&&opt.components,brakes:!frame&&opt.components,extras:!frame&&opt.extras,cables:!frame&&opt.view!=='line'&&opt.cables&&opt.components}
 const props={scene,u:1,crank:scene.doc.design.g.crankAngle,options:{...startingFit,mode:'body' as const,angles:false,alpha:1}}
 const h=Math.round(opt.width*box.h/box.w)
 return <div className="artView">
  <div className="dataHead"><b>{scene.doc.name}</b><span className="grow"/><span>{opt.width} × {h} px</span></div>
  <div className="artBoard">
   <svg width={opt.width} height={h} ref={target} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} fontFamily="Arial, sans-serif">
    <title>{scene.doc.name+' · '+scene.doc.revision}</title>
    {opt.color!=='transparent'&&<rect x={box.x} y={box.y} width={box.w} height={box.h} fill={({white:'#fff',cream:'#f7f3ea',dark:'#223044'})[opt.color]}/>}
    <g ref={content}><g transform="scale(1 -1)">
     {rider&&<Rider {...props} back/>}
     <Bike scene={scene} layers={layers} mode={opt.view==='line'?'print':'bike'} uid="illustration"/>
     {rider&&<Rider {...props}/>}
    </g></g>
   </svg>
  </div>
 </div>
}
export async function artworkFile(target:SVGSVGElement,format:Art['format']){
 const svg=new XMLSerializer().serializeToString(target)
 if(format==='svg')return svg
 const w=target.width.baseVal.value,h=target.height.baseVal.value
 if(w*h>40000000||h>10000||h<1)throw Error('Image too tall. Choose a smaller width.')
 const picture=new Image()
 picture.src='data:image/svg+xml;base64,'+toBase64(new TextEncoder().encode(svg))
 await picture.decode()
 const buffer=document.createElement('canvas')
 buffer.width=w;buffer.height=h
 const ctx=buffer.getContext('2d')
 if(!ctx)throw Error('Could not initialize the image renderer.')
 ctx.drawImage(picture,0,0,w,h)
 const blob=await new Promise<Blob|null>(done=>buffer.toBlob(done,'image/png'))
 if(!blob)throw Error('Could not create this PNG. Choose a smaller width.')
 return new Uint8Array(await blob.arrayBuffer())
}

