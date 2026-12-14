// A single strip for short, uniform stock. Both cut contours are registered
// at the same phase. The distance across the sheet is the actual blank.
import {Pattern,TubeModel,shopName} from '../types'
import {Sheet,C} from './draft'
import {pt,fmt} from '../math'
import {crossBridge,wrapMark,doubleWord,stripeWord,finishedLength} from '../shop'
export function continuous(pats:Pattern[],tube:TubeModel){
 const [a,b]=pats
 return pats.length===2&&!tube.bends.length&&pats.every(p=>!p.issue&&!p.cone&&!p.approximation&&p.taper<.00001)&&Math.abs(a.width-b.width)<.0001&&
    tube.length-a.hi-b.hi>2&&finishedLength(tube,pats)<157
}
export function comboWrap(pats:Pattern[],tube:TubeModel,name:string){
 const [a,b]=pats.slice().sort((p,q)=>p.end.localeCompare(q.end))
 const run=finishedLength(tube,pats),w=Math.max(145,run+15),h=a.width+66
 const start=(w-run)/2,top=17,bottom=top+a.width
 const q=new Sheet(w,h,shopName(a.id)+' · One piece')
 const x=(p:Pattern,d:number)=>p.end==='A'?start+d-a.lo:start+run-d+b.lo
 const edge=(p:Pattern)=>p.points.map(([circ,d])=>pt(x(p,d),top+circ))
 const A=edge(a),B=edge(b),bridge=crossBridge(a.id)
 const x0=x(a,a.hi),x1=x(b,b.hi),mid=(x0+x1)/2
 q.layer='KEEP'
 q.lines([...A,...B.slice().reverse()],0,'',[],true,C.pale)
 q.layer='REFERENCE'
 const left=bridge?'A   /   DRIVE':'A',right=bridge?'B   /   LEFT':'B'
 q.text(2,4,name||shopName(a.id),3.2,C.ink,'bold','start',w*.6)
 q.text(w-2,4,'ONE PIECE   /   ACTUAL SIZE',2.8,C.blue,'bold','end',w*.36)
 q.line(2,7,w-2,7,.19,C.soft)
 q.text(2,top-3,left,3.25,C.ink,'bold')
 q.text(w-2,top-3,right,3.25,C.ink,'bold','end')
 q.text(w/2,top-3,a.id.startsWith('fb')?wrapMark(a.id):'Single  /  '+stripeWord(a.id),2.75,C.blue,'bold','middle')
 q.line(A[0].x,top,B[0].x,top,.38,C.blue)
 q.line(A[0].x,bottom,B[0].x,bottom,.38,C.blue,[2,1])
 const n=(A.length-1)/4
 for(const delta of [-.54,.54])q.line(A[n].x,A[n].y+delta,B[n].x,B[n].y+delta,.27,C.orange)
 q.line(A[n*3].x,A[n*3].y,B[n*3].x,B[n*3].y,.17,C.muted,[2,1.4])
 if(x1-x0>10){
  const y=A[2*n].y
  if(x1-x0>17){
    q.tag(x0+3.3,y,'A',2.5,C.navy)
    q.tag(x1-3.3,y,'B',2.5,C.navy)
    q.text(mid,y+1,'KEEP',3,C.ink,'bold','middle',x1-x0-12)
  }else{
    q.text(mid,y+1,'A    B',3,C.ink,'bold','middle',x1-x0-1)
  }
  if(x1-x0>18)q.text(mid,A[n].y-2,wrapMark(a.id,true),2.5,C.orange,'bold','middle',x1-x0-1)
 }
 if(x1-x0>6){
  q.fill(x0+1,bottom,x1-x0-2,7,C.sheet)
  q.lines([pt(x0+1,bottom),pt(x0+1,bottom+7),pt(x1-1,bottom+7),pt(x1-1,bottom)],.23,C.black)
  q.text(mid,bottom+4.7,'TAPE',2.6,C.muted,'bold','middle',x1-x0-3)
 }
 q.layer='CUT'
 for(const [pattern,rim] of [[a,A],[b,B]] as const){
   q.lines(rim,.3,C.black)
   for(let i=1;i<rim.length;i++)if(pattern.source[i])q.lines([rim[i-1],rim[i]],.39,C.orange)
 }
 q.layer='NOTES'
 q.dim(pt(start,bottom+8),pt(start+run,bottom+8),7,fmt(run,2)+' mm',C.ink,3,true)
 q.text(w/2,bottom+21,'Tip to tip  '+fmt(run,2)+' mm     /     Circumference  '+fmt(a.width,2)+' mm',3.3,C.navy,'mono','middle',w-4)
 q.text(w/2,bottom+27,'Keep the blue area. Wrap with the print out. Match the blue seam and align both end letters.',3,C.ink,'plain','middle',w-4)
 q.text(w/2,bottom+33,a.id.startsWith('fb')?'Match both marks. With A nearest you, single on top, pair on your right. The gap is actual size.':'Single stripe toward '+stripeWord(a.id)+' face. Double stripe toward '+doubleWord(a.id)+'. The gap between the contours is actual size.',3,C.ink,'plain','middle',w-4)
 q.text(w/2,bottom+39,pats.some(p=>p.approximation)?'Local cross-section estimate. Confirm the shape and fit of both ends on scrap.':'Verify the circumference, finished length and fit at both ends on scrap.',3,C.orange,'bold','middle',w-4)
 return q
}

