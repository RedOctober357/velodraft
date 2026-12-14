import React from 'react'
import type {Style} from './types'

type Shape={tag:string,attrs:Record<string,string>,children:Shape[]}
export type Decal={name:string,fileHeight?:number,view:[number,number,number,number],root:Shape}
const tags=new Set('g defs path line polygon polyline circle ellipse rect linearGradient radialGradient clipPath stop'.split(' '))
const attrs=new Set('id d points transform x x1 x2 y y1 y2 cx cy fx fy r rx ry fr width height fill stroke opacity color stop-color stop-opacity offset gradientUnits gradientTransform clipPathUnits clip-path spreadMethod fill-rule clip-rule stroke-width stroke-linecap stroke-linejoin stroke-opacity fill-opacity stroke-dasharray stroke-dashoffset stroke-miterlimit'.split(' '))
const paint=new Set(['fill','stroke','stop-color','color'])
const paintValue=/^(?:#[A-Fa-f0-9]{3,8}|[a-zA-Z]{1,40}|(?:rgba?|hsla?)\([\d+.,% /-]+\))$/
const idValue=/^[a-zA-Z0-9_.-]{1,100}$/
const reference=/^url\(#([a-zA-Z0-9_.-]{1,100})\)$/

// Build only static SVG primitives, including when a saved paint scheme
// came from another computer. Every local reference belongs to this view.
function draw(s:Shape,id:string,ink:string,key=0,depth=0):React.ReactNode{
 if(!s||depth>20||!tags.has(s.tag)||!s.attrs||!Array.isArray(s.children))return null
 const props:Record<string,string|number>={key}
 for(const [k,value] of Object.entries(s.attrs)){
    if(!attrs.has(k)||typeof value!=='string')continue
    let v=value
    if(k==='id'){
       if(!idValue.test(v))continue
       v=id+v
    }else if(paint.has(k)||k==='clip-path'){
       const link=reference.exec(v)
       if(link)v='url(#'+id+link[1]+')'
       else if(k==='clip-path'?v!=='none':!paintValue.test(v))continue
       if(ink&&paint.has(k)&&!['none','transparent'].includes(v.toLowerCase()))v=ink
    }
    props[k.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v
 }
 return React.createElement(s.tag,props,s.children.map((child,i)=>draw(child,id,ink,i,depth+1)))
}
export const hasLogo=(s:Style)=>!!s.decalArt&&(s.decalMode==='original'||s.decalMode==='ink')
export const Logo=React.memo(function Logo({style:s,id}:{style:Style,id:string}){
 const art=s.decalArt
 if(!art||!Array.isArray(art.view)||!art.view.every(Number.isFinite))return null
 const [x,y,w,h]=art.view
 if(w<=0||h<=0)return null
 const k=s.decalHeight/h,ink=s.decalMode==='ink'&&/^#[0-9a-f]{6}$/i.test(s.ink)?s.ink:''
 return <g data-decal="vector" transform={`scale(${k} ${-k}) translate(${-x-w/2} ${-y-h/2})`}
    fill={ink||'#000000'} color={ink||'#000000'} stroke="none" strokeLinejoin="miter">
    <defs><clipPath id={id+'-artboard'}><rect x={x} y={y} width={w} height={h}/></clipPath></defs>
    <g clipPath={`url(#${id}-artboard)`}>{draw(art.root,id+'-shape-',ink)}</g>
 </g>
})
