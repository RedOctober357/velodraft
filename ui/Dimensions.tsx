import React from 'react'
import {V,Scene,DimKey,Prefs} from './types'
import {O,pt,off,mid,add,sub,mul,perp,unit,polar,angle,vec,fmt,fmtU,dist,clamp,xy,compact} from './math'
import {At,Line,Disc} from './RunningGear'
import {nameDim} from './Controls'
export function Caption({p,text,u=1,c='#185ad0',pick,small=false,label='',tone='blue'}:{p:V,text:string,u?:number,c?:string,pick?:()=>void,small?:boolean,label?:string,tone?:'blue'|'plain'|'orange'}){
 const width=text.length*(small?6.9:7.7)+12,h=small?18:22
 return <g transform={`translate(${p.x} ${p.y}) scale(${u} ${-u})`} onClick={pick?e=>{e.stopPropagation();pick()}:undefined} className={pick?'dimtag':''}>
  {label&&<title>{label}</title>}
  <rect x={-width/2} y={-h/2} width={width} height={h} rx="4" fill={tone==='blue'?'#f1f6ff':'white'} stroke={tone==='blue'?'#bcd3fa':'#dae2ea'} strokeWidth=".85"/>
  <text fill={c} fontSize={small?11:12.5} fontWeight="500" fontFamily="IBM Plex Mono,Consolas,monospace" y={small?3.7:4} textAnchor="middle">{text}</text>
 </g>
}
export function Arrow({a,b,c='#4175bc',u=1,w=1,both=true}:{a:V,b:V,c?:string,u?:number,w?:number,both?:boolean}){
 const d=angle(sub(b,a)),long=dist(a,b)>13*u
 return <g fill={c}><Line a={a} b={b} w={w*u} c={c}/>
 {long&&<><At p={b} a={d}><path d="M0 0L-8 2.7L-7 0L-8 -2.7Z" transform={`scale(${u})`}/></At>
 {both&&<At p={a} a={d+180}><path d="M0 0L-8 2.7L-7 0L-8 -2.7Z" transform={`scale(${u})`}/></At>}</>}
 </g>
}
export function Dimension({a,b,dir,da=0,text,u=1,c='#3166af',at=.5,pick,small,label,ext=true}:{a:V,b:V,dir?:'x'|'y',da?:number,text:string,u?:number,c?:string,at?:number,pick?:()=>void,small?:boolean,label?:string,ext?:boolean}){
 const n=mul(unit(perp(sub(b,a))),da)
 const p=dir==='x'?pt(a.x,da):dir==='y'?pt(da,a.y):add(a,n),q=dir==='x'?pt(b.x,da):dir==='y'?pt(da,b.y):add(b,n)
 const line=(from:V,to:V)=>{
    let v=mul(unit(sub(to,from)),u*5)
    return <Line a={add(from,v)} b={add(to,v)} w={.92*u} c={c} strokeDasharray={`${4*u} ${3*u}`} opacity=".73"/>
 }
 const short=dist(p,q)<(text.length*7.3+22)*u
 const dest=short?off(q,(text.length*4+13)*u,4*u):mid(p,q,at)
 return <g>{ext&&<>{line(a,p)}{line(b,q)}</>}
   <Arrow a={p} b={q} c={c} u={u}/>
   {short&&<Line a={q} b={dest} c={c} w={u}/>}
   <Caption p={dest} text={text} u={u} c={c} small={small} pick={pick} label={label}/>
 </g>
}
export function Dimensions({scene,prefs,scale,pick}:{scene:Scene,prefs:Prefs,scale:number,pick?:(key:DimKey)=>void}){
 const {p,m}=scene.s,g=scene.doc.design.g
 const ground=-m.bbHeight
 const height=Math.max(p.bar.y+65,p.hands.y+44,p.steerTop.y+22,p.saddle.y+12,p.front.y+g.frontDia/2)
 const u=clamp(1/scale,.45,5.75)
 const show=(k:DimKey)=>prefs.dims.includes(k)
 const click=(k:DimKey)=>pick&&(()=>pick(k))
 const val=(k:DimKey)=>fmtU(m[k],prefs.unit,prefs.digits)
 const line=(k:DimKey,a:V,b:V,d:number,dir?:'x'|'y',at=.5)=>show(k)?<Dimension a={xy(a)} b={xy(b)} da={d} dir={dir} u={u} text={val(k)} at={at} pick={click(k)} label={nameDim[k]}/>:null
 const arc=(k:'seatAngle'|'headAngle',base:V,size:number,left:boolean)=>{
   if(!show(k))return null
   let a=m[k],c='#215fb7',d=left?180:0,sign=left?-1:1
   let first=polar(base,d,size),last=polar(base,d+sign*a,size)
   let label=polar(base,d+sign*a*(k==='seatAngle'?.8:.53),size+23*u)
   return <g>
    {[d,d+sign*a].map(n=><Line key={n} a={base} b={polar(base,n,size+12*u)} c={c} w={u} strokeDasharray={`${4*u} ${3*u}`}/>)}
    <path d={`M${first.x} ${first.y} A${size} ${size} 0 0 ${left?0:1} ${last.x} ${last.y}`} stroke={c} fill="none" strokeWidth={1.1*u}/>
    <Disc p={last} r={2.5*u} fill={c}/><Disc p={first} r={2.5*u} fill={c}/>
    <Caption p={label} text={fmt(a,prefs.digits)+'°'} u={u} c={c} pick={click(k)} label={nameDim[k]}/>
   </g>
 }
 const ttVirtual=pt(p.ttB.x-m.topLength,p.ttB.y)
 return <g className="dimensions" fill="none">
  {line('reach',O,p.htTop,height+64,'x')}
  {line('stack',O,p.htTop,p.htTop.x*.36,'y',.52)}
  {line('wheelbase',p.rear,p.front,ground-74,'x')}
  {line('frontCenter',O,p.front,-182)}
  {line('chainstay',p.rear,O,-184)}
  {line('chainX',p.rear,O,ground+52,'x')}
  {line('barX',O,p.bar,height+143,'x')}
  {line('barY',O,p.bar,p.htTop.x+325,'y')}
  {line('headLength',p.htBottom,p.htTop,-72)}
  {line('seatCC',p.seatOrigin,p.ttA,78)}
  {line('seatCT',p.seatOrigin,p.stTop,116)}
  {line('topLength',ttVirtual,p.ttB,p.ttB.y+104,'x')}
  {line('actualTop',p.ttA,p.ttB,-60)}
  {line('downLength',p.dtA,p.dtB,-66)}
  {line('saddleHeight',O,p.saddle,160)}
  {line('saddleDrop',p.saddle,p.bar,-55,'y')}
  {line('forkAC',p.crown,p.front,104)}
  {line('bbHeight',pt(0,ground),O,82,'y')}
  {line('drop',O,p.rear,-159,'y')}
  {line('trail',p.contact,p.trail,ground-35,'x')}
  {line('standover',pt(p.stand.x,ground),p.stand,p.stand.x+25,'y')}
  {arc('seatAngle',O,126,true)}
  {arc('headAngle',mid(p.htBottom,p.front,.4),99,true)}
 </g>
}

