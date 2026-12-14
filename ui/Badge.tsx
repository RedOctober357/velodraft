import React from 'react'
import type {Style,TubeModel} from './types'
import {Logo,hasBadge} from './Decal'
import {angle,sub,xy,along,clamp,cos,sin} from './math'
import {sectionAt} from './sections'
import {At} from './vectorParts'

export function badgePosition(t:TubeModel,k:Style){
 const z=t.length*(1-k.badgeAt/100),r=sectionAt(t,z).h/2
 const h=k.badgeHeight,w=k.badgeArt?h*k.badgeArt.view[2]/k.badgeArt.view[3]:0
 const c=Math.abs(cos(k.badgeAngle)),s=Math.abs(sin(k.badgeAngle))
 const height=h*c+w*s,width=w*c+h*s
 const start=clamp(z-height/2,0,t.length),end=clamp(z+height/2,0,t.length)
 const lo=sectionAt(t,start).h/2,hi=sectionAt(t,end).h/2
 const slope=(hi-lo)/Math.max(.01,end-start)
 const minR=Math.min(lo,hi,r,...t.stations.filter(q=>q.d>=start&&q.d<=end).map(q=>q.h/2))
 return {r,z,w,h,slope,height,width,clipped:width>Math.PI*minR+.001||height/2>Math.min(t.length-z,z)+.001}
}

// Project strips of the same artboard onto the visible half of the tube.
// A badge facing forward shows its drive-side half in a side illustration.
// Use one local copy of the artwork for all strips, even for a photograph.
export function SideBadge({t,k,id}:{t:TubeModel,k:Style,id:string}){
 if(!hasBadge(k)||k.badgeFace==='left')return null
 const {r,z,slope,width,height}=badgePosition(t,k)
 if(r<=0||height<=0||width<=0)return null
 const offset=k.badgeFace==='front'?Math.PI/2:0
 const limit=Math.min(Math.PI*r/2,width/2)
 const l=-limit,u=offset===0?limit:0
 const count=Math.max(4,Math.ceil((u-l)/r*12))
 const map=(x:number)=>r*Math.sin(offset+x/r)
 return <At p={xy(along(t,z))} a={angle(sub(t.b,t.a))-90} data-badge-side={k.badgeFace}>
   <defs><g id={id+'-source'} transform={`rotate(${k.badgeAngle})`}><Logo style={k} id={id} badge/></g></defs>
   {Array.from({length:count},(_,i)=>{
      const a=l+(u-l)*i/count,b=l+(u-l)*(i+1)/count
      const scale=(map(b)-map(a))/(b-a),m=(b+a)/(2*r),x=map(a)-scale*a
      const lean=slope*(Math.sin(offset+m)-m*Math.cos(offset+m))
      const ref=id+'-strip-'+i
      return <g transform={`matrix(${scale} 0 ${lean} 1 ${x} 0)`} key={ref}>
        <defs><clipPath id={ref}><rect x={a-.02} width={b-a+.04} y={-height/2} height={height}/></clipPath></defs>
        <g clipPath={`url(#${ref})`}><use href={'#'+id+'-source'}/></g>
      </g>
   })}
 </At>
}
