import type {Pattern,StockStation,TubeModel,Tube} from './types'
import {compact} from './math'

// H is in the side plane. W is perpendicular to it. Flat extents are
// measured from the center to the tangent of a rounded corner.
export type Cross={h:number,w:number,flatH?:number,flatW?:number}
export const formed=(a:Cross)=>(a.flatH||0)>1e-8||(a.flatW||0)>1e-8
export const patternCross=(p:Pattern):Cross=>({h:p.height,w:p.breadth,flatH:p.stock.flatH,flatW:p.stock.flatW})
export const stationCross=(q:StockStation):Cross=>({
 h:q.h,w:q.w,flatH:q.shape==='box'?q.h/2-(q.radius||0):0,flatW:q.shape==='box'?q.w/2-(q.radius||0):0
})
export const crossName=(a:Cross)=>formed(a)?Math.abs(a.h-a.w)<1e-6?'Square':'Rectangle':Math.abs(a.h-a.w)<1e-6?'Round':'Oval'
export const crossSize=(a:Cross)=>!formed(a)&&Math.abs(a.h-a.w)<1e-6?'Ø '+compact(a.h,3):compact(a.h,3)+' × '+compact(a.w,3)
export const mixCross=(a:Cross,b:Cross,t:number):Cross=>({
 h:a.h+(b.h-a.h)*t,w:a.w+(b.w-a.w)*t,
 flatH:(a.flatH||0)+((b.flatH||0)-(a.flatH||0))*t,
 flatW:(a.flatW||0)+((b.flatW||0)-(a.flatW||0))*t
})
export function sectionAt(m:TubeModel,d:number){
 const list=m.stations
 const i=list.findIndex(s=>s.d>=d)
 if(i<0)return list.at(-1)!
 if(!i)return list[0]
 return mixCross(list[i-1],list[i],(d-list[i-1].d)/Math.max(1e-9,list[i].d-list[i-1].d))
}
export function stockAt(rows:StockStation[],d:number){
 const i=rows.findIndex(s=>s.at>=d)
 if(i<0)return stationCross(rows.at(-1)!)
 if(!i)return stationCross(rows[0])
 const a=rows[i-1],b=rows[i]
 return mixCross(stationCross(a),stationCross(b),(d-a.at)/Math.max(1e-9,b.at-a.at))
}
// For the joint drawing sample exactly the same generators as the solver.
// This keeps the stripes, guide, projection and 3D rim aligned on both ends.
export function crossPoint(a:Cross,c:number,s:number,inset=0):[number,number]{
 const h=Math.max(.0001,a.h/2-inset),w=Math.max(.0001,a.w/2-inset)
 const fh=Math.min(h,a.flatH||0),fw=Math.min(w,a.flatW||0)
 const u=h*c,v=w*s
 if(!fh&&!fw)return [u,v]
 const x=Math.abs(u),y=Math.abs(v)
 let k:number
 if(y*h<=x*fw)k=h/x
 else if(x*w<=y*fh)k=w/y
 else{
  const dx=x/(h-fh),dy=y/(w-fw),ox=fh/(h-fh),oy=fw/(w-fw)
  const aa=dx*dx+dy*dy
  k=(dx*ox+dy*oy+Math.sqrt(Math.max(0,aa-(dx*oy-dy*ox)**2)))/aa
 }
 return [u*k,v*k]
}
export const crossLoop=(a:Cross,inset=0,n=128)=>Array.from({length:n},(_,i)=>{
 const t=i*Math.PI*2/n
 return crossPoint(a,Math.cos(t),Math.sin(t),inset)
})
export function reverseRows(rows:StockStation[],length:number){
 return [...rows].reverse().map(r=>({...r,at:Number((length-r.at).toFixed(8))}))
}
export function wallFlip(t:Tube){
 return {la:t.lb,lb:t.la,wa:t.wb,wb:t.wa,ta:t.tb,tb:t.ta}
}
export function stockError(rows:StockStation[],usable:number,t:Pick<Tube,'wall'|'wa'|'wb'>){
 if(rows.length<2||rows.length>32)return 'Use 2 to 32 sections including both ends.'
 if(!Number.isFinite(usable)||usable<=0||usable>50000||rows[0].at!==0||Math.abs(rows.at(-1)!.at-usable)>.000001)return 'Measure the first section at zero and the last at the usable length.'
 for(const [i,q] of rows.entries()){
  const min=Math.min(q.w,q.h),r=q.radius
  const label='Section '+(i+1)+' · '
  if(![q.at,q.h,q.w].every(Number.isFinite)||min<2||Math.max(q.h,q.w)>300)return label+'Check H and W in millimeters.'
  if(i&&q.at-rows[i-1].at<.001-1e-9)return label+'Measure farther along the stock than the previous row.'
  if(min<=2*Math.max(t.wa,t.wall,t.wb))return label+'The wall leaves no opening.'
  if(q.shape==='round'&&q.h!==q.w)return label+'Round sections need equal dimensions.'
  if(q.shape==='box'&&(r==null||!Number.isFinite(r)||r<0||r>min/2))return label+'Enter the outside radius up to '+compact(min/2,3)+' mm.'
 }
 return ''
}
