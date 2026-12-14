import type {TubeModel} from '../types'
import {pt,vec,add,sin,cos,fmt,compact,times} from '../math'
import {C,Sheet} from '../print/draft'

// An orthographic view can make an almost transverse bend disappear. Lay
// the arc flat, tangent to the shortened straights at both true endpoints.
export function bendProfile(m:TubeModel,i:number,limit=48){
 const b=m.bends[i],prev=m.bends[i-1],next=m.bends[i+1]
 const left=b.run-(prev?prev.run+prev.arc:m.stock_plan.deep_a)
 const right=(next?next.run:m.length-m.stock_plan.deep_b)-b.run-b.arc
 const half=b.turn/2,r=b.radius
 const arc=times(161).map(n=>pt(r*sin(n*b.turn/160-half),r*(1-cos(n*b.turn/160-half))))
 const start=arc[0],end=arc.at(-1)!,before=add(start,vec(180-half,Math.max(0,Math.min(limit,left))))
 const after=add(end,vec(half,Math.max(0,Math.min(limit,right))))
 return {arc,before,after,start,end,left,right,half,r}
}
export function bendSketch(t:TubeModel,reverse=false){
 const width=184,height=42,step=width/t.bends.length
 const q=new Sheet(width,height,'Blade bends · true planes')
 const flow=reverse?'B to A':'A to B'
 q.text(0,3.8,'Individual bend planes   /   '+flow,3.2,C.ink,'bold')
 q.text(width,3.8,'Centerlines   /   shortened straights',2.9,C.muted,'plain','end')
 for(let j=0;j<t.bends.length;j++){
   const i=reverse?t.bends.length-1-j:j,b=t.bends[i],p=bendProfile(t,i)
   const mid=step*(j+.5),first=reverse?p.after:p.before,last=reverse?p.before:p.after
   const k=Math.min((step-18)/(p.after.x-p.before.x),19/Math.max(p.before.y,p.after.y,1))
   const map=(v:typeof first)=>pt(mid+(v.x-(first.x+last.x)/2)*k*(reverse?-1:1),9+v.y*k)
   if(j>0)q.line(step*j,7,step*j,height-2,.22,C.soft)
   q.lines([p.before,...p.arc,p.after].map(map),.52,C.ink)
   q.lines(p.arc.map(map),.86,C.blue)
   for(const point of [p.start,p.end]){
     const a=map(point);q.circle(a.x,a.y,.94,.31,C.blue,C.paper)
   }
   q.text(map(first).x-1.8,map(first).y+1,reverse?'B':'A',3.1,C.ink,'bold','end')
   q.text(map(last).x+1.8,map(last).y+1,reverse?'A':'B',3.1,C.ink,'bold')
   q.text(mid,36.6,'Bend '+(j+1)+'    /    '+fmt(b.turn,2)+'°    /    R'+compact(b.radius,3),3.45,C.blue,'bold','middle',step-3)
 }
 return q
}
