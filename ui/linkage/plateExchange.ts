import type {Report} from './model'
import {bearingByCode,raceByCode} from '../../research/pivots'
import {Scene} from '../types'
import {compact,pt} from '../math'
import {Drawing} from '../output/dxf'
import type {DataTable,Cell} from '../output/csv'
import {Plate,Side,View,plateIssues,sideName,outerRim,windowRim,oriented,profileBounds,rightFace,sides,partName,ringSpan,tagFor,plateWidth,plateHeight,usedFaces} from './plates'

export const rockerStatus=(p:Plate)=>plateIssues(p).length?'HOLD':'Mock-up only'
export function requirePlates(r:Report){
 const list=r.hardware.rockers
 if(!list.length)throw Error('Enable matched plates in Suspension → Rockers.')
 return list
}
export function plateDxfHold(r:Report){
 const bad=r.hardware.rockers.find(p=>plateIssues(p).length)
 return bad?'Hold at '+bad.key+' · '+plateIssues(bad)[0]:''
}
export const plateChecks=(r:Report)=>r.gaps.filter(g=>/plate/i.test(g.check)&&g.value<g.minimum)
export function fixtureHint(p:Plate,side:Side,view:View){
 const y=oriented(p.holes[2].local,side,view)[1]
 return `${p.key[0]} = zero   /   ${p.key[1]} right   /   ${p.key[2]} ${Math.abs(y)<.00001?'on datum':y<0?'below':'above'}`
}

const projectionColumns=['Body + projections mm','Projection toward center mm','Projection away from center mm','Projecting ring OD mm']
type Pivot=Report['hardware']['pivots'][number]
const projectionCells=(j?:Pivot|null)=>j?[ringSpan(j),j.extension?.inside??0,j.extension?.outside??0,j.extension?.diameter]:[null,null,null,null]
export function bearingTable(ctx:Scene):DataTable{
 const joints=ctx.s.motion?.unloaded.joints||[]
 const plates=ctx.s.motion?.rockers||[],extra=joints.some(j=>j.extension)
 return {title:'Pivot bearings',columns:['Design','Revision','Pivot','Family','Total qty','Bore mm','OD mm','Width mm','Plate pair','Bank width per side mm','Bank center drive Z mm','Bank center non-drive Z mm','Inner gap mm','Outside span mm','Purpose','Weight per bearing g','All bearings at pivot g','Weight source','Reference variant','Reference URL',...extra?projectionColumns:[]],
  rows:joints.map(j=>[ctx.doc.name,ctx.doc.revision,j.id,j.code?partName(j):ctx.doc.design.linkage?.hardware.banks?.[j.id]?.bearing?'Custom':'Shared',j.count,j.bearing.id,j.bearing.od,j.bearing.width,
    plates.find(p=>p.key.includes(j.id))?.key||'',j.bank,j.drive,-j.left,j.inner,j.outer,'Nominal dimensions only. Verify actual part and retention.',j.gramsEach,j.gramsEach*j.count,j.massSource,j.code?bearingByCode.get(j.code)?.variant??raceByCode.get(j.code)?.part??'':'',j.code?(bearingByCode.get(j.code)??raceByCode.get(j.code))?.source??'':'',
    ...extra?projectionCells(j):[]])}
}

// One row for each physical hole. Two coordinate columns describe the same
// cut after a flip. No duplicated stock or bearing quantities on mixed faces.
export function rockerTable(ctx:Scene,r:Report):DataTable{
 const rows:Cell[][]=[]
 const openings=r.hardware.rockers.some(p=>p.window)
 const extended=r.hardware.rockers.some(p=>p.holes.some(h=>h.bearing?.extension))
 const checks=plateChecks(r).map(g=>g.check+' '+g.side+' '+compact(g.value,3)+' mm').join(' / ')
 for(const p of requirePlates(r))for(const side of sides){
    const s=side==='drive'?0:1
    for(const h of p.holes){
       const inward=oriented(h.local,side,'inside'),outward=oriented(h.local,side,'outside')
       const x=h.stack,b=h.bearing?.bearing
       const spacer=x?.spacer[s]??p.eye?.boss
       rows.push([ctx.doc.name,ctx.doc.revision,p.key,sideName(side),h.id,rockerStatus(p),
         p.key[0],p.key[1],...inward,...outward,...h.world,h.through>0?h.through:null,h.face,
         h.face==='through'?null:h.diameter,h.depth||null,h.face==='through'?null:h.floor,h.land||null,h.recess,
         tagFor(h),b?.id,b?.od,b?.width,x?.boss?'Frame boss':x?'Lug':'Shock eye',x?.join||'inboard',x?.supportWidth,
         x?.reachIn,x?.reachOut,x?.free[s],x&&spacer!=null&&spacer>=0?spacer:null,!x&&spacer!=null&&spacer>=0?spacer:null,
         !x?p.eye?.spacer:null,spacer!=null&&spacer<0?-spacer:null,p.gap,p.outer,p.thickness,p.radius,h.edge,
         plateWidth(p),plateHeight(p),p.mass===null?null:p.mass/2,plateIssues(p).join(' / '),p.warnings.join(' / '),checks,
         ...openings?[p.window?.radius,p.window?.edge,p.window?.webs[p.holes.indexOf(h)],p.window?.saved]:[],
         ...extended?projectionCells(h.bearing):[]])
    }
 }
 return {title:'Rocker plates',columns:['Design','Revision','Pair','Plate side','Hole','Status','XY zero','X points toward',
     'Inside face X mm','Inside face Y mm','Outside face X mm','Outside face Y mm','Bike top-out X mm','Bike top-out Y mm',
     'Through diameter mm','Pocket face','Pocket diameter mm','Depth mm','Floor mm','Radial land mm','Recess mm','Part','Bearing bore mm','Bearing OD mm','Bearing width mm',
     'Support','Mount side','Support width mm','Reach from inside mm','Reach from outside mm','Support clearance mm','Pivot spacer mm','Eye stand-off mm','Eye spacer mm','Overlap mm',
     'Pair gap mm','Pair outside mm','Stock thickness mm','Corner radius mm','Edge margin mm','Envelope X mm','Envelope Y mm','Single plate g (repeated)','Holds','Warnings','Below-target plate gaps',...openings?['Window R mm','Window rim mm','Web to window mm','Pair savings g (repeated)']:[],...extended?projectionColumns:[]],rows}
}

// One row per physical arc per side, seen from the same face as the
// rocker DXF. Follow each arc counterclockwise then run to the next start.
export function windowTable(ctx:Scene,r:Report):DataTable{
 const rows:Cell[][]=[]
 for(const p of requirePlates(r))for(const side of sides){
   const w=p.window
   if(!w)continue
   const face=rightFace(p),arcs=windowRim(p,side,face)
   arcs.forEach((c,i)=>{
     const next=arcs[(i+1)%arcs.length]
     rows.push([ctx.doc.name,ctx.doc.revision,p.key,sideName(side),face,rockerStatus(p),p.key[0],p.key[1],
        c.id,...c.center,c.r,...c.a,c.sweep*180/Math.PI,...c.b,next.id,Math.hypot(next.a[0]-c.b[0],next.a[1]-c.b[1]),
        w.edge,w.area,w.perimeter,w.saved,plateIssues(p).join(' / ')])
   })
 }
 return {title:'Rocker openings',columns:['Design','Revision','Pair','Plate side','Face up','Status','XY zero','X points toward',
  'Corner','Center X mm','Center Y mm','R mm','Start X mm','Start Y mm','CCW arc deg','End X mm','End Y mm','Line to start of','Line mm',
  'Min rim mm','Area per opening mm² (repeated)','Perimeter mm (repeated)','Pair savings g (repeated)','Holds'],rows}
}

// A side appears exactly once. A separate BACK layer describes a seat
// that opens away from the drawing. All entities share this view, so two
// sets of tooling coordinates are never overlaid in the same drawing.
export function rockerDxf(r:Report,centers=true){
 const plates=requirePlates(r),held=plateDxfHold(r)
 if(held)throw Error(held)
 const d=new Drawing('Rocker plates','One contour per physical plate · mm · nominal mock-up. Separate through and pocket layers. BACK opens on the reverse.')
 let top=0
 const checks=plateChecks(r)
 for(const p of plates){
   const view=rightFace(p),w=Math.max(plateWidth(p),182)
   let x=0
   for(const side of sides){
     const b=profileBounds(p,side,view)
     const tag=p.key+'_'+(side==='drive'?'DS':'NDS')+'_'+view.toUpperCase()
     const map=([a,c]:number[])=>pt(x+(w-plateWidth(p))/2+a-b.left,top+c-b.top)
     d.contour(tag+'_PROFILE',outerRim(p,side,view),map)
     d.contour(tag+'_WINDOW_THROUGH',windowRim(p,side,view),map,4)
     const notes=tag+'_NOTES'
     d.label(notes,pt(x,top+13),p.key+' / '+sideName(side)+' / '+view+' face up / '+compact(p.thickness,3)+' mm stock',4.5,7)
     d.label(notes,pt(x,top+5),fixtureHint(p,side,view)+'   /   R '+compact(p.radius,3),3.6,5)
     let y=top-plateHeight(p)-10
     for(const h of p.holes){
       const point=map(oriented(h.local,side,view))
       d.ring(tag+'_THROUGH',point,h.through/2)
       const pocket=h.face!=='through',back=pocket&&h.face!==view
       if(pocket){
         const suffix=(back?'_BACK_':'_FACE_')+h.id+'_'+h.face.toUpperCase()+'_DEPTH_'+compact(h.depth,5).replace('.','P')+'MM'
         d.ring(tag+suffix,point,h.diameter/2,back?1:5)
       }
       if(centers)d.cross(tag+'_CENTERS',point,Math.min(4,h.through*.23),3)
       let label=h.id+' / '+compact(h.through,4)+' through'
       if(pocket)label+=' / '+(back?'BACK ':'')+h.face+' '+compact(h.diameter,4)+' x '+compact(h.depth,4)+' deep'
       d.label(notes,pt(x,y),label,3.7,back?1:7)
       y-=7
     }
     if(usedFaces(p).length>1){d.label(notes,pt(x,y),'BACK = reverse pocket. See both faces in PDF.',3.4,1);y-=7}
     d.label(notes,pt(x,y),'Mock-up only / mm / nominal bores / verify fits',3.45,8)
     if(checks.length)d.label(notes,pt(x,y-7),'Review '+checks.length+' plate clearances before use.',3.45,1)
     x+=w+34
   }
   top-=plateHeight(p)+88
 }
 return d
}

export function axleTable(ctx:Scene,r:Report):DataTable{
 const rows:Cell[][]=[]
 const columns=[
  'Design','Revision','Pair','Pivot','Side','Pair status','Arrangement','Spacer or stand-off','Required mm',
  'Measured base mm','Shim stack mm','Shim sum mm','Measured pack mm','Short positive mm','Tolerance +/- mm','Pack OD mm',
  'Cap mm','Cap OD mm','Contact from center mm','Under cap from center mm','Proud positive mm',
  'Path','Head Z mm','Receiver Z mm','Grip mm','Measured grip mm','Shank OD mm','Head OD mm','Head height mm',
  'Under head length mm','First thread mm','Last thread mm','Receiver OD mm','Receiver height mm','Receiver inset mm',
  'Usable receiver mm','Blind floor mm','Overlap target mm','Overlap mm','Shoulder room mm','Tail beyond receiver mm',
  'To blind floor mm','Measured overlap mm','Measured shoulder room mm','Measured tail beyond receiver mm','Measured to blind floor mm',
  'Set weight g (once)','Fit holds','Checks']
 for(const p of r.hardware.rockers)for(const h of p.holes){
   const a=h.axle
   if(!a)continue
   const t=a.spec
   for(const [i,end] of a.ends.entries()){
     const s=i===1&&t.left?t.left:t.drive
     const path=a.paths[i],b=path&&t.bolt,f=path?.fit,g=path?.measuredFit
     rows.push([ctx.doc.name,ctx.doc.revision,p.key,h.id,end.side,rockerStatus(p),a.split?'Two lug bolts':'One through bolt',
      h.stack?'Spacer':'Stand-off',end.required,s.spacer,s.shims.map(n=>String(n)).join(' + '),end.measured?end.shims:null,
      end.measured?end.spacer+end.shims:null,end.measured?end.residual:null,t.tolerance,s.spacerOd,
      s.cap,s.capOd,end.face,end.capFace,end.capClearance,
      path?.side??'Shared through bolt',path?.head,path?.receiver,path?.grip,path?.measuredGrip,
      b?.diameter,b?.headOd,b?.headHeight,b?.length,b?.start,b?.end,b?.nutOd,b?.nutHeight,b?.inset,b?.depth,b?.bottom,b?.target,
      f?.overlap,f?.shoulderRoom,f?.tail,f?.bottomRoom,g?.overlap,g?.shoulderRoom,g?.tail,g?.bottomRoom,
      i===0?t.grams:null,plateIssues(p).join(' / '),a.notes.join(' / ')])
   }
 }
 return {title:'Axles and shims',columns,rows}
}
