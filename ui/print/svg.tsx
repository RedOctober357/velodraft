import React,{useId,useMemo} from 'react'
import {Sheet,Label} from './draft'
import {fmt,compact} from '../math'

const escape=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;')
let measure:CanvasRenderingContext2D|null
export function sheetSvg(q:Sheet,id='diagram',standalone=true){
 let order=0
 function body(s:Sheet):string{
  let rows:string[]=[]
  for(const t of s.items){
   if(t.type==='path'){
    rows.push(`<path d="${escape(t.d)}" fill="${t.fill||'none'}" stroke="${t.col||'none'}" stroke-width="${t.weight}"${t.dash.length?' stroke-dasharray="'+t.dash.join(' ')+'"':''} data-layer="${escape(t.layer)}"/>`)
   }else if(t.type==='text'){
    const font=t.font==='mono'?'IBM Plex Mono,Consolas,monospace':'Inter,Arial,sans-serif'
    const weight=t.font==='bold'?700:t.font==='mono'?500:400
    let size=t.size
    if(t.max>0){
     if(!measure&&typeof document!=='undefined')measure=document.createElement('canvas').getContext('2d')
     if(measure){
      measure.font=`${weight} 100px ${font}`
      const width=measure.measureText(t.value).width/100
      if(width*size>t.max)size=t.max/width
     }else size=Math.min(size,t.max/Math.max(1,t.value.length*(t.font==='mono'?.6:.54)))
    }
    rows.push(`<text transform="translate(${t.x} ${t.y}) rotate(${t.angle})" text-anchor="${t.align}" fill="${t.col}" font-size="${size}" font-family="${font}" font-weight="${weight}">${escape(t.value)}</text>`)
   }else{
    let wrap=''
    if(t.clip){
      const {x,y,w,h}=t.clip,n=id+'-'+(++order)
      wrap=`<clipPath id="${n}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${n})">`
    }
    rows.push(wrap+`<g transform="translate(${t.x} ${t.y}) scale(${t.scale})">${body(t.drawing)}</g>`+(wrap?'</g>':''))
   }
  }
  return rows.join('')
 }
 const heading=standalone?`width="${q.w}mm" height="${q.h}mm"`:'width="100%" height="100%"'
 return `<svg xmlns="http://www.w3.org/2000/svg" ${heading} viewBox="0 0 ${q.w} ${q.h}" fill="none" stroke-linejoin="round" role="img" aria-label="${escape(q.name)}"><title>${escape(q.name)}</title><rect width="100%" height="100%" fill="white"/>${body(q)}</svg>`
}
export function SheetPreview({sheet:page,className=''}:{sheet:Sheet,className?:string}){
 const id=useId().replace(/\W/g,'')
 const html=useMemo(()=>sheetSvg(page,id,false),[page,id])
 return <div className={'sheetArt '+className} dangerouslySetInnerHTML={{__html:html}}/>
}

