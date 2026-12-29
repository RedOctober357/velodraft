import type {Scene,V} from '../types'
import type {Report,Row} from '../linkage/model'
import {O,pt,add,sub,angle,delta,rot,vec,dist} from '../math'
import {placedModels} from '../partModels'
import {Shell} from '../scene/model'
import {referenceChunk} from '../scene/reference'
import {yokeMesh} from '../scene/yokeBody'
import type {Chunk} from '../scene/render'
import {installedPart,nameOf} from '../rearPartsData'
import {type Band,type Triangle,type Near,meshTree,nearest,tolerance} from './distance'

export type Mounting={on:'frame'|'link',x:number,y:number,turn:number}
export const fixed:Mounting={on:'frame',x:0,y:0,turn:0}
export type Position={at:number,travel:number,origin:V,turn:number,rear:V,tag:string}
export type Piece={key:string,name:string,placed:boolean,parts:Chunk[],tree:ReturnType<typeof meshTree>}
export type Geometry={pieces:Piece[],bands:Band[],notes:string[],title:string}
export type Reading=Near&{pose:Position,axis:V}
export type Finding={piece:Piece,band:Band,values:Reading[],worst:number,limited:boolean}
export type Sweep={checks:Finding[],poses:Position[],geometry:Geometry,mount:Mounting,kind:'fixed'|'slider'|'shock',minimum:number}
export const place=(v:V,p:Position)=>add(p.origin,rot(v,p.turn))
export const local=(v:V,p:Position)=>rot(sub(v,p.origin),-p.turn)
export function status(gap:number,minimum:number,limited=false){
 if(limited)return 'Unresolved'
 if(gap<0)return 'Overlap'
 if(gap<=tolerance)return 'Contact risk'
 if(gap<minimum)return 'Below target'
 if(gap-tolerance<minimum)return 'At target'
 return 'Above target'
}
export const onHold=(r:Finding,min:number)=>r.limited||r.values[r.worst].gap<min+tolerance
export const pathPosition=(scene:Scene,mount:Mounting,report?:Report):Position[]=>{
 const {doc:{design:{g}},s}=scene
 if(!report){
   const at=g.sliderPosition
   if(g.sliderModel==='fixed')return [{at:0,travel:0,rear:s.p.rear,origin:O,turn:0,tag:'Design'}]
   // Changing a slider position moves the axle relative to the welded
   // frame. The insert's datum offset is already in the current position.
   const count=Math.max(20,Math.ceil(g.sliderTravel*2))
   return unique([...Array.from({length:count+1},(_,i)=>i*g.sliderTravel/count),at]).map(t=>({
     at:t,travel:t-at,rear:add(s.p.rear,vec(g.sliderAxis,at-t)),origin:O,turn:0,
     tag:Math.abs(t-at)<1e-7?'Design':!t?'Forward':t===g.sliderTravel?'Back':''
   }))
 }
 const home=report.rows[0]
 const axis=(r:Row)=>{
    const a=pt(...r.points.A),p=pt(...(r.points.B||r.points.R))
    if(dist(a,p)<.0001)throw Error('The lower link has no defined axis.')
    return angle(sub(p,a))
 }
 const base=axis(home),sag=report.sag
 const rows=[...report.rows,sag].sort((a,b)=>a.s-b.s)
 return rows.filter((row,i)=>!i||row.s-rows[i-1].s>1e-7).map(row=>{
    const follow=mount.on==='link',turn=follow?delta(axis(row)-base):0
    // X/Y are expressed in frame coordinates at top-out. Both the offset
    // and the yoke rotate with A–B (or A–R on a direct single pivot).
    const anchor=follow?pt(...row.points.A):O
    const origin=add(anchor,rot(pt(mount.x,mount.y),turn))
    return {at:row.s,travel:row.travel,origin,turn:turn+mount.turn,rear:pt(...row.points.R),
      tag:row.s<1e-7?'Top-out':Math.abs(row.s-report.stroke)<1e-7?'Bottom-out':Math.abs(row.s-sag.s)<1e-7?'Sag':''}
 })
}
function unique(values:number[]){return values.sort((a,b)=>a-b).filter((v,i,a)=>!i||v-a[i-1]>1e-7)}

function piece(parts:Chunk[],key:string,name:string,placed:boolean):Piece{
 const faces:Triangle[]=[]
 for(const {data,shift} of parts){
    const vertex=(i:number)=>pt(data[i]+shift.x,data[i+1]+shift.y,data[i+2]+shift.z)
    for(let i=0;i<data.length;i+=18)faces.push([vertex(i),vertex(i+6),vertex(i+12)])
 }
 return {parts,key,name,placed,tree:meshTree(faces)}
}
// Read exactly the triangles the editor draws, including the BB relief,
// plug, socket and bridge. A placed part replaces only the covered side.
export function geometry(scene:Scene):Geometry{
 const {doc,s}=scene,g=doc.design.g
 if(s.motion||!g.yoke)throw Error('Choose a yoke to calculate its surface clearance.')
 const models=placedModels(scene).filter(p=>p.model.mount==='yoke')
 const notes:string[]=[],pieces:Piece[]=[]
 if(doc.drawing.models?.some(m=>m.mount==='yoke'&&!m.visible))notes.push('Hidden yoke models are excluded. Review the visible surfaces before using these values.')
 const covered=(left:boolean)=>models.some(p=>p.left===left||p.model.side==='whole')
 for(const model of models){
   const whole=model.model.side==='whole'
   pieces.push(piece([referenceChunk(model)],whole?'whole':model.left?'left':'drive',whole?'Whole model':model.left?'Non-drive model':'Drive model',true))
 }
 if(models.length)notes.push('Uses the visible model at its registered position. Verify units, origin and alignment to the BB and stays.')
 const shell=new Shell(true)
 yokeMesh(shell,scene,left=>!covered(left),false,id=>shell.part(id))
 const chunks=shell.parts()
 for(const [key,name] of [['drive','Drive arm'],['left','Non-drive arm'],['bridge','Bridge']]){
   const part=chunks.filter(c=>c.component===key)
   if(part.length)pieces.push(piece(part,key,name,false))
 }
 if(!pieces.length||!pieces.some(p=>p.key==='whole')&&(!pieces.some(p=>p.key==='drive')||!g.yokeDs&&!pieces.some(p=>p.key==='left')))throw Error('One or more yoke surfaces are missing. Check the shoulder layout and BB diameter.')
 if(pieces.some(p=>!p.placed))notes.push('Catalog and custom arm surfaces are illustrations. Verify the actual part, especially the throat and plug shoulders.')
 if(models.length&&!models.some(p=>p.model.side==='whole')&&!g.yokeDs)notes.push('No bridge is inferred between separate models. Place a whole model to check a real bridge.')
 if(s.stayJoints?.some(j=>j.spec.end==='B'&&(j.spec.draft||j.holds.length)))notes.push('The yoke joints still need review in Hardware fit.')
 if(!s.tubes.cs?.form_ok||!g.yokeDs&&!s.tubes.csL?.form_ok)notes.push('Stay shape on hold. An illustrated end may use the chord instead of a formed tangent.')
 if(g.referenceCrank&&g.bbPresent)notes.push('Reference crank. Confirm the installed chainline, rings and both arms.')
 const bands:Band[]=[{key:'tire',kind:'tire',title:'Rear tire',low:g.rearDia/2-g.rearTire,high:g.rearDia/2,side:1,face:0,note:'Round section · mounted OD and width'}]
 if(g.bbPresent){
   for(const c of s.gaps){
     if(c.kind==='tire')continue
     if(c.kind==='ring'){
       const t=[g.ring,g.ring2,g.ring3][c.index]
       bands.push({key:'ring'+c.index,title:['Main','Inner','Third'][c.index]+' ring · '+t+'T',kind:'ring',low:c.low,high:c.high,face:c.face,side:1,note:(c.measured?'Entered':'Estimated')+' OD · tooth band'})
     }else{
       const side=c.id==='csL'?-1:1
       let low=c.low,outline=c.outline?.length?c.outline:undefined,source=c.origin||'Arm estimate'
       if(!c.measured&&c.origin==='Flat estimate'&&g.crankCheckStart===0&&g.spindle/2<low){
         // Stay checks normally start well beyond the spider. The yoke sits
         // closer to the spindle, so also show the inboard flat estimate.
         low=Math.max(0,g.spindle/2)
         if(outline)outline=[[low,outline[0][1]],...outline]
         source='Flat estimate to spindle'
       }
       bands.push({key:side>0?'armD':'armN',title:side>0?'Drive crank':'Non-drive crank',kind:'arm',side,face:c.face*side,low,high:c.high,outline,note:source+' · 360°'})
     }
   }
   if(bands.filter(b=>b.kind==='arm').length<2)notes.push('Crank sweep unavailable. Check the inner face measurements and radial limits.')
   if(bands.some(b=>b.kind==='arm'&&b.low>g.spindle/2+.001))notes.push('Arm checks cover only the indicated radial range. Verify the root and spider separately.')
 }
 const installed=installedPart(doc,'yoke')
 return {title:installed?nameOf(installed):'Custom yoke',pieces,bands,notes}
}

// Travel and slider stops are sampled. Within each pose, the same neutral
// triangle tree serves every target, so a slider sweep tests the cranks once.
export async function sweep(geo:Geometry,scene:Scene,mount:Mounting=fixed,report?:Report,progress?:(n:number)=>boolean):Promise<Sweep>{
 const poses=pathPosition(scene,mount,report),checks:Finding[]=[]
 const minimum=report?scene.doc.design.linkage!.hardware.minimum:scene.doc.design.g.minGap
 let mark=performance.now(),count=0
 if(!poses.length)throw Error('No axle positions are available.')
 for(const piece of geo.pieces)for(const band of geo.bands){
    const values:Reading[]=[]
    let worst=0,limited=false,last:Near|undefined,prev:V|undefined
    for(const pose of poses){
       const axis=local(band.kind==='tire'?pose.rear:O,pose)
       if(!last||!prev||dist(axis,prev)>1e-8)last=nearest(piece.tree,band,axis)
       prev=axis
       const reading={...last,pose,axis}
       limited||=reading.limited
       if(!values.length||reading.gap<values[worst].gap)worst=values.length
       values.push(reading)
       count++
       if(progress&&performance.now()-mark>18){
          if(!progress(count/(poses.length*geo.pieces.length*geo.bands.length)))throw Error('Stopped')
          await new Promise(ok=>setTimeout(ok,0))
          mark=performance.now()
       }
    }
    checks.push({piece,band,values,worst,limited})
 }
 checks.sort((a,b)=>Number(b.limited)-Number(a.limited)||a.values[a.worst].gap-b.values[b.worst].gap)
 return {checks,poses,mount,geometry:geo,minimum,kind:report?'shock':poses.length>1?'slider':'fixed'}
}
