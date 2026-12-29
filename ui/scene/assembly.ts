import {fitting,headAt,reservoirParts,winding} from '../linkage/fit'
import {tubeRuns} from '../linkage/members'
import {armSkin} from './moving'
import {Cheek,cheeks,linkPaint,rim,pairFor} from '../linkage/shapes'
import {boredPlate,rockerHardware} from './rockers'
import {bearingAt} from '../linkage/plates'
import {supports} from '../linkage/supports'
import {xyz} from '../linkage/model'
import {V,Pattern,TubeModel,Scene,activeIds,shopName} from '../types'
import {add,sub,mul,len,pt,mid,unit,off,dist,cos,sin,clamp,O,fmt,compact} from '../math'
import {asBuilt,X,Y,Z,axisCamera,Shell,member,transform,turn,Basis,fromBasis,color} from './model'
import {dropoutBody,dropoutMesh} from './dropoutBody'
import {movingSurfaces} from '../yoke/moving'
import {yokeMesh} from './yokeBody'
import {rearHardware,visualContour} from './stayHardware'
import {references} from './reference'
import {wheel,fork,controls,steer,identity,crankset,annulus,pipe} from './parts'
import {cableHousing} from './housing'
import {loadProfile,apparatus} from '../mountModel'
import {tubePaint} from '../paint'
import type {Camera,Marker} from './Viewer'
import type {Chunk,Texture} from './render'

export type Viewpoint='orbit'|'top'|'drive'|'other'|'front'|'back'
export const viewBasis=(pose:Viewpoint):Basis=>({
 orbit:turn(asBuilt,31,19),
 drive:asBuilt,
 other:axisCamera(mul(Z,-1),Y),
 top:axisCamera(Y,mul(Z,-1)),
 back:axisCamera(mul(X,-1),Y),
 front:axisCamera(X,Y),
})[pose]
export type Group='bike'|'frame'|'rear'|'rolling'|'front'
import {bagMesh} from './bags'
export type Show={bagArt?:boolean,bags?:boolean,mounts?:boolean,shopDrawings?:boolean,bottles?:boolean,cables?:boolean,reference?:boolean,group:Group,tires:boolean,drive:boolean,spokes:boolean,travel:number,angle:number,crank:number,active:string,labels:boolean}
// The front detail only includes short stubs of the main tubes.
const carriesMounts=(group:Group,id:string)=>group==='front'?id.startsWith('fb'):
 group==='rear'?['cs','ss','csL','ssL','bb','st','sbr','cbr'].includes(id):group!=='frame'||!id.startsWith('f')
export function hasMounts(s:Scene['s'],group:Group){
 return s.mounts.some(r=>r.spec.enabled&&r.marks.length&&carriesMounts(group,r.spec.tube))||
    s.routes.some(r=>r.spec.enabled&&r.mark&&carriesMounts(group,r.spec.tube))
}
// Join both faces of the rounded plate, including the change in lateral
// offset between bosses. The small chamfer and bolt caps are visual cues.
function plate(shell:Shell,face:Cheek,tone:string){
 const {centers,radius,thickness}=face
 const flat=thickness/2,lip=Math.min(1,flat*.28,radius*.13)
 const ring=(r:number,z:number)=>rim(centers,r).map(q=>off(q,0,0,z))
 const bottom=ring(radius-lip,-flat),low=ring(radius,-flat+lip)
 const top=ring(radius-lip,flat),high=ring(radius,flat-lip)
 shell.join(bottom,low,tone)
 shell.join(low,high,tone)
 shell.join(high,top,tone)
 const center=mul(centers.reduce(add),1/centers.length)
 for(let i=0;i<top.length;i++){
   const j=(i+1)%top.length
   shell.tri(tone,off(center,0,0,flat),top[i],top[j])
   shell.tri(tone,off(center,0,0,-flat),bottom[j],bottom[i])
 }
}

export function assembly(scene:Scene,pats:Pattern[],opt:Show,decal?:Texture,badge?:Texture,badgeFocus=false,named=false,top?:Texture){
 if(named)scene={...scene,shopDrawings:opt.shopDrawings===true}
 const {s,doc}=scene,k=doc.style,g=doc.design.g
 const {p,m}=s
 const gear=doc.design.loadout!=='bike'
 const {group,tires,drive,spokes,travel,angle,crank,active,mounts=true,bottles=gear,bags=gear}=opt
 const shell=new Shell(named)
 const rear=group==='rear',nose=group==='front'
 const body=group==='bike'||group==='rolling'
 const hardware=group!=='frame'
 const use=(id:string)=>badgeFocus?id==='ht':id.startsWith('f')?body||nose:nose?['dt','tt','ht'].includes(id):rear?['cs','ss','csL','ssL','bb','st','sbr','cbr'].includes(id):true
 const ids=activeIds(doc.design,s).filter(use)
 const invalid:string[]=[]
 const front=steer(scene,travel,angle)
 for(const id of ids){
   shell.part((id.startsWith('f')?'Fork':'Frame')+' / '+shopName(id))
   const tube=s.tubes[id],tone=active===id?'#137AF5':tube.form_ok?(id.startsWith('f')?k.fork:tubePaint(k,id)):'#DE8135'
   if(!tube.form_ok||!tube.pattern_ok)invalid.push(shopName(id))
   const short=nose&&id!=='ht'&&!id.startsWith('f'),trim=short?Math.max(0,tube.length-135):0
   const patterns=pats.filter(p=>p.id===id&&(!short||p.end==='B')).map(visualContour).filter(p=>!p.issue)
   member(shell,scene,id,{tone,patterns,fitted:true,paint:tube.form_ok&&active!==id,decal:id==='dt'?decal:id==='ht'?badge:id==='tt'?top:undefined,low:true,start:trim,wall:true,move:id.startsWith('f')?front.move:undefined})
 }
 if(badgeFocus)return {parts:shell.parts(),invalid,ids}
 if(!nose){
   if(!g.bbPresent&&g.footrestWidth>0){
     shell.part('Frame / Footrest envelope')
     const x=g.footrestLength/2,w=g.footrestWidth/2,h=g.footrestDepth,r=Math.min(x/3,h/3,4)
     const edge=(z:number)=>[pt(-x+r,-h,z),pt(x-r,-h,z),pt(x,-h+r,z),pt(x,-r,z),pt(x-r,0,z),pt(-x+r,0,z),pt(-x,-r,z),pt(-x,-h+r,z)]
     const a=edge(-w),b=edge(w)
     shell.join(a,b,i=>i===4?color.band:k.accent)
     for(let i=1;i<a.length-1;i++){
       shell.tri(k.accent,a[0],a[i+1],a[i])
       shell.tri(k.accent,b[0],b[i],b[i+1])
     }
   }
   const custom=references(shell,scene,opt.reference!==false)
   const frame=s.pose||s.motion?.unloaded,h=doc.design.linkage?.hardware
   if(frame&&h){
     if(doc.drawing.suspensionYoke&&!movingSurfaces(shell,scene,frame,opt.reference!==false))invalid.push('Suspension yoke · check the host')
     shell.part('Suspension / Frame mounts')
     for(const m of supports(scene,frame)){
       const tab=doc.design.tubes[m.tube]
       if(!tab)continue
       for(const z of m.planes){
         const foot=off(m.anchor,0,0,Math.sign(z)*Math.min(Math.abs(z),tab.w*.36))
         const end=off(m.eye,0,0,z)
         if(dist(foot,end)>.1)shell.cylinder(foot,end,m.width*.74,k.frame,16,m.width*.57)
       }
     }
     const faces=cheeks(frame,h),rockers=s.motion?.rockers||[]
     const matched=new Set(rockers.flatMap(p=>p.holes.map(h=>h.id)))
     for(const face of faces){
       shell.part('Suspension / Plate '+face.id+' · '+(face.centers[0].z<0?'Non-drive':'Drive'))
       const pair=pairFor(face,rockers)
       if(pair&&boredPlate(shell,face,pair))continue
       if(pair&&!invalid.includes(pair.key))invalid.push(pair.key)
       plate(shell,face,pair?'#de8135':face.ear?tubePaint(k,'ss'):'#35445b')
     }
     for(const pair of rockers)if(!invalid.includes(pair.key)){
       shell.part('Suspension / Rocker hardware '+pair.key)
       for(const hole of pair.holes)rockerHardware(shell,pair,hole,xyz(frame.points[hole.id]))
     }
     for(const b of tubeRuns([...frame.bars,...frame.shock])){
       if(b.class==='plate'||b.class==='ear'||b.length<=.01)continue
       shell.part('Suspension / '+b.code+(b.side?' · '+b.side:''))
       if(b.code==='COIL'){
         const {points,wire}=winding(b)
         pipe(shell,points.map(q=>[q,wire]),'#df692e',10)
         continue
       }
       const tone=b.class==='body'?b.code==='ROD'?'#c69957':color.dark:linkPaint(k,b)
       const arm=s.motion?.armTubes?.find(v=>v.side===b.side&&v.code===b.code)
       if(arm){
         if(armSkin(shell,arm,tone,b))continue
         invalid.push(b.code+' '+b.side)
       }
       const shade=arm?'#de8135':tone
       if(b.chain.length>2)pipe(shell,b.chain.map(p=>[p,b.radius]),shade,24)
       else shell.cylinder(b.start,b.end,b.radius,shade,24)
     }
     shell.part('Suspension / Reservoir')
     if(frame.reservoir)for(const part of reservoirParts(frame.reservoir))shell.cylinder(part.a,part.b,part.r,part.c,30)
     if(h.piggy&&frame.shock[2]?.code==='RES')shell.cylinder(frame.shock[0].start,frame.shock[2].start,6.5,color.dark,16)
     const p=frame.points
     // Nominal contact envelopes. No bore or wall section implied.
     for(const t of frame.targets??[]){
       shell.part('Suspension / Boss '+t.joint)
       const q=xyz(p[t.joint])
       shell.cylinder(off(q,0,0,t.low),off(q,0,0,t.high),t.diameter/2,color.dark,40)
     }
     shell.part('Suspension / Shock shaft')
     shell.cylinder(xyz(p.E),xyz(p.F),Math.min(7.5,frame.shock.find(v=>v.code==='ROD')?.radius??h.shaftDia/2),color.dark,20)
     for(const id of frame.pivots){
       shell.part('Suspension / Pivot '+id)
       if(matched.has(id))continue
       const joint=frame.joints?.find(j=>j.id===id),bearing=joint?.bearing||bearingAt(h,id)
       const [a,b]=joint?[joint.drive,joint.left]:h.offsets[id],q=xyz(p[id])
       const pad=Math.max(joint?joint.bank/2:bearing.width*h.bearingCount/4,h.od/2,...faces.filter(f=>f.id.includes(id)).map(f=>f.thickness/2))
       if(joint?.extension){
         const e=joint.extension,neck=e.diameter?e.diameter/2:(bearing.id+(bearing.od-bearing.id)*.28)/2
         const half=bearing.width/2,reach=Math.max(pad,half+e.inside,half+e.outside)
         for(const sign of [1,-1]){
           const z=sign===1?a:-b
           annulus(shell,q,bearing.od/2+2,bearing.od/2,z,2*pad,color.dark,identity,32)
           annulus(shell,q,bearing.od/2,bearing.id/2,z,bearing.width,color.steel,identity,32)
           for(const [dir,length] of [[1,e.outside],[-1,e.inside]])if(length>0)
             annulus(shell,q,neck,bearing.id/2,z+sign*dir*(half+length/2),length,'#16887d',identity,32)
           if(!['A','D','G'].includes(id))shell.cylinder(off(q,0,0,z-reach-2),off(q,0,0,z+reach+2),bearing.id/2,color.band,16)
         }
         if(['A','D','G'].includes(id))shell.cylinder(off(q,0,0,-b-reach-2),off(q,0,0,a+reach+2),bearing.id/2,color.band,16)
         continue
       }
       for(const z of [a,-b]){
         annulus(shell,q,bearing.od/2+2,bearing.id/2,z,2*pad+1.4,color.dark,identity,32)
         annulus(shell,q,bearing.od/2-1,bearing.id/2,z+Math.sign(z)*(pad+1),1.1,color.steel,identity,32)
       }
       // The two outboard banks are not a cross-brace through the wheel.
       // Only fixed frame pivots have a shared symbolic shaft here.
       if(['A','D','G'].includes(id))shell.cylinder(off(q,0,0,-b-pad-2),off(q,0,0,a+pad+2),bearing.id/2,color.band,16)
       else for(const z of [a,-b])shell.cylinder(off(q,0,0,z-pad-2),off(q,0,0,z+pad+2),bearing.id/2,color.band,16)
     }
     for(const id of ['E','F'] as const){
       shell.part('Suspension / Shock mount '+id)
       if(matched.has(id))continue
       const q=xyz(p[id]),gap=h[id==='E'?'gapE':'gapF']/2
       const [a,b]=id==='F'?h.offsets.F:[gap+h.tab/2,gap+h.tab/2]
       const pad=id==='F'&&faces.some(f=>f.id.includes(id))?h.rocker/2:h.tab/2
       shell.cylinder(off(q,0,0,-gap),off(q,0,0,gap),10,color.band,20)
       for(const z of [a,-b])annulus(shell,q,10,h[id==='E'?'boltE':'boltF']/2,z,pad*2+1.5,color.dark,identity,24)
       const rad=h[id==='E'?'boltE':'boltF']/2
       if(fitting(h)&&headAt(h)===id){
          for(const z of [a,-b])shell.cylinder(off(q,0,0,z+Math.sign(z)*(pad+1.5)),off(q,0,0,z-Math.sign(z)*pad),rad,color.steel,12)
       }else shell.cylinder(off(q,0,0,-b-pad-1.5),off(q,0,0,a+pad+1.5),rad,color.steel,12)
     }
     shell.part('Suspension / Rear axle')
     for(const z of [-1,1])annulus(shell,xyz(p.R),g.rearAxle/2+9,g.rearAxle/2,z*(g.hubWidth/2+3),6,k.accent,identity,40)
     shell.part('Suspension / Idler')
     if(frame.idler)annulus(shell,xyz(p.I),Math.abs(frame.idler)*g.chainPitch/(Math.PI*2),6,g.chainLine,7,color.dark,identity,32)
   }else{
     shell.part('Rear hardware / Yoke')
     const arms=yokeMesh(shell,scene,left=>!custom('yoke',left?'L':''))
     for(const suffix of ['','L']){
       const z=(suffix?-1:1)*(g.hubWidth/2+3)
       if(!custom('dropout',suffix)){
         shell.part('Rear hardware / Dropout · '+(suffix?'Non-drive':'Drive'))
         const body=dropoutBody(scene,!!suffix)
         if(body)dropoutMesh(shell,scene,body)
         else{
           const center=off(p.rear,0,0,z)
           annulus(shell,p.rear,g.rearAxle/2+9,g.rearAxle/2,z,6,k.accent,identity,40)
           for(const pair of ['cs','ss'])rearHardware(shell,scene,pair+suffix,'A',center,6,k.accent)
         }
       }
       if(g.yoke&&(!suffix||!g.yokeDs)&&!custom('yoke',suffix)&&!(suffix?arms.left:arms.drive)){
         shell.part('Rear hardware / Yoke')
         const seat=pt(-g.bbWidth*.21,0,(suffix?-1:1)*g.bbWidth*.33)
         rearHardware(shell,scene,'cs'+suffix,'B',seat,9.5,k.accent)
       }
     }
   }
   if(g.bbPresent&&drive&&hardware)crankset(shell,scene,crank)
   if(hardware)wheel(shell,scene,false,p.rear,identity,tires,drive,spokes)
 }
 if(mounts||group==='bike'&&bottles){
   if(mounts)for(const row of s.routes.filter(x=>x.spec.enabled&&carriesMounts(group,x.spec.tube))){
     const a=row.mark,f=row.spec
     shell.part('Mounts / '+shopName(f.tube)+' · '+f.kind)
     if(!a)continue
     const r=f.width*.5,c=row.holds.length?'#d17936':f.kind==='port'?color.dark:color.steel
     if(f.kind==='boss')shell.cylinder(add(a.skin,mul(a.ray,-1)),add(a.skin,mul(a.ray,3)),r,c,18)
     else{
        const p=f.kind==='guide'?add(a.skin,mul(a.ray,r-.28)):add(a.skin,mul(a.ray,-r*.72))
        const z=mul(a.axis,f.length*.5)
        shell.cylinder(sub(p,z),add(p,z),r,c,24)
        if(f.kind==='guide')shell.cylinder(sub(p,mul(z,1.01)),add(p,mul(z,1.01)),r*.63,color.dark,18)
     }
   }
   for(const [i,row] of s.mounts.entries()){
     if(!row.spec.enabled||!carriesMounts(group,row.spec.tube))continue
     const {spec:q,envelope:e}=row
     const station=shopName(q.tube)+' · Row '+(i+1)
     const project=q.tube.startsWith('fb')?front.move:identity
     if(mounts&&row.marks.length){
       shell.part('Mounts / '+station)
       for(const b of row.marks){
         const tip=project(add(b.skin,mul(b.normal,Math.max(.35,q.height))))
         shell.cylinder(project(add(b.skin,mul(b.normal,-1.5))),tip,q.diameter/2,color.steel,18)
         if(b.shim&&b.shim>.01)shell.cylinder(tip,project(add(b.skin,mul(b.normal,q.height+b.shim))),q.diameter/2+.6,color.brass,18)
       }
     }
     if(e&&group==='bike'&&bottles){
       shell.part((!q.load||q.load==='bottle'?'Water bottles / ':'Cargo / ')+station)
       // Removable cage hardware travels with the load, even when filtering a GLB.
       for(const b of row.marks){
         const tip=add(b.skin,mul(b.normal,Math.max(.35,q.height)))
         shell.cylinder(tip,add(b.skin,mul(b.normal,q.lift+2)),q.diameter*.37,color.dark,12)
       }
       const at=(f:number)=>mid(e.start,e.end,f)
       const {body,cap,straps,bodyColor}=loadProfile(q),r=q.width/2
       const spin=(list:number[][],ink:string)=>pipe(shell,list.map(([x,k])=>[at(x),k*r]),ink,32)
       spin(body,bodyColor);spin(cap,color.band)
       for(const [x,w] of straps)shell.cylinder(at(x/q.length),at((x+w)/q.length),r+1,color.dark,28)
       const cage=(u:number,w:number,z=0)=>off(add(at(u),mul(e.normal,w)),0,0,z)
       const {isPump,brad,center,span,railStart,railEnd}=apparatus(q)
       // Side plane winding flips for a reversed load or an opposite tube face.
       const plate=(start:number,end:number,bottom:number,thickness:number,width:number,ink:string)=>{
          const contour=(z:number)=>{
             const p=[cage(start/q.length,bottom,z),cage(end/q.length,bottom,z),cage(end/q.length,bottom+thickness,z),cage(start/q.length,bottom+thickness,z)]
             return e.axis.x*e.normal.y-e.axis.y*e.normal.x<0?p.reverse():p
          }
          const a=contour(-width/2),b=contour(width/2)
          shell.join(a,b,ink)
          shell.quad(ink,a[0],a[3],a[2],a[1])
          shell.quad(ink,b[0],b[1],b[2],b[3])
       }
       if(q.rail)plate(railStart,railEnd,-r-q.lift-6+q.height,6,16,color.band)
       if(isPump||brad){
         plate(center-span/2,center+span/2,-r-q.lift+q.height,Math.max(2,q.lift-q.height),brad?50:15,color.dark)
         continue
       }
       const spine=Math.max(.63,(q.base+(q.count-1)*q.pitch)/q.length)
       pipe(shell,[[cage(0,.14*r),2.6],[cage(0,-r),2.6],[cage(spine,-r),2.6]],color.dark,12)
       if(!straps.length)for(const side of [-1,1]){
         const rib:[V,number][]=[]
         for(let j=0;j<=12;j++){
           const t=j/12
           rib.push([cage(.08+.49*t,-(r+1)*cos(180*t),side*(r+1)*sin(180*t)),2.4])
         }
         rib.push([cage(.625,.91*r),2.4])
         pipe(shell,rib,color.dark,10)
       }
     }
   }
 }
 if(body||nose){
   wheel(shell,scene,true,front.front,front.move,tires,drive,spokes)
   fork(shell,scene,travel,angle)
   if(group==='bike'){
     controls(shell,scene,angle,drive)
     if(bags)bagMesh(shell,scene,front.move,sub(front.front,p.front),opt.bagArt!==false)
     if(opt.cables)cableHousing(shell,scene,front,drive)
   }
 }
 return {parts:shell.parts(),invalid,ids}
}
export function viewCamera(parts:Chunk[],pose:Viewpoint|Basis,focus?:{point:V,span:number}):Camera{
 const basis=typeof pose==='string'?viewBasis(pose):pose
 if(focus)return {basis,origin:focus.point,width:focus.span,height:focus.span*.73,depth:4800}
 let x1=Infinity,y1=Infinity,z1=Infinity,x2=-Infinity,y2=-Infinity,z2=-Infinity
 const [a,b,c]=basis
 for(const {data} of parts){
    for(let i=0;i<data.length;i+=6){
       const u=data[i],v=data[i+1],w=data[i+2]
       const x=a.x*u+a.y*v+a.z*w,y=b.x*u+b.y*v+b.z*w,z=c.x*u+c.y*v+c.z*w
       x1=Math.min(x1,x);x2=Math.max(x2,x);y1=Math.min(y1,y);y2=Math.max(y2,y);z1=Math.min(z1,z);z2=Math.max(z2,z)
    }
 }
 if(!Number.isFinite(x1+x2+y1+y2+z1+z2))return {basis,width:1000,height:550,origin:O}
 const origin=fromBasis(basis,pt((x1+x2)/2,(y1+y2)/2,(z1+z2)/2))
 return {basis,origin,width:(x2-x1)*1.06,height:(y2-y1)*1.06,depth:1.3*Math.hypot(x2-x1,y2-y1,z2-z1)}
}
export function frameMarks(scene:Scene,opt:Show):Marker[]{
 const {s,doc}=scene,{p}=s,g=doc.design.g
 const {group,labels,active,angle,travel}=opt
 if(!labels)return []
 if(s.tubes[active]){
   const t=s.tubes[active]
   const move=active.startsWith('f')?steer(scene,travel,angle).move:identity
   return [{at:move(t.a),text:'A',dy:32,dx:-12},{at:move(t.b),text:'B',dy:-32,dx:12}]
 }
 const list:Marker[]=[]
 if(group!=='front'){
   list.push({at:p.rear,text:'Rear '+compact(g.hubWidth),dx:-24,dy:-39})
   if(g.bbPresent)list.push({at:p.bb,text:'BB '+compact(g.bbWidth),dx:14,dy:35})
 }
 if(group!=='rear'){
    if(group!=='frame'){
      const {front,move}=steer(scene,travel,angle)
      list.push({at:move(front),text:'Front '+compact(g.frontHub),dx:28,dy:34})
      if(group==='bike')list.push({at:move(off(p.barEnd,0,0,g.barWidth/2)),text:'Bar '+compact(g.barWidth),dx:8,dy:-33})
    }else{
      list.push({at:p.htTop,text:'Head '+fmt(s.m.headLength),dx:21,dy:30})
    }
 }
 return list
}

