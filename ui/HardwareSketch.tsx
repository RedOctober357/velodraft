import React from 'react'
import {bodyPoint,yokeDims} from './hardwareFit'
import type {Pair,RearPart,Slot} from './rearPartsData'
import type {Scene} from './types'
import {compact} from './math'

// A small, dimension-driven fit sketch in body coordinates. Supplier
// artwork is never substituted for a measured interface.
const dark='#32465c',steel='#d6dfeb',hot='#b2461e',accent='#f7c4a7'
function Plan({scene}:{scene:Scene}){
 const {g,tubes,stayJoints}=scene.doc.design,r=tubes.bb.h/2
 const ids=g.yokeDs?['cs']:['cs','csL']
 const anchors=ids.map(id=>({...yokeDims(g,id),id,side:id==='cs'?1:-1,j:stayJoints?.find(j=>j.end==='B'&&j.id===id)}))
 const w=Math.max(136,...anchors.map(a=>a.length+28))+r+6,h=Math.max(...anchors.map(a=>a.z+20),g.bbWidth/2+15)
 return <svg viewBox={[-w+r+6,-h,w,h*2].join(' ')} height="114" width="100%" fill="none" stroke={dark} strokeWidth="1.3" strokeLinejoin="round">
    <rect x={-r} y={-g.bbWidth/2} width={2*r} height={g.bbWidth} rx={1.5} fill={steel}/>
    <path d={'M0 '+(-g.bbWidth/2-7)+'V'+(g.bbWidth/2+7)+' M'+(-w+r+8)+' 0H'+(r+4)} strokeDasharray="6 2 1 2" stroke="#8497b3"/>
    {anchors.map(a=>{
        const x=-a.length,z=a.z,w=(a.j?.diameter||16)/2,d=a.j?.depth||7
        const b=g.bbWidth*.35
        return <g key={a.id} transform={'scale(1 '+a.side+')'}>
         <path d={'M'+(-r)+' '+(b-8)+' C'+(x*.68)+' '+(b-6)+' '+(x*.62)+' '+(z-w-2)+' '+x+' '+(z-w-2)+'v'+(w*2+4)+' C'+(x*.56)+' '+(z+w+2)+' '+(x*.53)+' '+(b+12)+' '+(-r)+' '+(b+8)+'Z'} fill={steel}/>
         <path d={'M'+(-r-7)+' '+b+'Q'+(x*.52)+' '+(b+1)+' '+(x+7)+' '+z} strokeWidth="3.5" stroke="#a4b4ca"/>
         <rect x={x-d} y={z-w} width={d} height={w*2} fill={accent} stroke={hot} strokeDasharray={!a.j?.depth?'2 2':undefined}/>
         <path d={'M'+x+' '+(z-17)+'v34 M'+(x-18)+' '+z+'h32'} strokeWidth="1" stroke={hot} strokeDasharray="5 2"/>
        </g>
    })}
 </svg>
}
function Side({scene,item,pair}:{scene:Scene,item:RearPart,pair?:Pair}){
 const {g,hoods}=scene.doc.design,cs=bodyPoint(g,'cs'),ss=bodyPoint(g,'ss')
 const slot=g.sliderModel!=='fixed',travel=slot?(item.travel||g.sliderTravel):0
 const x=slot?-(g.sliderPosition+(g.sliderOffset||0)):0,y=slot?-g.sliderLift:0
 const L=Math.min(-travel-23,x-17),R=Math.max(cs.x+37,ss.x+25,44)
 const high=Math.max(24,ss.y+19),low=Math.min(y-19,cs.y-17)
 const path='M'+(-travel-13)+' '+(y-6)+' L'+(-travel-14)+' 3 Q'+(-travel-14)+' 13 '+(-travel-3)+' 14 L'+(ss.x-8)+' '+(ss.y+4)+' L'+(ss.x+5)+' '+ss.y+' L'+(cs.x+4)+' '+(cs.y-6)+' L4 '+(y-13)+' H'+(-travel-1)+' Q'+(-travel-10)+' '+(y-13)+' '+(-travel-13)+' '+(y-6)+'Z'
 return <svg viewBox={[L,-high,R-L,high-low].join(' ')} height="116" width="100%" fill="none" stroke={dark} strokeWidth="1.1" strokeLinejoin="round">
   <g transform="scale(1 -1)">
    <path d={path} fill={steel}/>
    {slot&&<>
      <rect x={-travel-7.5} y={-5} width={travel+30} height="10" rx="5" fill="#fff"/>
      <path d={'M'+x+' '+y+'V0h16'} strokeWidth="12" strokeLinecap="round" stroke={dark}/>
      <path d={'M'+x+' '+y+'V0h16'} strokeWidth="10" strokeLinecap="round" stroke={accent}/>
      {[x,x+16].map(a=><circle key={a} cx={a} r={2.7} fill="#fff"/>)}
      <path d={'M'+(-travel)+' '+(y+9)+'H0'} strokeDasharray="2 2" strokeWidth="1.6"/>
      <path d={'M'+(-g.sliderOffset-g.sliderTravel)+' '+(y+9)+'h'+g.sliderTravel} strokeWidth="2.2" stroke={hot}/>
    </>}
    {pair&&pair.hanger==='sliding'&&<path d={'M'+x+' '+y+'l-6 -12'} strokeLinecap="round" strokeWidth="6"/>}
    <circle cx={x} cy={y} r={pair?.hanger==='udh'?12:10} fill={accent}/>
    <circle cx={x} cy={y} r={g.rearAxle/2} fill="#fff"/>
    <path d={'M'+(x-13)+' '+y+'h26 M'+x+' '+(y-13)+'v26'} strokeWidth=".65" strokeDasharray="4 1 1 1"/>
    {[cs,ss].map((a,n)=>{
       const hood=hoods?.find(h=>h.id===(n?'ss':'cs')),r=(hood?.od||0)/2
       return <g key={n}>
        {hood&&<circle cx={hood.x} cy={hood.y} r={r-hood.thickness/2} strokeWidth={hood.thickness} strokeDasharray={[(r-hood.thickness/2)*Math.PI*hood.arc/180,Math.PI*2*r].join(' ')} transform={'rotate('+(hood.clock-hood.arc/2)+' '+hood.x+' '+hood.y+')'}/>}
        <circle cx={a.x} cy={a.y} r="3.1" stroke={hot} fill="#fff"/>
        <circle cx={a.x} cy={a.y} r="1.35" fill={hot} stroke="none"/>
        <path d={'M'+(a.x+4)+' '+a.y+'h7'} stroke={hot}/>
        <text x={a.x+13} y={-a.y+2} stroke="none" fill={hot} transform="scale(1 -1)" fontWeight="650" fontSize="6">{n?'SS':'CS'}</text>
       </g>
    })}
   </g>
 </svg>
}
export function HardwareSketch({scene,slot,item,pair}:{scene:Scene,slot:Slot,item:RearPart,pair?:Pair}){
 const d=scene.doc.design,yoke=slot==='yoke'
 return <div className="hnFit" aria-label={yoke?'Shoulder layout':'Stay landings'}>{yoke?<Plan scene={scene}/>:<Side scene={scene} item={item} pair={pair}/>}
 <div><b>{yoke?'Plan · '+(d.g.yokeDs?'drive':'pair'):'Side · drive'}</b><span>{yoke?compact(d.g.yokeWidth,2)+' mm out':'Ø'+compact(d.g.rearAxle)+' axle'} · sketch</span></div></div>
}
