import React from 'react'
import type {Scene,V} from './types'
import {linePath,pt,add,sub,mul,shade,xy} from './math'
import {finish,lipBridge,type Body} from './scene/dropoutBody'
import {yokeWeb,type YokeArm} from './scene/yokeBody'
import {hoodOutline,hoodEdge} from './scene/stayHardware'

const plan=(p:V)=>pt(p.x,-p.z)
const polygon=(loop:V[])=>linePath(loop,true)
const navy='#38475a'

type BodyView={body:Body,scene:Scene,ink?:boolean,sample?:boolean,top?:boolean}
export function DropoutArt({body,scene,ink=false,sample=false,top=false}:BodyView){
 const {faces,adjust,skins:pads,pair,part,sign,base,axis,normal}=body
 const bridge=lipBridge(body)
 const tint=finish(scene,sample),edge=ink?navy:shade(tint.body,-.51)
 if(top){
   const footprint=(v:V[],from:number,to:number)=>{
     const x=v.map(p=>p.x),a=Math.min(...x),b=Math.max(...x)
     return polygon([pt(a,-sign*from),pt(b,-sign*from),pt(b,-sign*to),pt(a,-sign*to)])
   }
   return <g data-body-plan={part.id} stroke={edge} strokeWidth=".55">
    {faces.map((f,i)=><path key={i} d={footprint(f.outer,base+f.from,base+f.to)} fill={ink?'white':tint[f.material]}/>)}
    {adjust.length>0&&<g>
      <path d={footprint(adjust.slice(1),base+8,base+12)} fill={ink?'white':tint.steel}/>
      <path d={footprint(adjust.slice(2,4),base+6,base+14)} fill={ink?'white':tint.brass}/>
    </g>}
    {pads.map(h=><path key={h.spec.id} d={footprint(hoodOutline(h),h.from,h.to)} fill={ink?'white':tint.flange}/>)}
   </g>
 }
 const adjuster=(i:number,j:number,w:number,tone:string)=>{
    const p=adjust[i],q=i===j?add(p,mul(axis,2.7)):adjust[j],n=mul(normal,w/2)
    return <path d={polygon([sub(p,n),add(p,n),add(q,n),sub(q,n)])} stroke={ink?navy:shade(tone,-.48)} fill={ink?'white':tone} strokeWidth=".6"/>
 }
 return <g data-body-model={part.id} data-insert={body.slide?(pair?.id||'custom'):undefined} strokeLinejoin="round" strokeLinecap="round">
   {faces.map((f,i)=><path key={i} data-surface={f.material} d={[f.outer,...f.holes].map(polygon).join('')} fillRule="evenodd"
      stroke={ink?navy:shade(tint[f.material],-.49)} strokeWidth={ink?.72:f.material==='body'?1.04:.58}
      fill={ink?'white':tint[f.material]}/>)}
   {adjust.length>0&&<g>
     {adjuster(1,4,4.1,tint.steel)}{adjuster(1,2,8.4,tint.bolt)}{adjuster(2,3,7.9,tint.brass)}
     {adjuster(4,4,6.5,tint.bolt)}
     {!ink&&[1,2,3,4,5].map(n=>{
        const a=add(adjust[2],mul(axis,n))
        return <path key={n} d={linePath([add(a,mul(normal,-3.2)),add(a,mul(normal,3.2))])} stroke={shade(tint.brass,-.3)} strokeWidth=".35"/>
     })}
   </g>}
   {bridge?<path data-hood="joined" d={polygon([...hoodEdge(pads[0]),...hoodEdge(pads[1]),...hoodEdge(pads[1],true).reverse(),...hoodEdge(pads[0],true).reverse()])} fill={ink?'white':tint.flange} stroke={edge} strokeWidth=".86"/>:pads.map(h=><path key={h.spec.id} data-hood={h.spec.id} d={polygon(hoodOutline(h))} fill={ink?'white':tint.flange} stroke={edge} strokeWidth=".86"/>)}
 </g>
}

type YokeView={scene:Scene,showJoint?:boolean,top?:boolean,ink?:boolean,sample?:boolean,drive?:YokeArm,left?:YokeArm}
export function YokeArt({scene,drive,left,top=false,ink=false,sample=false,showJoint=false}:YokeView){
 const project=top?plan:xy
 const tint=finish(scene,sample),edge=ink?navy:shade(tint.body,-.48)
 const metal=ink?'white':tint.body
 const pair=drive&&left&&top&&!drive.part?.sidewinder?yokeWeb(drive,left):undefined
 return <g data-yoke-model={(drive||left)?.code} strokeLinejoin="round" strokeLinecap="round" stroke={edge} strokeWidth={ink?.88:1}>
   {pair&&<path d={polygon(pair.plan.map(project))} fill={ink?'white':shade(tint.body,-.09)}/>}
   {[left,drive].map(a=>{
     if(!a)return null
     const outside=top?a.plan:a.profile
     const along=(i:number)=>a.rows.map(q=>project(q.ring[i]))
     const highlight=[...along(top?0:12),...along(top?3:7).reverse()]
     const shadow=[...along(top?24:36),...along(top?20:41).reverse()]
     const side=top?0:12,collar=a.rows.at(-2)!.ring
     const pts=(q:V[])=>q.map(project)
     const socket=a.fit?.spec.kind==='socket',length=a.fit?.spec.depth??a.part?.depth
     const radius=(a.fit?.spec.diameter??a.part?.plug??0)/2+(socket?a.fit?.spec.wall||0:0)
     const ear=(z:number,x:number)=>add(a.stop,add(mul(top?a.lateral:a.endUp,z),mul(a.shoulderAxis,x)))
     return <g key={a.id} data-yoke-arm={a.id}>
       {(sample||showJoint)&&!!length&&radius>0&&<path d={polygon(pts([ear(-radius,0),ear(-radius,socket&&showJoint?-length:length),ear(radius,socket&&showJoint?-length:length),ear(radius,0)]))} fill={ink?'white':tint.steel}/>}
       {a.measured&&(sample||top||showJoint)&&<path d={polygon(pts([a.rows.at(-1)!.ring[side],a.rows.at(-1)!.ring[side+24],ear(-a.R,0),ear(a.R,0)]))} fill={metal}/>}
       <path d={polygon(pts(outside))} fill={metal}/>
       {!ink&&<g stroke="none">
          <path d={polygon(highlight)} fill={shade(tint.body,.42)}/>
          <path d={polygon(shadow)} fill={shade(tint.body,-.22)}/>
       </g>}
       <path d={linePath(pts([collar[side],collar[side+24]]))} fill="none" strokeWidth=".78"/>
       {!top&&<path d={linePath(pts(a.fillet.slice(-6)))} fill="none" stroke={edge} strokeWidth=".65"/>}
     </g>
   })}
 </g>
}
