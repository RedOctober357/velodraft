// One outside surface for both ends. X follows A → B. Y increases
// clockwise looking into A. Only the seam position may change.
import {formed,crossSize,patternCross} from './sections'
import {Scene,Pattern,V,shopName} from './types'
import {pt,compact} from './math'
import {receive,wrap,stripeWord,doubleWord} from './shop'

export type MarkPoint={name:string,type:string,cw:number,a:number,x:number,y:number}
export type Edge={name:string,end:'A'|'B',points:V[],source:number[],lo:number,hi:number}
export type Development={
 id:string,circ:number,span:number,section:string,seam:number,offset:number,marks:MarkPoint[],omitted:string[],
 start:Edge,finish:Edge,quarters:number[],local:boolean,title:string
}
const mod=(n:number,base:number)=>(n%base+base)%base
// The input is a polar clock angle on the actual face, not the ellipse
// parameter. Integrate only the remainder of one interval between samples.
function around(ref:Pattern,angle:number){
 const h=ref.height/2,w=ref.breadth/2,n=ref.points.length-1
 const a=wrap(angle)*Math.PI/180
 const t=mod(Math.atan2(h*Math.sin(a),w*Math.cos(a)),Math.PI*2)
 const step=2*Math.PI/n,i=Math.min(n-1,Math.floor(t/step)),from=i*step
 if(ref.stock.flatW||ref.stock.flatH)return ref.points[i][0]+(ref.points[i+1][0]-ref.points[i][0])*(t-from)/step
 const f=(u:number)=>Math.hypot(h*Math.sin(u),w*Math.cos(u))
 return ref.points[i][0]+(t-from)*(f(from)+4*f(.5*(t+from))+f(t))/6
}
export function develop(scene:Scene,pats:Pattern[],id:string):Development{
 const {s}=scene,t=s.tubes[id],pair=pats.filter(p=>p.id===id)
 const a=pair.find(p=>p.end==='A'),b=pair.find(p=>p.end==='B')
 const free=scene.doc.design.extraTubes?.some(q=>q.id===id&&q.b.tube==='free')
 if(!t||!a||(!b&&(id!=='st'&&!free||t.target_b)))throw Error('A full wrap needs two modeled end cuts or a known square end. Use separate end wraps.')
 if(!t.form_ok||t.bends.length||Math.abs(t.length-t.chord)>.00001)throw Error('This tube has bends. Use end wraps and the blank marking strips.')
 const issue=pair.find(p=>p.issue)
 if(issue)throw Error('Check end '+issue.end+'. '+issue.issue)
 if(!t.pattern_ok)throw Error('Resolve the end cuts before using a full-length template.')
 const circ=a.width,n=a.points.length-1,h=a.height,w=a.breadth
 if(pair.some(p=>p.taper>1e-6||p.cone||Math.abs(p.width-circ)>1e-5||p.points.length!==n+1)||
    t.stations.some(r=>Math.abs(r.h-h)>1e-5||Math.abs(r.w-w)>1e-5||Math.abs((r.flatH||0)-(a.stock.flatH||0))>1e-5||Math.abs((r.flatW||0)-(a.stock.flatW||0))>1e-5))
    throw Error('Use separate end wraps on tube sections that change size or shape.')
 if(!n||n%4||!Number.isFinite(circ)||circ<8)throw Error('Cannot match the circumference of this tube.')
 const left=a.lo,right=t.length-(b?.lo??0),span=right-left
 if(t.length-a.hi-(b?.hi??0)<2||span<12)throw Error('The two cuts are too close for a continuous wrap.')
 const marks:MarkPoint[]=[],omitted:string[]=[]
 const place=(name:string,type:string,d:number,cw:number,holds:string[])=>{
    if(holds.length||d<a.hi||d>t.length-(b?.hi??0)){
      omitted.push(name+' · '+(holds[0]||'Outside the uncut area.'));return
    }
    marks.push({name,type,cw:wrap(cw),a:d,x:d-left,y:around(a,cw)})
 }
 s.mounts.forEach(({spec,marks:row,holds},i)=>{
    if(!spec.enabled||spec.mockup||spec.tube!==id)return
    if(!row.length){omitted.push('M'+(i+1)+' · '+(holds[0]||'No boss locations.'));return}
    const cw=spec.tube==='fb'?90+(spec.azimuth??0):spec.tube==='fbL'?270-(spec.azimuth??0):spec.below?180:0
    row.forEach(q=>place('M'+(i+1)+'.'+q.number,'Bottle / cargo boss',q.a,cw,holds))
 })
 s.routes.forEach(({spec,mark,holds},i)=>{
    if(!spec.enabled||spec.tube!==id)return
    const name='F'+(i+1)
    if(!mark){omitted.push(name+' · '+(holds[0]||'No fitting location.'));return}
    place(name,spec.service+' '+spec.kind,mark.a,mark.clockA,holds)
 })
 marks.sort((p,q)=>p.a-q.a||p.cw-q.cw)
 // Prefer the single stripe seam. Keep the seam away from marking
 // centers, especially upper bottle bosses. Never rotate one end alone.
 const choices=[0,6,4,2,7,1,5,3].map(i=>Math.round(n*i/8))
 const room=(i:number)=>Math.min(circ/2,...marks.map(p=>{
    const r=Math.abs(p.y-a.points[i][0]);return Math.min(r,circ-r)
 }))
 const cut=choices.find(i=>room(i)>=6.5)??choices.reduce((i,k)=>room(k)>room(i)?k:i)
 const offset=a.points[cut][0]
 const phase=cut*2*Math.PI/n
 const seam=wrap(Math.atan2(w*Math.sin(phase),h*Math.cos(phase))*180/Math.PI)
 const shift=(x:number)=>{const r=mod(x-offset,circ);return r>circ-1e-6?0:r}
 marks.forEach(p=>{p.y=shift(p.y)})
 const quarters=[0,1,2,3].map(i=>shift(a.points[i*n/4][0]))
 const edge=(p?:Pattern):Edge=>{
   const points:V[]=[],source:number[]=[]
   for(let i=0;i<=n;i++){
      const j=(i+cut)%n,d=p?.points[j][1]??0
      const y=i===n?circ:shift(a.points[j][0])
      points.push(pt(p===a?d-left:t.length-d-left,y))
      source.push(p?.source[j]??0)
   }
   return {name:p?receive(p.into):free?'Square end':'Square top',end:p===a?'A':'B',points,source,lo:p?.lo??0,hi:p?.hi??0}
 }
 const section=formed(patternCross(a))?'Box '+crossSize(patternCross(a))+' R'+compact(a.height/2-(a.stock.flatH||0)):Math.abs(h-w)<.00001?'Ø '+compact(h):compact(h)+' × '+compact(w)
 return {id,circ,span,section,seam,offset,marks,omitted,start:edge(a),finish:edge(b),quarters,local:pair.some(p=>p.approximation),title:shopName(id)}
}
export function tryFull(scene:Scene,pats:Pattern[],id:string){
 try{return {dev:develop(scene,pats,id),issue:''}}catch(e){return {dev:null,issue:e instanceof Error?e.message:String(e)}}
}
export const referenceNames=(id:string)=>id.startsWith('fb')?['single','pair','opp. single','opp. pair']:id.startsWith('fc')?['steerer-up',doubleWord(id),'down',id==='fc'?'front':'rear']:[stripeWord(id),doubleWord(id),id==='st'||id==='TD-CT'||id==='TD-ST'?'front':/^x[1-8]$/.test(id)?'opposite single':'lower',id==='cbr'||id==='sbr'||id==='TD-CBR'||id==='TD-SBR'?'rear':'non-drive']
