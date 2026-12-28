import type {TubeModel,V,G,ExtraTube} from '../types'
import {xy} from '../math'
import {section,skinPoint} from './model'

// A side profile is the visible half of the intersection, not the end
// seen square to the cutter. Never substitute this projection for a wrap.
// The reference plane is perpendicular to the side tangent. Positive
// sin(theta) is the drive side at BOTH ends, even on a drifting stay.
export function fittedSide(t:TubeModel,side=1){
 const count=t.stations.length,raw=t.outlines
 const fallback={outline:raw,top:raw.slice(0,count),a:[] as V[],b:[] as V[]}
 if(!t.rimA&&!t.rimB||/^(cbr|sbr|fcL?)$/.test(t.id)||raw.length!==2*count)return fallback
 const edge=(endB:boolean)=>{
   const p=endB?t.rimB:t.rimA
   if(!p)return []
   const base=section(t,endB?t.length:0),n=p.depths.length-1
   if(base.w.z<1e-6)return []
   return Array.from({length:n/2+1},(_,i)=>xy(skinPoint(base,p,endB,side===1?i:n-i,n).face))
 }
 const a=edge(false),b=edge(true)
 if(!a.length&&!b.length)return fallback
 const start=a.length?t.rimA!.hi:-Infinity,stop=b.length?t.length-t.rimB!.hi:Infinity
 if(start>=stop)return fallback
 const top:V[]=[],bottom:V[]=[]
 if(a.length){top.push(a[0]);bottom.push(a.at(-1)!)}
 t.stations.forEach((s,i)=>{
    if(s.d<=start+1e-7||s.d>=stop-1e-7||i===0&&a.length||i===count-1&&b.length)return
    top.push(raw[i]);bottom.push(raw[raw.length-1-i])
 })
 if(b.length){top.push(b[0]);bottom.push(b.at(-1)!)}
 return {a,b,top,outline:[...top,...b.slice(1,-1),...bottom.reverse(),...a.slice(1,-1).reverse()]}
}

// Draw each receiver first. At the BB the second tube owns the relief.
// The other side stays behind the frame in a drive-side projection.
export function sideOrder(g:G,side=1,extras:ExtraTube[]=[]){
 const far=side===1?['ssL','csL']:['ss','cs']
 const near=side===1?['cs','ss']:['csL','ssL']
 return [...far,'ht',...(g.stFirst?['st','dt']:['dt','st']),'tt','brace',...extras.map(t=>t.id),...near]
}
