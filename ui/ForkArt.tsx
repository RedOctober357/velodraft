import React from 'react'
import {G} from './types'
import {pt,shade,clamp,times} from './math'
import {Bolt,Disc} from './RunningGear'
import {forkLeg} from './forkParts'

const bronze=['#4e3017','#9f641c','#e1a548','#ffe097','#eeb758','#b07728','#68431c']
const alloy=['#454a51','#a0a9b0','#d0d8df','#f4f7fb','#c4ced7','#88969e','#465160']
const anodized=['#0d1116','#171b21','#2c333b','#515c65','#39424b','#20262c','#10151a']
const casting=['#101116','#17191b','#323638','#464b50','#22262a','#131518','#0f1113']
const bevel=[-.48,-.24,-.05,.24,.08,-.13,-.4]
const stops=[0,.18,.41,.61,.7,.82,1]
export function CrossFinish({id,colors}:{id:string,colors:string[]}){
 return <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
  {colors.map((c,i)=><stop key={i} offset={stops[i]??1} stopColor={c}/>)}
 </linearGradient>
}
// The line view shares the moving leg, crown, wiper and axle positions
// with the assembled fork. Only the casing and the functional breaks show.
export function ForkOutline({g,l,offset,stack,steer}:{g:G,l:number,offset:number,stack:number,steer:number}){
 const {line,u,r,crown,wiper,dual,reverse,inverse}=forkLeg(g,l)
 const y=offset-g.rake+line
 const radius=g.forkAxle===20?15:13
 return <g data-outline="fork" fill="white" stroke="#38475a" strokeWidth={1.5}>
   <rect x={-steer} y={-g.steerer/2} height={g.steerer} width={Math.max(0,steer)}/>
   <rect x={-g.lowerStack-2} y={-27} width={Math.max(0,g.lowerStack+4)} height="54" rx="2"/>
   {g.forkType==='suspension'?<>
     {dual&&<>
       <rect x={-stack-19} y={y-u} height={2*u} width={Math.max(1,stack+28)}/>
       <rect x={-stack-17} y={y-r-2} height={2*r+4} width="20" rx="2"/>
     </>}
     <path d={`M-2 -27 L15 -29 Q${crown-14} -29 ${crown} ${y-r+3} V${y+r} Q12 ${y+r+3} -1 27Z`}/>
     <g transform={`translate(0 ${y})`}>
       <rect x={crown} y={-u} width={Math.max(0,l-crown)} height={2*u}/>
       {inverse?<rect x={crown-2} y={-r} width={Math.max(1,wiper-crown+2)} height={2*r} rx="2"/>:<>
         <g transform={`translate(${wiper} 0) scale(1 ${reverse?-1:1})`}>
           <path d={`M1 ${r-7}Q3 ${r+7} -59 ${r+22}l-5 13 Q15 ${r+26} 42 ${r-5}Z`}/>
         </g>
         <path d={`M${wiper} ${-r} H${l-56} L${l-15} ${-r+4} Q${l+14} ${-r+4} ${l+14} 0 V${r-4} H${l-15} L${l-56} ${r} H${wiper}Z`}/>
       </>}
       <rect x={wiper-4} y={-r-1} width="9" height={2*r+2} rx="1"/>
     </g>
     <path d={`M${l-38} ${y+u} Q${l-23} ${offset+radius} ${l} ${offset+radius} a${radius} ${radius} 0 0 0 ${radius} ${-radius} L${l+11} ${y+2}`}/>
   </>:<path d={rigidProfile(l,offset)}/>}
   <circle cx={l} cy={offset} r={g.forkType==='suspension'?radius:17}/>
   <circle cx={l} cy={offset} r={g.frontAxle/2}/>
 </g>
}
export const rigidProfile=(l:number,offset:number)=>`M0 -27 Q${l*.4} -13 ${l*.65} -3 C${l*.87} 0 ${l*.89} ${offset-16} ${l} ${offset-16} l0 32 Q${l*.73} ${offset+7} ${l*.62} 29 L0 27Z`

export function ForkArt({g,c,uid,l,stack=125,brake=false}:{g:G,c:string,uid:string,l:number,stack?:number,brake?:boolean}){
 const {fox,dual,inverse,reverse,gravel,u,lug,line,r,crown,wiper:t,gold,silver,letter,tag}=forkLeg(g,l)
 const tube=uid+'tube',leg=uid+'leg',cap=uid+'cap',ring=uid+'ring'
 const chrome='url(#'+tube+')',paint='url(#'+leg+')',alu='url(#'+cap+')'
 const black='#15191d',edge=shade(c,-.46),pale=shade(c,.48)
 const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
 const dark=rgb[0]*.25+rgb[1]*.62+rgb[2]*.13<120
 const decal=dark?gold?'#f9cf88':'#f2f3f3':'#181b20'
 const accent=dark?gold?'#aa813f':'#a2a9ac':'#37393d'
 const arch=reverse?-1:1
 const cuff=dual?0:gravel?7:fox?22:7
 const step=reverse||gravel?8:0
 const small=Math.max(6,r-step)
 const shoulder=inverse?t-4:l-8
 const start=inverse?crown:t
 const span=Math.max(30,shoulder-start)
 const base=start+(inverse?.21:.29)*span
 const xend=Math.max(1,l-8)
 const decalLen=Math.min(134,span*.47)
 const spec=fox&&letter!=='P'
 const stripe=(at:number,w:number,radius:number,fill:string)=> <rect x={at} y={-radius} width={w} height={2*radius} rx={Math.min(w*.2,2.5)} fill={fill}/>
 return <g data-fork={g.forkModel||'generic'} data-finish={g.forkTrim||'Black'}>
  <defs>
   <CrossFinish id={tube} colors={gold?bronze:silver?alloy:anodized}/>
   <CrossFinish id={leg} colors={bevel.map(n=>shade(c,n))}/>
   <CrossFinish id={cap} colors={casting}/>
   <CrossFinish id={ring} colors={alloy}/>
  </defs>
  {brake&&g.brakes==='disc'&&g.frontRotor>0&&<g data-caliper="front" transform={`translate(${l-g.frontRotor*.34} ${g.rake-g.frontRotor*.32}) rotate(-35)`}>
   <path d="M-30 -15L-18 -21H15L31 -10L32 4L20 16H-20L-34 6Z" fill="#20262e" stroke="#0e1115" strokeWidth="2"/>
   <path d="M-28 -7H20L30 1H-24Z" fill="#393f45"/>
   <Bolt p={pt(-18,-7)} r={5}/><Bolt p={pt(16,-6)} r={5}/>
  </g>}
  <path d={`M-2 -27 L15 -29 Q${crown-14} -29 ${crown} ${line-r+3} L${crown-1} ${line+r} Q12 ${line+r+3} -1 27Z`} fill={alu} stroke={black} strokeWidth={1.7}/>
  <g transform={`translate(0 ${line})`}>
   {dual&&<>
    {stripe(-stack-19,stack+28,u,chrome)}
    {stripe(-stack-17,20,r+2,alu)}
    <path d={`M${-stack-15} -10v-39h13v39Z`} fill="#26282c"/>
    {stripe(-stack+24,10,u+2,black)}
    {stripe(-stack+36,12,u+2,black)}
    <Bolt p={pt(-stack-7,-11)} r={4.5}/>
    <Bolt p={pt(12,-11)} r={4.5}/>
   </>}
   {stripe(dual?-stack-25:cuff-10,6,u-2,'#195389')}
   {stripe(dual?-stack-20:cuff-6,6,u*.8,'#387dc1')}
   {times(6).map(i=><path key={i} d={`M${dual?-stack-25:cuff-10} ${-u*.7+i*u*.28}h5`} stroke="#153a65" strokeWidth="1.4"/>)}
   {stripe(dual?-2:cuff,crown-(dual?-2:cuff),r-1,alu)}
   {stripe(crown-3,3,r-1,'#15171c')}
   <rect x={crown} y={-u} width={Math.max(0,xend-crown)} height={2*u} fill={chrome} strokeOpacity={.45} stroke={black} strokeWidth=".9"/>
   {!inverse&&t-crown>18&&<>
    {gold&&<g fill="#553419" opacity=".9">
      {times(5).map(i=><rect key={i} x={crown+7} y={-6+i*2.8} width={3} height={1.4}/>)}
    </g>}
    {stripe(clamp(crown+g.travel*.55,crown+12,t-6),2.2,u+1,gold?'#53351c':'#161c22')}
   </>}
   {!inverse?<g>
    <path d={`M${t} ${-r}h${span*.57}l28 ${step}H${l+8}q6 0 6 5v${2*small-10}q0 5 -5 5H${l-5}L${t+span*.57+28} ${small}l-28 ${step}H${t}Z`} fill={paint} stroke={edge} strokeWidth={1.15}/>
    {stripe(t-5,7,r+.3,alu)}
    {stripe(t,17,r+1.1,paint)}
    {stripe(t+17,2,r+.8,edge)}
    {stripe(l+13,6,Math.min(12,r-4),alu)}
    {stripe(l+18,13,Math.min(10.5,r-5),alu)}
    {stripe(l+30,2,Math.min(10,r-5),'#10151b')}
    <g transform={`translate(${t} 0) scale(1 ${arch})`}>
     <path d={`M1 ${r-7}Q3 ${r+7} -59 ${r+22}l-5 13 Q15 ${r+26} 42 ${r-5}L19 ${r-8}Z`} fill={paint} stroke={edge} strokeWidth={1.45}/>
     <path d={`M3 ${r-4}Q-8 ${r+10} -57 ${r+25}l-1 3Q1 ${r+17} 17 ${r-3}Z`} fill={pale} opacity=".55"/>
     <path d={`M19 ${r+1}Q-4 ${r+23} -56 ${r+30}Q-6 ${r+26} 28 ${r-1}Z`} fill={edge}/>
     {reverse&&<path d={`M2 ${r+3}Q-34 ${r+20} -45 ${r+24}L-8 ${r+15}Z`} fill="#252e39"/>}
    </g>
    {(fox&&r>21)&&<>
     <path d={`M${t+44} ${-r+1}l3 -7h10l3 7Z`} fill={edge}/>
     <Bolt p={pt(t+52,-r-5)} r={4}/>
    </>}
   </g>:<>
    {stripe(crown-4,Math.max(4,t-crown+4),r,paint)}
    {stripe(t-8,10,r+2,alu)}
    {stripe(t-1,5,r+.4,black)}
    {stripe(crown+33,6,r+1.2,alu)}
    {stripe(t-69,6,r+1.2,alu)}
    <path d={`M${l} ${-r}H${l-208}l-10 8v27l15 7h25l-12 -14h88l9 14H${l}Z`} fill={alu} stroke="#111519" strokeWidth="1.8"/>
    <path d={`M${l-201} ${-r+5}h154l-18 5h-110Z`} fill="#60646b"/>
    {times(3).map(i=><rect key={i} x={l-192+i*13} y="-9" width={8} height={14} rx="2" fill="#131619"/>)}
    <Bolt p={pt(l-28,-5)} r={4.5}/><Bolt p={pt(l-48,-5)} r={4.5}/>
   </>}
   <g transform={`translate(${base} 0) scale(1 -1)`} fontFamily="Inter,Arial,sans-serif">
    {spec?<g>
     <path d={`M0 ${-r+3}h55l-8 8H-5Z M65 ${-r+3}h23l-8 8H58Z`} fill={accent} opacity=".83"/>
     <text x="1" y={r*.63} fontWeight="900" fontSize={r*1.44} textLength="52" lengthAdjust="spacingAndGlyphs" fill={decal} transform="skewX(-10)">{letter}</text>
     {tag&&<text x="60" y={r*.63} fontWeight="840" fontSize={r*.71} fill={decal}>{tag}</text>}
     {times(3).map(i=><path key={i} d={`M${decalLen-29+i*9} ${r*.53}l6 -18h5l-6 18Z`} fill={decal} opacity={.5+i*.18}/>)}
     <path d={`M0 ${r-3}h${decalLen-32}`} stroke={decal} strokeWidth="1.4"/>
    </g>:<>
     {times(3).map(i=><path key={i} d={`M${i*9} ${-r*.69}l-16 ${r*1.38}h6l16 ${-r*1.38}Z`} fill={accent} opacity={.5+i*.21}/>)}
     <text x="29" y={r*.51} fontWeight="850" fontSize={r*1.36} textLength={decalLen*.63} lengthAdjust="spacingAndGlyphs" transform="skewX(-9)" fill={decal}>{letter}</text>
     {tag&&<text x="30" y={r*.83} fontWeight="730" fontSize={r*.32} letterSpacing="1.5" fill={decal}>{tag}</text>}
    </>}
   </g>
   <path d={`M${l-38} ${small-6} Q${l-24} ${lug*.75} ${l-12} ${lug+10}a17 17 0 0 0 27 -8l-1 -16 -5 -8L${l+8} ${small-5}Z`} fill={inverse?alu:paint} stroke={inverse?black:edge} strokeWidth={1.3}/>
   <path d={`M${l-29} ${small-2}l23 ${lug-small+5}`} stroke={pale} opacity=".65" strokeWidth="2" strokeLinecap="round"/>
   {fox&&!reverse&&<path d={`M${l+9} ${lug-10}h14v19h-13Z`} fill={inverse?alu:paint} stroke={edge} strokeWidth="1.5"/>}
   <Disc p={pt(l,lug)} r={g.forkAxle===20?15:13} fill={alu} stroke={black} w={1.4}/>
   <Disc p={pt(l,lug)} r={g.forkAxle===20?11:9} fill={'url(#'+ring+')'} stroke="#111" w={1.1}/>
   <Bolt p={pt(l,lug)} r={g.forkAxle===20?8.6:7.1} c="#4f5861"/>
  </g>
 </g>
}
export function ForkPortrait({g,paint,uid,stack=125,stroke=0,angle=18}:{g:G,paint:string,uid:string,stack?:number,stroke?:number,angle?:number}){
 const l=(g.forkMode==='axial'?g.forkLength:Math.sqrt(Math.max(1,g.forkLength**2-g.rake**2)))-stroke
 const ext=g.forkModel==='fox40'?stack+45:61
 const mid=(l-ext+36)/2
 const ca=Math.cos(angle*Math.PI/180),sa=Math.sin(angle*Math.PI/180)
 const height=(l+ext+78)*ca+90*sa,width=(l+ext+60)*sa+133
 return <svg className="forkPortrait" viewBox={`${-width/2} ${-height/2} ${width} ${height}`} role="img" aria-label="Fork side view">
  <g transform={`rotate(${90-angle}) scale(1 -1) translate(${-mid} -21)`} strokeLinejoin="round">
   <rect x={-ext} y="-14" width={ext} height={28} fill="#353c45"/>
   <path d="M-48 -14L-5 -20H6V20H-5L-48 14Z" fill="#252932"/>
   <path d={`M${-ext} 4h${ext}v4h${-ext}Z`} fill="#525863"/>
   <ForkArt g={g} l={l} stack={stack} c={paint} uid={uid}/>
  </g>
 </svg>
}
