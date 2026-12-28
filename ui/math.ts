import {V,Unit,TubeModel} from './types'
export const rad=Math.PI/180
export const cos=(a:number)=>Math.cos(a*rad), sin=(a:number)=>Math.sin(a*rad)
export const pt=(x:number,y:number,z=0):V=>({x,y,z})
export const O=pt(0,0)
export const add=(a:V,b:V)=>pt(a.x+b.x,a.y+b.y,a.z+b.z)
export const sub=(a:V,b:V)=>pt(a.x-b.x,a.y-b.y,a.z-b.z)
export const mul=(a:V,s:number)=>pt(a.x*s,a.y*s,a.z*s)
export const dot=(a:V,b:V)=>a.x*b.x+a.y*b.y+a.z*b.z
export const len=(v:V)=>Math.hypot(v.x,v.y,v.z)
export const dist=(a:V,b:V)=>len(sub(b,a))
export const xy=(v:V)=>pt(v.x,v.y)
export const unit=(v:V)=>mul(v,1/Math.max(len(v),1e-9))
export const perp=(v:V)=>pt(-v.y,v.x)
export const vec=(angle:number,l=1)=>pt(l*cos(angle),l*sin(angle))
export const off=(o:V,x:number,y:number,z=0)=>pt(o.x+x,o.y+y,o.z+z)
export const polar=(o:V,a:number,r:number)=>add(o,vec(a,r))
export const mid=(a:V,b:V,k=.5)=>add(a,mul(sub(b,a),k))
export const rot=(v:V,a:number)=>pt(v.x*cos(a)-v.y*sin(a),v.x*sin(a)+v.y*cos(a),v.z)
export const angle=(v:V)=>Math.atan2(v.y,v.x)/rad
export const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
export const delta=(angle:number)=>((angle%360)+540)%360-180
export const clock=(a:number)=>{const t=(((Math.round(a*2)%720)+720)%720);return (Math.floor(t/60)||12)+':'+String(t%60).padStart(2,'0')}
export const fmt=(n:number,d=1)=>!Number.isFinite(n)?'—':(Math.abs(n)<.5*10**-d?0:n).toFixed(d)
export const compact=(n:number,d=2)=>Number.isFinite(n)?Number(fmt(n,d)).toString():'—'
export const mm=(v:number,u:Unit)=>v/(u==='in'?25.4:1)
// Display precision is independent of the unit. Never round a stored length.
export const displayDigits=(digits?:number)=>digits!==undefined&&Number.isInteger(digits)&&digits>=0&&digits<=4?digits:2
export const fmtU=(v:number,u:Unit,d=2)=>fmt(mm(v,u),d)
export const compactU=(v:number,u:Unit,d=2)=>compact(mm(v,u),d)
// UI-only lengths. The solver, exports and project files always use mm.
// A suffix overrides the active unit for this entry only, including fractions.
export function parseLength(value:string,display:Unit){
 const raw=value.trim().replaceAll('−','-')
 const suffix=raw.match(/(mm|millimet(?:er|re)s?|in(?:ch(?:es)?)?|["″])$/i)
 const measure=suffix?raw.slice(0,-suffix[0].length).trim():raw
 if(!measure||/[^\d.,+\-*/\s]/.test(measure))return NaN
 const inch=suffix?!/^m/i.test(suffix[0]):display==='in'
 const n=parseField(measure)
 return n*(inch?25.4:1)
}
export const signed=(n:number,d=1)=>n>0?'+'+fmt(n,d):fmt(n,d)
export function along(m:TubeModel,d:number){
 const b=m.bends.find(b=>d>=b.run&&d<=b.run+b.arc)
 if(b){
  const a=(d-b.run)/b.radius
  return add(add(b.center,mul(sub(b.start,b.center),Math.cos(a))),mul(unit(sub(b.corner,b.start)),b.radius*Math.sin(a)))
 }
 let p=m.stations
 let i=p.findIndex(s=>s.d>=d)
 if(i<0)return p.at(-1)!.p
 if(i===0)return p[0].p
 return mid(p[i-1].p,p[i].p,clamp((d-p[i-1].d)/Math.max(p[i].d-p[i-1].d,1e-6),0,1))
}
export function shade(color:string,amount:number){
 let n=parseInt(color.replace('#',''),16)
 let shifted=[n>>16,(n>>8)&255,n&255].map(x=>clamp(Math.round(amount>0?x+(255-x)*amount:x*(1+amount)),0,255))
 return '#'+shifted.map(x=>x.toString(16).padStart(2,'0')).join('')
}
export const times=(n:number)=>Array.from({length:Math.max(0,Math.min(500,Math.round(n)))},(_,i)=>i)
export const linePath=(pts:V[],close=false)=>pts.length?'M'+pts.map(p=>fmt(p.x,3)+','+fmt(p.y,3)).join(' ')+(close?'Z':''):''
export function parseField(val:string){
 const s=val.trim().replaceAll('−','-').replaceAll(',','.').replace(/mm|°/gi,'')
 if(!s)return NaN
 const mixed=s.match(/^([-+]?\d+)\s+(\d+)\/(\d+)\s*"?$/)
 if(mixed)return (Number(mixed[1])+(mixed[1].startsWith('-')?-1:1)*Number(mixed[2])/Number(mixed[3]))
 const fraction=s.match(/^([-+\d.]+)\s*([*/+-])\s*([-+\d.]+)\s*"?$/)
 if(fraction){let a=+fraction[1],b=+fraction[3];return fraction[2]==='/'?a/b:fraction[2]==='*'?a*b:fraction[2]==='+'?a+b:a-b}
 return Number(s.replace('"',''))
}

