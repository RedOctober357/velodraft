import type {Style,TubeModel,Scene} from './types'
import {activeIds,shopName} from './types'
import {clamp} from './math'
import {sectionAt,type Cross} from './sections'
import {tubePaint} from './paint'
import {endNames} from './stock'

export type Mask={tube:string,kind:'band'|'split'|'fade',from:'A'|'B',toward?:'A'|'B',at:number,width:number,color:string}
export const colorEnd=(m:Mask)=>m.toward??(m.from==='A'?'B':'A')
export const maxMasks=32
export const finishTube=(id:string)=>/^(?:tt|dt|ht|st|brace|csL?|ssL?|x[1-8])$/.test(id)
export const maskKinds={band:'Band',split:'Split',fade:'Fade'}
export const maskRows=(s:Style):Mask[]=>Array.isArray(s.paintMasks)?s.paintMasks.slice(0,maxMasks).filter(m=>
 m&&finishTube(m.tube)&&['A','B'].includes(m.from)&&(m.toward==null||['A','B'].includes(m.toward))&&['split','fade','band'].includes(m.kind)&&
 Number.isFinite(m.at)&&m.at>=0&&m.at<=20000&&Number.isFinite(m.width)&&m.width>=.1&&m.width<=600&&/^#[0-9a-f]{6}$/i.test(m.color)
):[]
export const placement=(t:TubeModel,m:Mask)=>{
 const at=m.from==='A'?m.at:t.length-m.at
 const half=m.kind==='split'?0:m.width/2
 const lo=at-half,hi=at+half
 const fits=lo>=-1e-6&&hi<=t.length+1e-6
 // On a split the unpainted edge of a 10 mm strip sits immediately
 // against the transition. Its width is independent of the paint span.
 const start=m.kind==='split'&&colorEnd(m)==='B'?lo-10:lo
 const stop=m.kind==='split'&&colorEnd(m)==='A'?hi+10:hi
 return {at,lo,hi,start,stop,fits}
}
export function seatBands(t:TubeModel,s:Style):Mask[]{
 if(t.id!=='st'||s.stripeType==='none')return []
 const at=t.length*s.stripeAt/100,width=s.stripeWidth
 const band:Mask={tube:'st',kind:'band',at,from:'A',width,color:s.stripeColor}
 return s.stripeType==='double'?[band,{...band,at:at+width*1.2,width:width*.4}]:[band]
}

// Reserve a visible stretch of tube on the first click. Placement stays
// editable, and the separate form check decides whether a flat guide fits.
export function openBand(t:TubeModel,s:Style,width:number,art?:{at:number,w:number,h:number,held:boolean}){
 const first=Math.max(0,t.rimA?.hi||0),last=t.length-Math.max(0,t.rimB?.hi||0)
 const occupied:[number,number][]=t.bends.map(b=>[b.run,b.run+b.arc])
 for(const m of [...maskRows(s),...seatBands(t,s)]){
    if(m.tube!==t.id)continue
    const p=placement(t,m)
    occupied.push([p.start,p.stop])
 }
 if(art&&!art.held){
    const half=(t.id==='ht'?art.h:art.w)*.5
    occupied.push([art.at-half,art.at+half])
 }
 let best=0,point=t.length*.5,a=first
 for(const [lo,hi] of [...occupied.sort(([i],[j])=>i-j),[last,last]]){
    const b=Math.min(lo,last)
    if(b-a>best&&b-a>=width+4){best=b-a;point=(a+b)/2}
    a=Math.max(a,hi)
 }
 return Math.round(point*10)/10
}

// The exact perimeter is the sum of the tangent flats and the four
// elliptical corners. This also covers a zero-radius rectangular profile.
export function developedPerimeter(shape:Cross){
 const x=shape.flatH||0,y=shape.flatW||0,a=shape.h*.5-x,b=shape.w*.5-y
 if(Math.abs(a-b)<1e-9)return 4*(x+y)+2*Math.PI*a
 let arc=0
 const n=256,step=Math.PI/2/n
 for(let j=0;j<=n;j++){
   arc+=(j===0||j===n?1:j%2?4:2)*Math.hypot(a*Math.sin(j*step),b*Math.cos(j*step))
 }
 return 4*(x+y+arc*step/3)
}
export function surfaceCheck(t:TubeModel,start:number,stop:number){
 if(start<0||stop>t.length||stop<start)return 'Outside tube'
 if(!t.form_ok||!t.pattern_ok||t.target_a&&!t.rimA||t.target_b&&!t.rimB)return 'Check joint'
 if(start+1e-6<(t.rimA?.hi??0)||stop-1e-6>t.length-(t.rimB?.hi??0))return 'Inside miter'
 if(t.bends.some(b=>start<b.run+b.arc-1e-6&&stop>b.run+1e-6))return 'Across bend'
 const shape=sectionAt(t,start)
 const different=(q:Cross)=>(['w','h','flatH','flatW'] as const).some(k=>Math.abs((shape[k]||0)-(q[k]||0))>1e-5)
 if(different(sectionAt(t,stop))||t.stations.some(q=>q.d>start&&q.d<stop&&different(q)))return 'Changing section'
 return ''
}
export function planMask(t:TubeModel|undefined,m:Mask){
 if(!t)return {check:'Tube off',at:undefined,start:undefined,stop:undefined,around:undefined}
 const p=placement(t,m)
 const check=!p.fits?'Outside tube':m.kind==='split'&&(p.start<0||p.stop>t.length)?'Guide crosses end':surfaceCheck(t,p.start,p.stop)
 const around=check?undefined:developedPerimeter(sectionAt(t,p.at))
 return {...p,check,around}
}
export function finishRows({doc,s}:Scene){
 const ids=activeIds(doc.design,s)
 const bands=s.tubes.st?seatBands(s.tubes.st,doc.style):[]
 const rows=maskRows(doc.style)
 return [...rows,...bands].map((m,i)=>{
   const t=ids.includes(m.tube)?s.tubes[m.tube]:undefined
   const ends=t?endNames({doc,s},m.tube):['A','B']
   const plan=planMask(t,m)
   return {m,i,t,ends,name:shopName(m.tube),n:i<rows.length?String(i+1):'S'+(i-rows.length+1),...plan}
 })
}
export type FinishRow=ReturnType<typeof finishRows>[number]
const mix=(base:string,ink:string,t:number)=>{
 if(t<=0)return base
 if(t>=1)return ink
 const a=parseInt(base.slice(1),16),b=parseInt(ink.slice(1),16)
 return '#'+[16,8,0].map(i=>Math.round((a>>i&255)*(1-t)+(b>>i&255)*t).toString(16).padStart(2,'0')).join('')
}
export function paintLayers(t:TubeModel,s:Style,bands=false){
 const masks=maskRows(s).filter(m=>m.tube===t.id&&placement(t,m).fits)
 if(bands)masks.push(...seatBands(t,s))
 const layers=masks.map(m=>({...m,...placement(t,m)}))
 const color=tubePaint(s,t.id)
 const fade=s.finish==='fade'&&!s.paintTubes?.[t.id.replace(/^(cs|ss)L$/,'$1')]
 const u=t.length*clamp(s.fadeAt/100-.23,0,1),v=t.length*clamp(s.fadeAt/100+.23,0,1)
 const at=(d:number)=>{
    let c=fade&&v>u?mix(color,s.accent,(d-u)/(v-u)):color
    for(const m of layers){
      if(m.kind==='band'){
         if(d>=m.lo&&d<=m.hi)c=m.color
      }else{
         const a=m.kind==='split'?Number(d>=m.at):clamp((d-m.lo)/m.width,0,1)
         c=mix(c,m.color,colorEnd(m)==='B'?a:1-a)
      }
    }
    return c
 }
 // Sample only transitions. Duplicate stops on either side of a sharp
 // break keep the same edge in the small ruler, side drawing and mesh.
 const edges=[0,t.length]
 const ramp=(lo:number,hi:number)=>{
   for(let j=0;j<=20;j++)edges.push(lo+(hi-lo)*j/20)
 }
 if(fade)ramp(u,v)
 for(const m of layers){
    if(m.kind==='fade')ramp(m.lo,m.hi)
    else edges.push(m.lo,m.hi)
 }
 const stations=[...new Set(edges.filter(v=>v>=0&&v<=t.length))].sort((a,b)=>a-b)
 const stops=stations.flatMap((d,i)=>{
    const prev=stations[i-1]??d,next=stations[i+1]??d
    const before=at(d-Math.min(1e-6,.5*(d-prev))),after=at(d+Math.min(1e-6,.5*(next-d)))
    const result=[]
    if(i&&before!==after)result.push({d,c:before})
    if(i!==stations.length-1||after===before)result.push({d,c:after})
    return result
 })
 return {color,layers,fade,at,stations,stops}
}
