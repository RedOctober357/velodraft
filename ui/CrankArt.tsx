import React from 'react'
import {G,V} from './types'
import {armPaint,armStyle} from './driveParts'
import {At,Line,Bolt,Disc,ringPts} from './vectorParts'
import {pt,angle,vec,off,linePath,times,shade,O,clamp,compact} from './math'

function Aluminum({id,base}:{id:string,base:string}){
 const blend=(x:number)=>shade(base,x)
 return <linearGradient id={id} x1=".08" x2=".12" y1="1" y2="0">
   {[-.52,-.15,.38,.14,.01,-.22,.03,-.45].map((v,i)=><stop key={i} offset={[0,.03,.11,.18,.55,.84,.93,1][i]} stopColor={blend(v)}/>)}
 </linearGradient>
}
function Arm({g,pedal,uid,back}:{g:G,pedal:V,uid:string,back:boolean}){
 const a=armStyle(g),carbon=a==='xx',x0=a==='x0',xtr=a==='xtr',alu=a==='gx',classic=a==='classic'
 const fit=a==='fit',broad=fit||alu||x0||a==='road',L=g.crank,h=classic?15:a==='road'?26:fit?17:20
 const tip=broad?16:classic?12.6:14.2,base=armPaint[a],finish=back?shade(base,-.23):base
 const hole=x0&&L>=115?`M32 8.9 Q28 8 30 1 L33 -8.6 Q34 -11 40 -10.5 L${L*.47} -7 Q${L*.5} -6 ${L*.47-2} -1 L${L*.39} 7 Q${L*.365} 9 55 9Z`:''
 const holes=clamp(Math.round(g.pedalHoles),1,15)
 const center=fit?L-(holes-1)*g.holeStep:0
 const face=`M0 ${h} C${L*.31} ${h+1} ${L*.48} ${tip-1} ${L} ${tip} A${tip} ${tip} 0 0 0 ${L} ${-tip} Q${L*.51} ${-tip+.2} 0 ${-h} A${h} ${h} 0 0 0 0 ${h} Z`
 const paint=uid+'-arm-'+(back?'l':'r')
 const lettering=({gx:'GX',x0:'X0',xx:g.crankMount.includes('SL')?'XX SL':'XX',xtr:'XTR',xt:'XT',deore:'DEORE','90':'90','70':'70',road:'',fit:'',classic:'',mtb:''})[a]
 return <At p={O} a={angle(pedal)} data-arm={a}>
  <defs>
    <Aluminum id={paint} base={finish}/>
    <Aluminum id={paint+'-steel'} base="#aeb4bb"/>
    <clipPath id={paint+'-clip'}><path d={face+' '+hole} clipRule="evenodd"/></clipPath>
    {carbon&&<pattern id={paint+'-weave'} width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
       <path d="M0 0h2v2h-2zm2 2h2v2h-2z" fill="#96a5b7" opacity={.14}/>
       <path d="M2 0h2v2H2zM0 2h2v2H0z" fill="#080e18" opacity={.34}/>
    </pattern>}
  </defs>
  <path d={face+' '+hole} fillRule="evenodd" fill={`url(#${paint})`} stroke="#12171e" strokeWidth={1.35}/>
  <g clipPath={`url(#${paint}-clip)`}>
   {carbon&&<rect x="-24" y="-25" width={L+51} height="50" fill={`url(#${paint}-weave)`}/>}
   {xtr&&<path d="M-24 -23 V24 H26 L56 -23 Z" fill={`url(#${paint}-steel)`}/>}
   {alu&&<path d="M21 -8L26 10H67L60 -11H27Z" fill="#242a32" opacity=".84"/>}
   {back&&L>=100&&!x0&&!fit&&<path d={`M27 -10Q${L*.5} -8 ${L-25} -7 Q${L-9} 0 ${L-25} 7 L31 11Z`} fill="#070d15" opacity=".45"/>}
   {x0&&<path d={hole} fill="none" stroke="#10141c" strokeWidth="5"/>}
   {x0&&<path d="M29 8 L32 -8 Q33 -12 41 -11 L73 -8" fill="none" stroke="#949caa" strokeWidth="1.1"/>}
   {a==='90'&&<path d={`M24 1 L${L*.68} -8 L${L*.79} -4 L44 9Z`} fill="#0f151a"/>}
   {(a==='70'||a==='deore')&&<path d={`M27 11H${L*.75}L${L*.52} 6 H21Z`} fill="#0c111b" opacity=".56"/>}
   {carbon&&[0,1,2,3].map(i=><path key={i} d={`M${L*.49+i*12} -17l12 34h8l-12 -34Z`} fill="#92a1b3" opacity={i%2?.09:.24}/>)}
   {classic&&<path d={`M19 -5.5Q8 0 19 5.5 L${L-18} 4 Q${L-10} 0 ${L-18} -4Z`} fill="#5c656d" stroke="#dde2e6" strokeWidth={.9}/>}
   <path d={`M-13 10Q-9 ${h} 8 ${h-2.4} Q${L*.6} ${tip-1.5} ${L} ${tip-2.6}`} stroke={xtr?'#e3e5e7':'white'} opacity={x0||xtr?.67:.35} fill="none" strokeWidth=".95"/>
   <path d={`M0 ${-h+3} L${L} ${-tip+1.8}`} stroke="#050910" opacity=".63" strokeWidth="1.4"/>
   {!back&&lettering&&L>=103&&<g transform={`translate(${x0?L*.58:xtr?L*.41:alu?43:L*.32} ${xtr?-4:0}) scale(1 -1)`}>
    <text x={0} y={xtr?5:3.5} fontSize={xtr?18:a==='xt'?16:11} letterSpacing={.7} fontWeight="820" fontStyle="italic" fill={xtr?'#adaaa4':x0?'#7e8d9c':'#d1d6dd'} textAnchor="middle">{lettering}</text>
   </g>}
   {fit&&<path d={`M${center-8} -11H${L+7}M${center-8} 11H${L+7}`} stroke="#222c36" strokeWidth="1"/>}
  </g>
  {g.armBoot>0&&<g>
    <path d={`M${L+tip-g.armBootSpan} ${tip+1}L${L-10} ${tip+g.armBoot} H${L}a${tip+g.armBoot} ${tip+g.armBoot} 0 0 0 0 ${-2*(tip+g.armBoot)} H${L+tip-g.armBootSpan} l-5 6Z`} fill="#161c23" stroke="#060b10" strokeWidth={1}/>
    {times(3).map(i=><path key={i} d={`M${L-20+i*3} -9l3 18`} stroke="#404855" strokeWidth="1.2"/>)}
  </g>}
  {times(holes).map(i=>{
    const x=L-i*g.holeStep
    if(x<0)return null
    return <At key={i} p={pt(x,0)}>
       <Disc r={fit?5.2:7.65} fill={`url(#${paint}-steel)`} stroke="#1a2025" w={.9}/>
       <Disc r={fit?3.85:6.1} fill="#10161b" stroke={carbon?'#d5dce3':'#454853'} w={1.2}/>
       {fit&&!back&&<text transform="scale(1 -1)" y={-7} fontSize={3.2} fill="#17212a" fontWeight="700" textAnchor="middle">{compact(x)}</text>}
    </At>
  })}
  <Disc r={classic?11:14} fill={carbon||classic||xtr?`url(#${paint}-steel)`:'#21262c'} stroke="#0b1117" w={1}/>
  <Disc r={xtr?10:11} fill="#171d23" stroke="#757c87" w={.85}/>
  <Disc r={8.6} fill="#303843" stroke="#080c13" w={.8}/>
  {xtr||a==='xt'||a==='deore'?<Disc r={7.65} fill="#0b1015" stroke="#c1c4ca" w={.9}/>:<path d={linePath(ringPts(5.2,6),true)} fill="#070c12" stroke="#656e78" strokeWidth={.6}/>}
 </At>
}

// Radial segments stay concentric at every chainring size.
function Guard({r,polished}:{r:number,polished:boolean}){
 const sector=(outer:number,inner:number,start:number,end:number)=>{
    const arc=times(20).map(n=>start+(end-start)*n/19)
    return linePath([...arc.map(a=>vec(a,outer)),...arc.reverse().map(a=>vec(a,inner))],true)
 }
 return <g>
   <path d={sector(r+8,r-11,-39,39)+' '+sector(r+4.9,r-2.5,-29,-4)+' '+sector(r+4.9,r-2.5,4,29)} fillRule="evenodd" fill={polished?'#c5ced7':'#252932'} stroke="#10151b" strokeWidth="1.2"/>
   <path d={sector(r+7,r+6,-38,38)} fill={polished?'#f3f6f7':'#575f6a'}/>
   {[-32,32].map(n=><Bolt key={n} p={vec(n,r-6)} r={2.5}/>)}
 </g>
}
export function CrankArt({g,pedal,uid,back=false,ringRadius,pedals=true}:{g:G,pedal:V,uid:string,back?:boolean,ringRadius:number,pedals?:boolean}){
 const arm=armStyle(g)
 const classic=arm==='classic',cross=arm==='road',spider=g.crankBcd>0
 const steel=classic?'#bcc4cc':cross?'#343b41':'#222a31'
 const n=clamp(Math.round(g.crankBolts),0,24)
 const radius=g.crankBcd/2
 const original=arm==='xtr'||arm==='xt'||arm==='deore'
 const center=angle(pedal)
 return <g>
   {!back&&<At p={O} a={center}>
      {spider?times(n).map(i=>{
        const u=360*i/n+(n===4?45:0)+(cross&&n===4?(i%2?-12:12):0)
        const w=cross?15:classic?8.5:10
        return <At key={i} p={O} a={u}>
         <path d={`M4 ${w+3} Q${radius*.63} ${w*.6} ${radius} ${w*.78} A${w*.78} ${w*.78} 0 0 0 ${radius} ${-w*.78} L5 ${-w-5}Z`} stroke="#151d24" strokeWidth={1} fill={steel}/>
         <path d={`M8 ${w} L${radius} ${w*.56}`} stroke="#c8d4d9" strokeWidth={1} opacity=".48"/>
         <Bolt p={pt(radius,0)} r={5.1}/>
        </At>
      }):<>
       <Disc r={Math.min(28,ringRadius*.6)} fill="#151b21" stroke="#363d46" w={1.65}/>
       {original&&times(15).map(i=><path key={i} transform={`rotate(${i*24})`} d="M22 -1v2h-3v-2Z" fill="#686f74"/>)}
      </>}
      {g.armGuard&&[90,270].map(n=><At p={O} key={n} a={n}><Guard r={ringRadius} polished={arm==='xx'}/></At>)}
   </At>}
   <Arm g={g} pedal={pedal} uid={uid} back={back}/>
   {pedals&&<At p={pedal} a={-g.ankleAngle}>
     <path d="M-47 -6L-44 -10L-18 -9L-12 -6L12 -6L18 -9L44 -10L47 -5V5L44 10L18 9L12 6H-12L-18 9L-44 10L-47 6Z" fill={back?'#454e5b':'#252e38'} stroke="#131d27" strokeWidth={1.55}/>
     {[-1,1].map(z=><g key={z} transform={`scale(${z} 1)`}>
       <path d="M13 0L19 4H39V-4H19Z" fill="#10161c" stroke="#47515d" strokeWidth={1.1}/>
       {[21,32,41].map(x=><path key={x} d={`M${x} -9v-3.4M${x} 9v3.4`} stroke="#1a252e" strokeWidth="2.25"/>)}
     </g>)}
     <Bolt r={5.8}/>
   </At>}
 </g>
}
