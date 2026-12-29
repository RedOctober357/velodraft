import {Doc,Scene,G,V,Mark,Prefs,pairedStock,activeIds,tubeLabel,profile} from '../types'
import {mid,add,sub,off,mul,xy,dist,rot,cos,sin,pt,vec,angle,unit,perp,polar,fmt,compact,fmtU,clamp,times,along,linePath} from '../math'
import {xyz} from '../linkage/model'
import {borders,visibleRim} from '../linkage/members'
import {cheeks,elevation,rim,visibleJoint,pairFor,openingPath} from '../linkage/shapes'
import {supports} from '../linkage/supports'
import {envelope} from '../fork/drawing'
import {sideOrder,fittedSide} from '../scene/side'
import {jointLines,hardwareAnchor,hoodOutline,locateHood} from '../scene/stayHardware'
import {movingOutlines} from '../yoke/moving'
import {printedYoke} from './yoke'
import {seatCollar} from '../seatCollar'
import {transmission} from '../chain'
import {markData,markLabel} from '../marks'
import {Sheet,Box,C,newSheet,PrintCtx,pageMargin,head,foot,gauge,table,note,keyRow} from './draft'
import {tile} from './tile'
import {hasArch,forkBridgeSide,forkLeg,forkArchSide} from '../forkParts'
import {checks} from '../fitMath'
export type FrameView='bike'|'frame'|'triangle'|'rider'
export type FrameOptions={view:FrameView,centers:boolean,dimensions:boolean,markup:boolean,grid:boolean,paint:boolean}
export const frameDefault:FrameOptions={view:'bike',centers:false,dimensions:true,markup:true,grid:false,paint:false}
export const frameNames:Record<FrameView,string>={frame:'Frame layout',triangle:'Main triangle',bike:'Bicycle geometry',rider:'Rider position'}
export const placeXY=(x:number,y:number,k:number)=>(p:V)=>pt(x+p.x*k,y-p.y*k)
export const visibleTubes=(ctx:Scene,view:FrameView)=>activeIds(ctx.doc.design,ctx.s).filter(id=>id.startsWith('f')?view==='bike'||view==='rider':view!=='triangle'||!['ss','ssL','cs','csL'].includes(id))
export function extent(ctx:Scene,opt:FrameOptions){
 const {doc,s}=ctx,{p,m}=s,g=doc.design.g,all=visibleTubes(ctx,opt.view)
 const points=all.flatMap(id=>s.tubes[id].outlines.map(xy))
 points.push(p.bb,p.stTop,p.htTop,p.htBottom)
 for(const r of s.mounts.filter(o=>o.spec.enabled&&!o.spec.mockup&&all.includes(o.spec.tube))){
    points.push(...r.marks.map(b=>add(b.skin,mul(b.normal,r.spec.height))))
    if(r.envelope&&['bike','rider'].includes(opt.view)){
       const e=r.envelope
       for(const c of [e.start,e.end])points.push(add(c,mul(e.normal,e.width/2)),sub(c,mul(e.normal,e.width/2)))
    }
 }
 if(opt.view!=='triangle'){
    for(const row of movingOutlines(ctx,s.motion?.unloaded))points.push(...row.points)
    points.push(off(p.rear,-25,-25),off(p.rear,30,25))
    if(!s.motion)for(const h of doc.design.hoods||[])points.push(...hoodOutline(locateHood(ctx,h)))
    for(const fit of s.stayJoints||[]){const l=jointLines(fit);points.push(...l.base,...l.part)}
 }
 if(opt.view==='bike'||opt.view==='rider'){
    for(const key of ['front','rear'] as const){
      const r=g[`${key}Dia`]/2
      points.push(off(p[key],-r,-r),off(p[key],r,r))
    }
    points.push(p.trail,p.steerTop,p.barEnd,off(p.hands,55,20),off(p.saddle,g.saddleLength*.55,26),off(p.saddle,-g.saddleLength*.55,26))
    if(g.bbPresent)points.push(pt(0,-g.crank-20))
 }
 if(opt.view==='rider')points.push(off(p.head,130,145),off(p.hip,-75,50))
 if(opt.markup)for(const mark of doc.drawing.marks){
   const {a,b,c,d,e,arc,length,r,angleAt}=markData(ctx,mark)
   if(mark.kind==='angle')points.push(a,b,c,...arc,angleAt(.5,r+4))
   else if(mark.kind==='circle')points.push(off(a,-length,-length),off(a,length,length))
   else if(mark.kind==='line'||mark.kind==='note')points.push(a,b)
   else points.push(a,b,d,e)
 }
 let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity
 for(const point of points){
   left=Math.min(left,point.x);top=Math.max(top,point.y)
   right=Math.max(right,point.x);bottom=Math.min(bottom,point.y)
 }
 return {left,right,top,bottom,width:right-left,height:top-bottom}
}
export type ArtBounds=ReturnType<typeof extent>
export function frameArt(q:Sheet,ctx:Scene,opt:FrameOptions,origin:V,k:number,box:Box,full=false){
 const {doc,s}=ctx,{p,m}=s,g=doc.design.g,tubes=doc.design.tubes
 const project=placeXY(origin.x,origin.y,k)
 const ids=visibleTubes(ctx,opt.view),bike=['bike','rider'].includes(opt.view),rider=opt.view==='rider'
 const edge=C.ink,thin=C.muted,soft=C.line,highlight=C.blue,text=full?4.1:2.9
 const strokes=(p:V[],w=.24,c=edge,d:number[]=[],close=false,fill='')=>q.lines(p.map(project),w,c,d,close,fill)
 const item=(a:V,b:V,w=.35,c=edge,d:number[]=[])=>strokes([a,b],w,c,d)
 const ring=(at:V,r:number,w=.22,col=edge,fill='',d:number[]=[])=>{
   const u=project(at);if(r>0)q.circle(u.x,u.y,r*k,w,col,fill,d)
 }
 const axis=(v:V,r=full?6:1.45)=>{const a=project(v);q.cross(a.x,a.y,r,thin)}
 const pad=full?16:4.3
 if(opt.grid){
   q.layer='GRID'
   const step=100*k,l=box.x+pad,r=box.x+box.w-pad,b=box.y+box.h-pad,t=box.y+pad
   if(step>1){
    for(let x=origin.x+Math.ceil((l-origin.x)/step)*step;x<=r;x+=step)q.line(x,t,x,b,.11,C.soft)
    for(let y=origin.y+Math.ceil((t-origin.y)/step)*step;y<=b;y+=step)q.line(l,y,r,y,.11,C.soft)
   }
 }
 if(bike){
   q.layer='WHEELS'
   const rr=g.rearDia/2,fr=g.frontDia/2
   item(off(p.rear,-rr,-rr),off(p.front,fr,-fr),.24,soft)
   for(const end of ['front','rear'] as const){
    const center=p[end],radius=end==='front'?fr:rr,bsd=g[`${end}Bsd`],rim=g[`${end}Rim`]
    ring(center,radius,full?.31:.36,C.dark)
    ring(center,bsd/2,.21,thin);ring(center,bsd/2-rim,.20,thin)
    if(!full&&g[`${end}Pattern`]==='spokes'&&opt.paint){
      const n=clamp(Math.round(g[`${end}Spokes`]),4,64)
      for(let j=0;j<n;j++){
       const theta=j*360/n
       item(polar(center,theta,bsd/2-rim),polar(center,theta+(j%2?1:-1)*g[`${end}Cross`]*720/n,g[`${end}Pd`]/2),.09,C.grid)
      }
    }
    if(g.brakes==='disc')ring(center,g[`${end}Rotor`]/2,.15,C.line,'',[1.3,.9])
    ring(center,24,.26,edge)
    ring(center,g[`${end}Axle`]/2,.24,thin)
   }
   q.layer='FORK'
   const tangent=vec(180-g.headAngle),base=off(p.front,-g.rake*sin(g.headAngle),-g.rake*cos(g.headAngle))
   const fork=[p.steerTop,p.crown,mid(p.crown,base,.77),p.front]
   const build=doc.design.forkBuild
   if(build&&s.tubes.fb){
     const face=full?'':opt.paint?doc.style.fork:C.sheet
     for(const id of ['fs','fc','fb']){
       const t=s.tubes[id];if(!t)continue
       if(id==='fc'&&dist(xy(t.a),xy(t.b))<.5)ring(t.a,t.stations[0].h/2,.24,edge,face)
       else strokes(fittedSide({...t,outlines:envelope(ctx,t,xy)}).outline,full?.3:.22,edge,[],true,face)
     }
     if(build.dropout==='socket')strokes([s.tubes.fb.a,p.front],full?.25:Math.max(k*12,.35),edge)
     if(build.kind==='socket')strokes([p.crown,add(p.crown,mul(tangent,-g.crownDepth))],full?.25:Math.max(.5,k*g.crownRace),edge)
     ring(p.front,build.dropout==='barrel'?build.bossDiameter/2:13.5,.25,edge,face)
     ring(p.front,g.frontAxle/2,.25,edge,C.paper)
   }else{
     if(hasArch(g)){
       const axial=dist(p.crown,base),leg=forkLeg(g,axial)
       const place=(x:number,y:number)=>add(p.crown,rot(pt(x,y),-g.headAngle))
       // Keep the projecting arch connected to the lower in the schematic.
       strokes(forkBridgeSide(g,axial).map(a=>place(a.x,a.y)),full?.3:.22,edge,[],true,full?'':opt.paint?doc.style.fork:C.sheet)
       fork.splice(2,1,place(leg.crown,leg.line),place(Math.max(leg.crown,axial-18),leg.line))
     }
     if(!full)strokes(fork,Math.max(.54,22*k),C.dark)
     strokes(fork,full?.3:.22,edge)
   }
   if(opt.centers||opt.dimensions)item(off(p.steerTop,tangent.x*25,tangent.y*25),p.trail,.16,soft,[3,1.5])
   if(full&&!build){
      const normal=vec(90-g.headAngle,g.stanchion/2)
      for(const d of [normal,mul(normal,-1)])strokes([add(p.crown,d),add(mid(p.crown,base,.77),d),p.front],.18,C.muted,[6,2])
   }
   q.layer='CONTACT'
   const saddleL=polar(p.saddleBase,180+g.saddleTilt,g.saddleLength*.5),saddleR=polar(p.saddleBase,g.saddleTilt,g.saddleLength*.5)
   item(p.stTop,p.post,full?.4:Math.max(.48,15*k),edge)
   item(p.post,p.clamp,.33)
   item(saddleL,saddleR,full?.45:Math.max(.57,15*k),edge)
   strokes([mid(saddleL,p.saddleBase,.4),p.clamp,mid(p.saddleBase,saddleR,.7)],.26,thin)
   item(p.stemBase,p.bar,full?.38:Math.max(.52,21*k),edge)
   if(g.barStyle==='drop')strokes([p.bar,polar(p.bar,g.barAngle,g.barReach),p.hands,polar(p.bar,g.barAngle-74,g.barDrop)],.55,edge)
   else strokes([p.bar,p.hands,p.barEnd],.61,edge)
   ring(p.bar,g.barClamp/2,.27,edge,C.paper)
   ring(p.hands,13,.25,edge)
   if(!g.bbPresent&&g.footrestWidth>0){
    const x=g.footrestLength/2,y=-g.footrestDepth
    strokes([pt(-x,0),pt(-x,y),pt(x,y),pt(x,0)],.35,edge,[],true)
   }
   if(g.bbPresent){
    q.layer='DRIVE'
    ring(p.bb,m.ringRadius,.22,soft)
    ring(p.rear,m.cogRadius,.18,soft)
    item(p.pedalL,p.pedal,full?.32:.55,C.dark)
    for(const key of ['pedal','pedalL'])item(off(p[key],-38,0),off(p[key],38,0),full?.32:.51,thin)
    const drive=transmission(g,s)
    strokes(drive.route.flat(),.14,soft,[],true)
    if(drive.geared){
       ring(drive.c1,drive.guideRadius,.19,thin);ring(drive.c2,drive.tensionRadius,.19,thin)
       strokes([p.rear,drive.c1,drive.c2],.35,thin)
    }
   }
 }
 q.layer='TUBES'
 for(const id of sideOrder(g,1,doc.design.extraTubes)){
   if(!ids.includes(id))continue
   const t=s.tubes[id],other=id.endsWith('L')
   if(other&&!g.asymmetric&&!(id==='csL'&&(g.yokeSplit||g.yokeDs)))continue
   const color=doc.style.paintTubes?.[id]||((doc.style.finish==='contrast'&&id==='ht'||doc.style.finish==='rear'&&['cs','ss'].includes(id)||doc.style.finish==='split'&&['ht','tt','ss'].includes(id))?doc.style.accent:doc.style.frame)
   strokes(fittedSide(t).outline,full?.36:other?.22:.29,other?soft:edge,other?[3,2]:[],true,full||other?'':opt.paint?color:'#ebf2fa')
 }
 if(bike){
   // Hardware overlays the tube only on assembled views. Keep the bare
   // rim and the tube's actual profile legible on full-size layouts.
   const {at,h,r,lip,depth,mid,boltY,boltRadius:b,seal,up}=seatCollar(ctx)
   const fill=full?'':opt.paint?'#273443':C.paper
   q.layer='CONTACT'
   if(seal){
     const back=perp(up)
     const pt=(x:number,y:number)=>add(seal.base,add(mul(up,x),mul(back,y)))
     strokes([pt(0,-seal.r),pt(0,seal.r),pt(seal.height,seal.r),pt(seal.height,-seal.r)],full?.27:.18,edge,[],true,fill)
   }
   if(h>0){
     if(h>=5){
       const e=b*1.38
       const ear=[at(mid-e,r),...times(13).map(i=>at(mid-e*cos(15*i),boltY+e*sin(15*i))),at(mid+e,r)]
       strokes(ear,full?.27:.18,edge,[],true,fill)
       if(full||k*b>.32)ring(at(mid,boltY),b,full?.24:.13,edge,C.paper)
     }
     strokes([at(-depth,-r),at(-depth,r),at(lip,r),at(lip,-r)],full?.32:.22,edge,[],true,fill)
   }
 }
 q.layer='FITTINGS'
 for(const row of s.routes){
   const f=row.spec,p=row.mark
   if(!p||!f.enabled||row.holds.length||!ids.includes(f.tube))continue
   const c=f.kind==='guide'?add(p.skin,mul(p.ray,f.width*.5)):p.skin
   const half=mul(p.axis,f.length*.5)
   strokes([sub(c,half),add(c,half)],full?.48:.36,C.navy)
   if(full||opt.centers)axis(p.skin,full?2.15:.95)
 }
 q.layer='BOSSES'
 for(const row of s.mounts){
    const a=row.spec
    if(!a.enabled||a.mockup||!ids.includes(a.tube)||row.holds.length)continue
    for(const b of row.marks){
       const h=mul(b.normal,a.height),w=mul(b.axis,a.diameter/2)
       const l=sub(b.skin,w),r=add(b.skin,w)
       strokes([l,add(l,h),add(r,h),r],.25,thin)
       if(full||opt.centers)axis(b.skin,full?2.8:1.2)
    }
    if(bike&&row.envelope){
       const e=row.envelope,n=mul(e.normal,e.width/2)
       strokes([sub(e.start,n),sub(e.end,n),add(e.end,n),add(e.start,n)],.25,thin,[1.5,1],true)
    }
 }
 q.layer='TUBES'
 if(ids.includes('bb')&&g.bbPresent){
    ring(p.bb,tubes.bb.h/2,.35,edge,full?'':C.paper)
    ring(p.bb,tubes.bb.h/2-tubes.bb.wall,.17,thin)
 }
 if(opt.view!=='triangle'){
    if(s.motion&&doc.design.linkage){
      q.layer='SUSPENSION'
      const f=s.motion.unloaded,h=doc.design.linkage.hardware
      for(const row of movingOutlines(ctx,f))strokes(row.points,.24,row.left?thin:edge,row.left?[2,1]:[],true)
      for(const m of supports(ctx,f))if(m.d>.01)strokes(m.outline,.19,thin,[1,.7],true)
      if(f.reservoir)strokes(f.reservoir.corners.map(xy),.24,C.orange,[1.4,.65],true)
      for(const b of elevation({...f,bars:[...f.shock,...f.bars]})){
        const [a,z]=borders(b.chain,b.radius)
        if(!a)ring(xy(b.start),b.radius,.25,thin)
        else strokes([...z,...a.reverse()],.24,b.class==='body'?C.blue:edge,[],true)
        if(opt.centers&&a)strokes(b.chain.map(xy),.17,highlight,[2,1])
      }
      for(const face of cheeks(f,h)){
        if(face.side!=='Drive')continue
        strokes(rim(face.centers,face.radius).map(xy),.24,edge,[],true)
        const opening=openingPath(face,pairFor(face,s.motion.rockers),3)
        if(opening.length)strokes(opening.map(xy),.24,edge,[],true)
        if(opt.centers)strokes(face.centers.map(xy),.17,highlight,[2,1],!face.ear)
      }
      for(const [id,point] of Object.entries(f.points)){
        const loc=xyz(point)
        const j=visibleJoint(h,id,s.motion.rockers)
        const rad=visibleRim(f.targets,id,id==='R'?g.rearAxle/2+9:id==='I'&&f.idler?Math.abs(f.idler)*g.chainPitch/(Math.PI*2):j.radius)
        ring(loc,rad,.29,edge,full?'':C.paper)
        if(j.hardware){
           if(rad-j.hardware.radius>.1)ring(loc,j.hardware.radius,.2,thin)
           if(j.hardware.open)ring(loc,j.hardware.bore,.18,thin)
        }else if((f.pivots.includes(id)||id==='E'||id==='F')&&rad-j.bore>1)ring(loc,j.bore,.18,thin)
        if(opt.centers)axis(loc)
      }
    }
    if(!s.motion&&g.enableCSBridge)ring(p.bridgeCS,doc.design.tubes.cbr.h/2,.22,thin)
    if(!s.motion&&g.enableSSBridge)ring(p.bridgeSS,doc.design.tubes.sbr.h/2,.22,thin)
    if(!s.motion&&g.yoke){
       const shape=printedYoke(ctx,false)
       if(shape){
          q.layer='STAY_HARDWARE'
          strokes(shape.profile,.25,thin,[],true)
          if(g.yokeSplit){
            const far=printedYoke(ctx,true)
            if(far)strokes(far.profile,.2,thin,[2,1],true)
          }
       }else item(p.bb,hardwareAnchor(ctx,'cs','B'),full?.38:.85,C.muted)
    }
    if(!s.motion){
      q.layer='STAY_HARDWARE'
      for(const h of doc.design.hoods||[]){
        const left=h.id.endsWith('L')
        if(left&&!g.asymmetric&&doc.design.hoods?.some(p=>p.id===h.id.slice(0,2)))continue
        strokes(hoodOutline(locateHood(ctx,h)),.25,left?thin:edge,left?[2,1]:[],true)
        if(opt.centers)axis(locateHood(ctx,h).center)
      }
      for(const f of s.stayJoints||[]){
         const j=f.spec,{base,part,inner}=jointLines(f),left=j.id.endsWith('L')
         if(left&&!(j.end==='A'?g.asymmetric:g.yokeSplit)&&s.stayJoints?.some(p=>p.spec.id===j.id.slice(0,2)&&p.spec.end===j.end))continue
         const dash=left?[2,1]:[]
         if(!f.yokeAxis)strokes(base,.22,left?thin:edge,dash,true)
         if(j.diameter&&j.depth){
           strokes(part,.22,j.kind==='plug'?thin:edge,j.kind==='plug'||!j.wall?[1.8,1.2]:dash,true)
           if(full&&inner&&j.wall)strokes(inner,.16,thin,[1.8,1.2],true)
         }
         if(opt.centers)axis(f.cut)
      }
    }
    ring(p.rear,g.rearAxle/2,.32,edge,full?'':C.paper)
 }
 if(opt.centers){
    q.layer='CENTERS'
    for(const id of ids.filter(k=>k!=='bb'&&!(k.endsWith('L')&&pairedStock(k,g.asymmetric)))){
     strokes(s.tubes[id].stations.map(q=>q.p),.15,highlight,full?[10,2,2,2]:[2,.9])
    }
    for(const v of [p.bb,p.stTop,p.htTop,p.htBottom,p.ttA,p.ttB,p.dtB])axis(v)
    if(opt.view!=='triangle')axis(p.rear)
    if(bike){axis(p.front);axis(p.saddle);axis(p.bar)}
 }
 if(rider){
   q.layer='RIDER'
   const limb=(a:V[],width=1.5,color=C.blue)=>strokes(a,width,color)
   const contact=g.bbPresent?p.pedal:p.footContact
   if(g.bbPresent)limb([p.hip,p.kneeL,p.ankleL,p.pedalL],1.2,'#92a5bf')
   else limb([off(contact,-g.ankleFromHeel,0),off(contact,g.shoeLength-g.ankleFromHeel,0)],1)
   limb([p.hip,p.knee,p.ankle,contact])
   limb([p.hip,p.shoulder],2.4)
   limb([p.shoulder,p.elbow,p.wrist,p.hands],1.5)
   limb([p.shoulder,p.head],1.1)
   ring(p.head,85*clamp(g.height/1780,.45,1.5),.42,C.blue,C.pale)
   for(const v of [p.hip,p.shoulder,p.elbow,p.wrist,p.ankle,p.knee,contact]){
     const a=project(v);q.circle(a.x,a.y,1.37,.44,C.blue,C.paper)
   }
   for(const [v,d,val] of [[p.hip,-1,m.hipAngle],[p.elbow,1,m.elbowAngle],[p.knee,1,m.kneeAngle]] as const){
     const a=project(v),label=fmt(val)+'°',width=label.length*1.86
     let at=off(a,d*9,-4)
     if(v===p.knee&&!full){
       // Fit the label in the gap between the down tube and tire at the printed scale.
       const edges=g.downPresent&&s.tubes.dt?s.tubes.dt.outlines.map(project):[]
       const wheel=project(p.front),leg=project(p.htBottom)
       let best=Infinity
       for(const dy of [-4,4,6,8,10,12,14,16,18,20]){
         const y=a.y+dy
         if(y+2>box.y+box.h||y-2<box.y)continue
         let left=a.x+5
         edges.forEach((u,i)=>{
           const t=edges[(i+1)%edges.length]
           if(Math.max(u.y,t.y)<y-2||Math.min(u.y,t.y)>y+2)return
           const xAt=(level:number)=>u.y===t.y?Math.max(u.x,t.x):u.x+(t.x-u.x)*clamp((level-u.y)/(t.y-u.y),0,1)
           left=Math.max(left,xAt(y-2)+1,xAt(y+2)+1)
         })
         const r=g.frontDia*k/2+1,delta=Math.max(0,Math.abs(wheel.y-y)-2)
         const tire=wheel.x-Math.sqrt(Math.max(0,r*r-delta*delta))
         const fork=y<wheel.y-r+3?leg.x-k*(forkArchSide(g)==='rear'?60:24):Infinity
         const right=Math.min(box.x+box.w-1,tire,fork)-width
         if(left>right||left>a.x+17)continue
         const x=clamp(a.x+9,left,right),score=(x-a.x)**2+dy**2
         if(score<best){at=pt(x,y);best=score}
       }
     }
     q.line(a.x,a.y,at.x-d,at.y,.24,highlight)
     if(!full)q.fill(at.x-(d<0?width:0)-.4,at.y-2,width+.8,4,C.paper)
     q.text(at.x,at.y+1,label,3.15,highlight,'bold',d<0?'end':'start',width)
   }
 }



 const dim=(a:V,b:V,d:V,e:V,value:string,color=highlight)=>{
   const l=dist(d,e)
   if(l<.001)return
   const angleDeg=angle(sub(e,d)),bearing=angleDeg>90?angleDeg-180:angleDeg< -90?angleDeg+180:angleDeg
   for(const [x,y] of [[a,d],[b,e]]){
     if(dist(x,y)>.6)q.lines([x,add(y,mul(unit(sub(y,x)),1.4))],.16,color,[full?5:1.6,full?2:1])
   }
   q.arrow(d,e,color,.2,full?3.5:1.85,true)
   const wide=value.length*text*.61
   const shift=mid(d,e)
   const label=polar(shift,bearing-90,1.3)
   if(l>wide*.85||full){
     if(!full){
       const at=polar(label,bearing-90,text*.34)
       q.lines([[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>add(at,rot(pt(x*(wide*.5+.55),y*text*.61),bearing))),0,'',[],true,C.paper)
     }
     q.text(label.x,label.y,value,text,color,'mono','middle',full?Math.max(16,l):Math.max(9,l+4),bearing)
   }
 }
 if(opt.dimensions&&!rider){
   q.layer='DIMENSIONS'
   const b=project(p.bb),f=project(p.front),r=project(p.rear),h=project(p.htTop)
   const x=full?box.x+box.w-11:box.x+box.w-3,y=full?box.y+12:box.y+6
   const low=full?box.y+box.h-10:box.y+box.h-3
   const control=(value:number)=>fmt(value,full?2:1)
   dim(b,h,pt(b.x,y),pt(h.x,y),control(m.reach))
   const stackx=x
   dim(b,h,pt(stackx,b.y),pt(stackx,h.y),control(m.stack))
   if(opt.view!=='triangle'){
     if(bike)dim(r,f,pt(r.x,low),pt(f.x,low),control(m.wheelbase))
     const delta=full?31:7
     const n=mul(perp(unit(sub(b,r))),delta)
     dim(r,b,add(r,n),add(b,n),control(m.chainstay))
   }
   if(!bike){
     const ta=project(p.ttA),tb=project(p.ttB),hb=project(p.htBottom)
     const v=mul(perp(unit(sub(tb,ta))),full?-27:-6)
     if(g.topPresent)dim(ta,tb,add(ta,v),add(tb,v),control(m.actualTop),C.navy)
     const w=mul(perp(unit(sub(h,hb))),full?Math.max(tubes.ht.h,tubes.ht.h2)/2+18:Math.max(tubes.ht.h,tubes.ht.h2)*k/2+5)
     dim(hb,h,add(hb,w),add(h,w),control(m.headLength),C.navy)
   }
   const drawAngle=(pivot:V,a:number,r:number)=>{
     if(!Number.isFinite(a))return
     const start=180,center=project(pivot),theta=start+a
     q.lines([off(center,-r*1.2,0),center,polar(center,theta,r*1.15)],.16,highlight)
     q.lines(times(28).map(i=>polar(center,start+a*i/27,r)),.2,highlight)
     const at=polar(center,start+a/2,r+(full?9:2.9))
     const w=text*4.5
     q.fill(at.x-w/2,at.y-.7*text,w,text*1.36,C.paper)
     q.text(at.x,at.y+text*.36,control(a)+'°',text,highlight,'mono','middle',w)
   }
   drawAngle(p.bb,m.seatAngle,full?70:9)
   const shift=full?112:Math.min(212,19/k)
   const center=polar(p.htBottom,-g.headAngle,shift)
   if(!bike)item(p.htBottom,center,.15,soft,[1.65,1])
   drawAngle(center,g.headAngle,full?48:6.4)
 }
 if(opt.markup){
   q.layer='MARKUPS'
   for(const mark of doc.drawing.marks){
    const {a,b,c,d,e,arc,length,measure,angleAt,r}=markData(ctx,mark)
    const A=project(a),B=project(b),tone=mark.color
    const msg=markLabel(mark,measure,{unit:'mm',digits:full?2:1})
    if(mark.kind==='line')item(a,b,.32,tone)
    else if(mark.kind==='note'){
      q.arrow(B,A,tone,.25,2.2)
      q.text(B.x,B.y-1.05,msg,text,tone,'bold','middle',Math.max(10,2*Math.min(B.x-box.x,box.x+box.w-B.x)))
    }else if(mark.kind==='angle'){
      strokes([a,b,c],.19,tone,[2,1])
      strokes(arc,.25,tone)
      const t=project(angleAt(.5,r+3/k))
      q.text(t.x,t.y+text*.34,msg,text,tone,'mono','middle',Math.max(10,2*Math.min(t.x-box.x,box.x+box.w-t.x)))
    }else if(mark.kind==='circle'){
       ring(a,length,.28,tone)
       q.arrow(A,B,tone,.19,1.9)
       q.text(B.x,B.y-1.6,msg,text,tone,'mono','middle',Math.max(10,2*Math.min(B.x-box.x,box.x+box.w-B.x)))
    }else dim(A,B,project(d),project(e),msg,tone)
   }
 }
}
export function plotFrame(q:Sheet,ctx:Scene,opt:FrameOptions,box:Box){
 const b=extent(ctx,opt)
 const pad=opt.dimensions?16:4,dy=opt.dimensions?16:6
 const k=Math.max(.0001,Math.min((box.w-2*pad-4)/b.width,(box.h-dy*2)/b.height))
 const x=box.x+box.w/2-(b.left+b.right)*k/2,y=box.y+box.h/2+(b.top+b.bottom)*k/2
 frameArt(q,ctx,opt,pt(x,y),k,box)
 return k
}
export function fullArt(ctx:Scene,opt:FrameOptions){
 const b=extent(ctx,opt)
 const pad=opt.dimensions?54:opt.markup&&ctx.doc.drawing.marks.length?26:10
 const w=b.width+2*pad,h=b.height+2*pad
 if(!Number.isFinite(w+h)||w<1||h<1||w>4800||h>4800)throw Error('Check the frame and markup extents before printing. Maximum uninterrupted span is 4.8 m.')
 const raw=new Sheet(w,h,frameNames[opt.view]),origin=pt(pad-b.left,pad+b.top)
 frameArt(raw,ctx,opt,origin,1,{x:0,y:0,w,h},true)
 raw.scaleLabel='1:1'
 return {raw,origin}
}
export function fullFrame(ctx:PrintCtx,opt:FrameOptions){
 const {raw}=fullArt(ctx,opt)
 const extra=opt.grid?'  /  100 mm grid':''
 return tile(raw,ctx,raw.name,`Drive side  /  +X forward  /  +Y up  /  ${ctx.doc.design.g.bbPresent?'BB origin':'Frame datum'}${extra}  /  Verify both axes and joint locations before use.`)
}
export function designReport(ctx:PrintCtx,opt:FrameOptions){
 const {s,doc}=ctx,{g}=doc.design,{p,m}=s
 const q=newSheet(ctx,'Frame dimensions',true),l=pageMargin(ctx),r=q.w-l,w=r-l
 const y=head(q,ctx,frameNames[opt.view],`Drive side   /   ${g.bbPresent?'Bottom bracket origin':'Frame datum'}   /   Dimensions in mm and degrees   /   Verify scale from the full-size sheets.`,'Design reference')
 const panel=w*.245,drawW=w-panel-6,start=r-panel
 const low=q.h-l-39,art={x:l,y,w:drawW,h:low-y-3}
 q.box(art.x,art.y,art.w,art.h,.2,C.soft)
 plotFrame(q,ctx,opt,art)
 const groups=[
  ['Frame',[
    ['Reach',m.reach],['Stack',m.stack],['Head tube',m.headLength],['Head angle',m.headAngle,'°'],['Seat tube C–T',m.seatCT],['Seat angle',m.seatAngle,'°'],['Effective top',m.topLength],['Standover',m.standover]
  ]],
  ['Axles & steering',[
    ['Wheelbase',m.wheelbase],['Front-center',m.frontCenter],['Chainstay',m.chainstay],[g.bbPresent?'BB drop':'Datum drop',m.drop],[g.bbPresent?'BB height':'Datum height',m.bbHeight],['Trail',m.trail],['Fork A–C',m.forkAC],['Fork offset',g.rake]
  ]]
 ] as const
 const step=art.h/18
 let y0=y
 for(const [title,list] of groups){
  q.fill(start,y0,panel,step-.25,C.dark);q.text(start+2,y0+step*.5+1,title,3.1,C.paper,'bold')
  y0+=step
  list.forEach(([label,value,unit],i)=>{
   if(i%2===0)q.fill(start,y0,panel,step,C.sheet)
   q.text(start+2,y0+step*.5+1,label,Math.min(3,step*.59),C.muted,'plain','start',panel*.59)
   q.num(r-2,y0+step*.5+1,fmt(value,unit?2:1)+(unit||''),Math.min(3.15,step*.59),C.ink,'end',panel*.36)
   y0+=step
  })
 }
 const cols=[
  ['Front tire',`${compact(g.frontTire)}–${compact(g.frontBsd)}`,`OD ${compact(g.frontDia)}`],
  ['Rear tire',`${compact(g.rearTire)}–${compact(g.rearBsd)}`,`OD ${compact(g.rearDia)}`],
  ['Hubs · F / R',`${compact(g.frontHub)} / ${compact(g.hubWidth)}`,`Axles ${compact(g.frontAxle)} / ${compact(g.rearAxle)}`],
  g.bbPresent?['BB shell',`${g.bbStandard} ${compact(g.bbWidth)}`,`OD ${compact(doc.design.tubes.bb.h)}`]:['Footrest',g.footrestWidth?`${compact(g.footrestWidth)} × ${compact(g.footrestLength)}`:'Off','Layout only'],
  [hasArch(g)?'Travel / sag · '+forkArchSide(g)+' arch':'Travel / sag',g.forkType==='suspension'?`${compact(g.travel)} / ${compact(g.sag)}`:'Rigid',`Stack ${compact(g.lowerStack)} + ${compact(g.upperStack)}`],
  g.bbPresent?['Chainline',fmt(g.chainLine),`Q ${compact(g.qFactor)}`]:['Saddle',fmt(s.p.saddle.y+m.bbHeight),'Above ground']
 ]
 cols.forEach(([title,value,desc],i)=>{
  const dx=w/cols.length,x=l+i*dx
  if(i)q.line(x,low+2,x,low+19,.2,C.soft)
  q.text(x+2,low+5,title,2.93,C.muted,'plain','start',dx-4)
  q.text(x+2,low+11.4,value,4.1,C.navy,'bold','start',dx-4)
  q.text(x+2,low+17,desc,2.85,C.muted,'plain','start',dx-4)
 })
 q.line(l,low+21,r,low+21,.18,C.line)
 const checks=s.issues.length+doc.sourceWarnings.length
 q.text(l,low+27,`${checks?checks+' checks to review in Velodraft':'Check dimensions and clearances on the build.'}`,3.02,checks?C.orange:C.muted,'plain','start',w*.52)
 q.text(r,low+27,`Est. frame ${fmt(m.bareFrameMass/1000,2)} kg  /  bike ${fmt(m.completeBikeMass/1000,2)} kg`,3.05,C.dark,'mono','end',w*.47)
 foot(q,ctx,ctx.s.motion?'Full extension   /   Symbolic suspension supports. Verify actual mounts and linkage separately.   /   Do not scale.':'Frame drawing   /   Axle-to-crown is unloaded. Other geometry uses design sag.   /   Do not scale from this sheet.')
 return q
}


type CardRow=[string,string,boolean?]
export function block(q:Sheet,box:Box,name:string,rows:CardRow[]){
 const {x,y,w,h}=box,gap=h/(rows.length+1)
 q.fill(x,y,w,gap-.2,C.dark)
 q.text(x+2.5,y+gap*.5+1,name,3.12,C.paper,'bold','start',w-4)
 rows.forEach(([label,val,warn],i)=>{
   const top=y+(i+1)*gap
   if(warn||i%2===0)q.fill(x,top,w,gap,warn?'#fff1df':C.sheet)
   const ty=top+gap*.5+1
   q.text(x+2.5,ty,label,Math.min(3.1,gap*.53),warn?C.orange:C.muted,'plain','start',w*.57)
   q.num(x+w-2.4,ty,val,Math.min(3.05,gap*.53),warn?C.orange:C.ink,'end',w*.37)
 })
}
export function cardRow(label:string,n:number,unit='',warn=false,places=1):CardRow{
 return [label,n===999?'—':fmt(n,places)+unit,warn]
}
export function riderReport(ctx:PrintCtx){
 const {doc,s}=ctx,{g}=doc.design,{m,p}=s
 const q=newSheet(ctx,'Rider position'),l=pageMargin(ctx),w=q.w-2*l
 const y=head(q,ctx,'Rider position',g.bbPresent?`Seated position   /   Saved crank angle ${fmt(g.crankAngle)}°   /   Joint angles are included angles.   /   mm unless noted`:'Seated with feet on level ground   /   Ankles directly below hips   /   mm unless noted','Fit reference')
 const h=q.h-l-35-y
 const box={x:l,y,w:w*.6,h:h*.55},rw=w-box.w-4
 q.box(l,y,box.w,box.h,.2,C.soft)
 plotFrame(q,ctx,{...frameDefault,view:'rider',dimensions:false,markup:false},box)
 block(q,{x:l+w-rw,y,w:rw,h:box.h},'Position & reach',[
  cardRow(g.bbPresent?'Knee now':'Knee angle',m.kneeAngle,'°',!m.fitLegs),
  g.bbPresent?['Knee range',`${fmt(m.minKnee)}–${fmt(m.maxKnee)}°`,!m.fitLegs]:cardRow('Saddle above ground',m.saddleAboveGround),
  cardRow('Hip angle',m.hipAngle,'°'),
  cardRow('Elbow angle',m.elbowAngle,'°',!m.fitArms),
  g.bbPresent?cardRow('Knee at 3 o’clock',m.kneeToAxle):cardRow('Inseam less saddle',g.inseam-m.saddleAboveGround,'',g.inseam<m.saddleAboveGround),cardRow('Leg reach left',m.legReserve,'',!m.fitLegs),
  cardRow('Arm reach left',m.armReserve,'',!m.fitArms),
  cardRow('Standover gap',m.standGap,'',m.standGap<0),g.bbPresent?cardRow('Static front load',m.frontLoad,'%'):cardRow('Standover height',m.standover),
  cardRow('Cockpit length',m.compartment),cardRow('Drop to hands',m.saddleY-m.gripY)
 ])
 const lower=y+box.h+4,bw=(w-7)/3,hh=h-box.h-4
 block(q,{x:l,y:lower,w:bw,h:hh},'Rider dimensions',[
  cardRow('Height',g.height),cardRow('Inseam',g.inseam),cardRow('Femur',g.femur),cardRow('Lower leg',g.tibia),
  cardRow('Torso',g.torso),cardRow('Torso angle',g.torsoAngle,'°'),cardRow('Arm',g.arm),cardRow('Forearm',g.forearm),
  cardRow('Shoulders',g.shoulders),g.bbPresent?cardRow('Foot angle',g.ankleAngle,'°'):cardRow('Ankle above ground',g.ankleAbove),g.bbPresent?cardRow('Toe to spindle',g.cleat):cardRow('Shoe length',g.shoeLength)
 ])
 block(q,{x:l+bw+3.5,y:lower,w:bw,h:hh},g.bbPresent?'Bike contacts from BB':'Contacts from datum',[
  cardRow('Saddle height',m.saddleHeight),cardRow('Saddle X',m.saddleX),cardRow('Saddle Y',m.saddleY),
  cardRow('Bar center X',m.barX),cardRow('Bar center Y',m.barY),cardRow('Grip X',m.gripX),cardRow('Grip Y',m.gripY),
  cardRow('Grip span',m.gripSpan),g.bbPresent?cardRow('Crank',g.crank):cardRow('Datum height',m.bbHeight),g.bbPresent?cardRow('Pedal stack',g.pedalStack):cardRow('Hand reach',m.gripX-m.saddleX),cardRow('Stem',g.stem)
 ])
 block(q,{x:l+2*bw+7,y:lower,w:bw,h:hh},'Seatpost limits',[
   cardRow('Post OD',g.postDia),cardRow('Clamp to rails',m.rideRailHeight),
   cardRow('Clamp to stop',m.clampClearance),cardRow('Below clamp',m.postBelowClamp),cardRow('Inside tube',m.postInsertion),
   cardRow('Min. inside',Math.max(g.frameMinimum,g.postMinimum)),cardRow('Routing',g.postAllowance),
   cardRow('Depth left',m.postMargin,'',m.postMargin<0),cardRow('Past minimum',m.postMinimumMargin,'',m.postMinimumMargin<0),
   ['Drop',g.postType==='dropper'?fmt(g.postTravel-g.postShim):'Fixed'],
   ['Collar room',g.postType==='dropper'?fmt(m.dropperExtension):'—',g.postType==='dropper'&&m.dropperExtension<0]
 ])
 const problems=checks(ctx)
 note(q,{x:l,y:q.h-l-31.6,w,h:20.1},problems.length?'Review rider measurements':'Fit assumptions',[
  problems[0]||(!g.bbPresent?'Flat soles below the hips. Compare the saddle reference height to the measured inseam.':`Fixed hip and foot pitch. ${g.fitWidth?'Arm reach includes half the grip and shoulder span difference.':'Planar arm reach ignores hand spacing.'}`),
  g.bbPresent?'Positive knee at 3 o’clock means forward of the spindle. Check the actual post, collar, actuator and joint positions.':'Check actual ground contact with the rider, saddle width and shoes. Confirm post insertion and limits.'
 ],problems.length>0)
 foot(q,ctx,g.bbPresent?'Fit model   /   Verify rider coordinates and range of motion in person. Static load is an estimate.':'Ground reach   /   Check the rider in person. Side view does not account for saddle width or lateral foot spacing.')
 return q
}
