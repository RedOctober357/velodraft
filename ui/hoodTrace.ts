import {useState,useEffect} from 'react'
import {rpc,errorText} from './bridge'
import type {Design,V,Hood} from './types'
import type {Feature} from './stepFaces'
import {axlePoint} from './hardwareFit'
import {pt} from './math'

export type Role='cs'|'ss'
export type TraceSpec={
 points:V[],target:Role|'both',through:boolean,
 width:number,inner:number,wall:number,locked:boolean,diameter:number
}
export type Traces=Partial<Record<Role,TraceSpec>>
export type TraceFit={
 center:V,clock:number,arc:number,od:number,chord:number,rise:number,centerShift:number,
 measuredOd:number,measuredArc:number,measuredCenter:V,peakError:number,
 body:Pick<Hood,'x'|'y'|'clock'|'arc'|'od'>,
 checks:{index:number,error:number,radial:number,inside:boolean,nearest:V}[]
}
export type Calibration={zero?:V,scale:number,reverse:boolean}
type Reading={key:string,fit?:TraceFit,problem?:string}
export function asAxle(p:V,{zero,scale,reverse}:Calibration):[number,number]{
 return [(p.x-zero!.x)*scale*(reverse?-1:1),(zero!.y-p.y)*scale]
}
export function onPage(p:V,{zero,scale,reverse}:Calibration){
 return pt(zero!.x+(reverse?-1:1)*p.x/scale,zero!.y-p.y/scale,p.z)
}

// Keep the picks in page coordinates until the picker closes. A scale
// correction or a moved axle must also update a previously traced cylinder.
export function useTrace(design:Design,cal:Calibration,spec?:TraceSpec){
 const [last,read]=useState<Reading>()
 const key=cal.zero&&cal.scale>0&&spec&&spec.points.length>=3?JSON.stringify({
   points:spec.points.map(p=>asAxle(p,cal)),diameter:spec.locked?spec.diameter:undefined
 }):''
 useEffect(()=>{
    let live=true
    if(key)rpc<TraceFit>('trace_hood',{design,trace:JSON.parse(key)}).then(
       fit=>{if(live)read({key,fit})},e=>{if(live)read({key,problem:errorText(e)})})
    return ()=>{live=false}
 },[key,design])
 return last?.key===key?last:{key}
}

export function traceSeat(d:Design,id:string,cal:Calibration,t:TraceSpec,fit:TraceFit,pin:V|undefined,inset:number):Feature{
 const p=t.through?onPage(fit.center,cal):pin??onPage(axlePoint(d.g,id),cal)
 return {
    pick:{n:-1,kind:'hood',wall:t.wall,useB:false},
    pin:pt(p.x,p.y,t.through?t.inner+t.width/2:-inset),bodyCenter:fit.body,
    width:t.width,inner:t.inner,clock:fit.clock,arc:fit.arc,od:fit.od,elevation:0,splay:0
 }
}

export const stepsOnArc=['Click one end of the outer arc.','Click a point near the middle of the curve.','Click the other end of the arc.','Click another point on the edge to check the fit.']
export const roles=['cs','ss'] as const
export function makeTrace(target:Role,pad?:Hood,demo=false):TraceSpec{
 return {points:[],target,through:demo,locked:false,diameter:pad?.od??(demo?36:0),
   width:demo?28:pad?.width??0,inner:demo?-23:pad?.inner??0,wall:demo?2:pad?.thickness??0}
}

// Two original, separate 90° arcs on a flat teaching part. The six
// circles are pick marks, so the demonstration is repeatable at any zoom.
export function practiceHood(){
 const dots=[1,-1].flatMap(s=>[[80,43+10*s],[62+Math.SQRT1_2*18,43+s*(10+Math.SQRT1_2*18)],[62,43+28*s]])
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="90mm" height="86mm" viewBox="0 0 90 86">
 <path d="M8 43 Q8 32 16 30 L62 15 A18 18 0 0 1 80 33 L80 53 A18 18 0 0 1 62 71 L16 56 Q8 54 8 43Z" stroke="#465673" stroke-width=".42" fill="#dfe8f0"/>
 <path d="M62 17 A16 16 0 0 1 78 33 H80 V53 H78 A16 16 0 0 1 62 69 M62 15V17 M62 69V71" stroke="#526786" stroke-width=".34" fill="none"/>
 <circle cx="19" cy="43" r="6" stroke="#344765" stroke-width=".42" fill="white"/>
 <path d="M11 43H27 M19 35V51" stroke="#526786" stroke-width=".25"/>
 <path d="M33 33 L52 27 V59 L33 53 Z" fill="white" stroke="#627891" stroke-width=".36"/>
 ${dots.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="1.15" stroke="white" stroke-width=".34" fill="${i<3?'#0069be':'#b64517'}"/>`).join('')}
 </svg>`
 return new File([svg],'Practice hood.svg',{type:'image/svg+xml'})
}
