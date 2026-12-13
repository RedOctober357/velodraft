import React from 'react'
import {V} from './types'
import {pt,vec,times,linePath,O} from './math'

export const Line=({a,b,w,c,...props}:{a:V,b:V,w:number,c:string}&React.SVGProps<SVGLineElement>)=>
 <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c} strokeWidth={w} strokeLinecap="round" {...props}/>
export const Disc=({p=O,r,fill='none',stroke='none',w=0,...props}:{p?:V,r:number,fill?:string,stroke?:string,w?:number}&React.SVGProps<SVGCircleElement>)=>
 <circle cx={p.x} cy={p.y} r={Math.max(.01,r)} fill={fill} stroke={stroke} strokeWidth={w} {...props}/>
export const At=({p,a=0,children,...rest}:{p:V,a?:number}&React.SVGProps<SVGGElement>)=>
 <g transform={`translate(${p.x} ${p.y}) rotate(${a})`} {...rest}>{children}</g>
export const ringPts=(size:number,n:number,phase=0)=>times(n).map(i=>vec(360*i/n+phase,size))
export const Bolt=({p=O,r=7,c='#a5b2c0'}:{p?:V,r?:number,c?:string})=><g><Disc p={p} r={r} fill={c} stroke="#111d28" w={1.8}/><At p={p}><path d={linePath(ringPts(.52*r,6,30),true)} fill="#273341"/></At></g>
