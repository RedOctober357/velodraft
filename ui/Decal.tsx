import React from 'react'
import type {Style} from './types'

type Shape={tag:string,attrs:Record<string,string>,children:Shape[]}
export type Photo={name:string,view:[0,0,number,number],png:string}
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
export const hasBadge=(s:Style)=>!!s.badgeArt&&(s.badgeMode==='original'||s.badgeMode==='ink')
export const Logo=React.memo(function Logo({style:s,id,badge=false}:{style:Style,id:string,badge?:boolean}){
 const art=badge?s.badgeArt:s.decalArt
 if(!art||!Array.isArray(art.view)||!art.view.every(Number.isFinite))return null
 const [x,y,w,h]=art.view
 if(w<=0||h<=0)return null
 const k=(badge?s.badgeHeight:s.decalHeight)/h,ink=(badge?s.badgeMode:s.decalMode)==='ink'&&/^#[0-9a-f]{6}$/i.test(s.ink)?s.ink:''
 if('png' in art){
    if(typeof art.png!=='string'||art.png.length>1048576||!art.png.startsWith('iVBORw0KGgo')||!/^[A-Za-z0-9+/]+=*$/.test(art.png))return null
    return <image data-badge="picture" preserveAspectRatio="none" href={'data:image/png;base64,'+art.png} x={-k*w/2} y={-k*h/2} width={k*w} height={k*h} transform="scale(1 -1)"/>
 }
 return <g data-decal={badge?undefined:'vector'} data-badge={badge?'vector':undefined} transform={`scale(${k} ${-k}) translate(${-x-w/2} ${-y-h/2})`}
    fill={ink||'#000000'} color={ink||'#000000'} stroke="none" strokeLinejoin="miter">
    <defs><clipPath id={id+'-artboard'}><rect x={x} y={y} width={w} height={h}/></clipPath></defs>
    <g clipPath={`url(#${id}-artboard)`}>{draw(art.root,id+'-shape-',ink)}</g>
 </g>
})
