import {Report as Book} from '../print/report'
import {C} from '../print/draft'
import {compact} from '../math'
import type {Scene} from '../types'
import type {DataTable,Cell} from '../output/csv'
import {Assembly,Report,val} from './model'
import {shockDrawing} from './shockDrawing'
import {trialKeys,shortName,fitLabel,measured,headAt,sizeSuggestion,fitStatus} from './fit'
function measures(a:Assembly,r:Report){
 const f=r.hardware.shockFit!,q=a.hardware.shockFit!
 return trialKeys(f).map(key=>({
   key,label:fitLabel(f.spec,key),value:f.values[key],
   baseline:f.spec.drawing[key]??f.spec.trial[key]!,
   origin:measured(q,key)?'Entered':f.unknown.includes(key)?'Trial':'Drawing'
 }))
}
const limiting=(r:Report)=>['reservoir','shock'].map(k=>r.gaps.find(g=>g.check.toLowerCase().includes(k)))
export function shockPage(b:Book,a:Assembly,r:Report){
 const f=r.hardware.shockFit!
 const end=headAt(a.hardware),roll=f.flipped?'rolled 180°':'initial roll'
 b.next()
 b.heading('Shock fit   /   '+shortName(f.spec)+'   /   '+end+'   /   '+roll)
 const review=fitStatus(f)
 b.paragraph(review?'Review   /   '+review+'   /   Check actual parts.':'All placeholders replaced. Check the actual assembly over full travel.',review?C.orange:C.navy)
 const drawing=shockDrawing(f,r.eye,end)
 const details=(b:Book)=>{
 b.paragraph('Measure start and end from the reservoir mount toward the other eye. Side values below use the initial roll. The installed view swaps sides for a 180° roll.')
 const list=measures(a,r),half=Math.ceil(list.length/2)
 const entry=(j:number)=>{
   const m=list[j]
   return m?[m.label,compact(m.value,3),m.origin]:['','','']
 }
 b.table(['Dimension','mm','Source','Dimension','mm','Source'],[26,15,21,26,15,21],list.slice(0,half).map((_,i)=>[...entry(i),...entry(i+half)]),5.8,[0,2,3,5])
 const coil=f.spec.style==='coil'
 b.paragraph(coil?'Measure seats from their own eye. Check minimum compressed stack and spring OD.':
   'Body start is measured from the '+(f.spec.style==='reverse'?'opposite eye':'reservoir mount')+'. Allow room for the other end at bottom-out.')
 b.paragraph(f.spec.note)
 if(f.listed===false)b.paragraph(sizeSuggestion(r),C.red)
 b.heading('Closest sampled gaps   /   minimum '+compact(a.hardware.minimum)+' mm')
 b.table(['Pair','Detail','Side','Gap','Stroke','Status'],[32,42,18,14,14,16],limiting(r).flatMap(g=>g?[{
   color:g.value<0?C.red:g.value<g.minimum?C.orange:C.ink,values:[g.check,g.detail,g.side,val(g.value,2),val(g.compression,2),g.status]
 }]:[]),6.4,[0,1,2,5])
 b.paragraph('The reservoir uses a solid box. Check controls, fasteners, mud room and flex.',C.orange)
 }
 // Reserve precisely the height of this combination of drawing notes,
 // measurement rows and warnings. Wide margins still get a legible view.
 const measure=new Book(b.ctx,'Measurement','Projection','mm','')
 const start=measure.y
 details(measure)
 const k=Math.min(1,b.w/drawing.w,Math.max(.7,(b.remaining()-(measure.y-start)-2.2)/drawing.h))
 b.q.place(drawing,b.m+(b.w-k*drawing.w)/2,b.y,k)
 b.y+=k*drawing.h+2
 details(b)
}
export function shockTable(scene:Scene,r:Report):DataTable{
 const doc=scene.doc,a=doc.design.linkage!,f=r.hardware.shockFit!
 const rows:Cell[][]=[]
 const row=(subject:string,key:string,label:string,value:number,baseline:Cell,source:string,side:Cell=null,compression:Cell=null,detail:Cell=null)=>{
   rows.push([doc.name,doc.revision,f.spec.id,shortName(f.spec),headAt(a.hardware),f.flipped?180:0,subject,key,label,value,baseline,source,side,compression,detail,f.spec.sheet])
 }
 for(const q of measures(a,r))row('Initial roll',q.key,q.label,q.value,q.baseline,q.origin)
 for(const [key,label,value] of [['drive','Installed drive reach',f.flipped?f.values.other:f.values.drive],
   ['other','Installed non-drive reach',f.flipped?f.values.drive:f.values.other],['eye','Extended length',r.eye],['stroke','Stroke',r.stroke],
   ['room','Collapsed room',f.room]] as const)row('Installed',key,label,value,null,'Computed',null,null,fitStatus(f)||'Mock-up only')
 for(const g of r.gaps.filter(v=>/reservoir|shock/i.test(v.check))){
   row('Minimum gap',g.check,g.detail,g.value,g.minimum,'Sampled',g.side,g.compression,g.status)
 }
 return {title:'Shock fit',columns:['Design','Revision','Projection','Reference','Reservoir mount','Roll deg','Group','Field','Description','Value mm','Default or target mm','Source','Side','Compression mm','Review','Drawing URL'],rows}
}
