// Orthographic surfaces and solids share the same local part frame. Slots,
// arches and inserts below are for display only. The solver owns the axle,
// landing points and measured hood surfaces.
import earcut,{deviation} from 'earcut'
import type {Scene,V,Hood} from '../types'
import {add,sub,mul,unit,pt,mid,vec,perp,xy,off,dist,shade,cos,sin} from '../math'
import {findPair,installedPart,type RearPart} from '../rearPartsData'
import {rim} from '../linkage/shapes'
import {Shell,color} from './model'
import {flangeMesh} from './flange'
import {atJoint,coupling,hardwareAnchor,hoodOutline,hoodEdge,locateHood,tubeTone,type LocatedPad} from './stayHardware'

type Surface='body'|'rib'|'flange'|'insert'|'steel'|'bolt'|'shadow'|'brass'
export type Face={outer:V[],holes:V[][],from:number,to:number,material:Surface}
const circle=(p:V,r:number,n=48)=>Array.from({length:n},(_,i)=>add(p,vec(360*i/n,r)))
function arc(p:V,r:number,from:number,to:number){
 const n=Math.ceil(Math.abs(to-from)/5)
 return Array.from({length:n+1},(_,i)=>add(p,vec(from+(to-from)*i/n,r)))
}
function curve(a:V,b:V,c:V,d:V){
 return Array.from({length:17},(_,i)=>{
   const t=i/16
   return mid(mid(mid(a,b,t),mid(b,c,t),t),mid(mid(b,c,t),mid(c,d,t),t),t)
 })
}
const ccw=(loop:V[])=>{
 const p=loop.filter((a,i)=>dist(a,loop[(i+1)%loop.length])>1e-6)
 return p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.y-a.y*b.x},0)<0?p.reverse():p
}
const hull=(points:V[])=>{
 const unique=points.slice().sort((a,b)=>a.x-b.x||a.y-b.y)
 function chain(q:V[]){
   const c:V[]=[]
   for(const p of q){
     while(c.length>=2){
       const b=c[c.length-1],a=c[c.length-2]
       if((b.x-a.x)*(p.y-a.y)>(b.y-a.y)*(p.x-a.x))break
       c.pop()
     }
     c.push(p)
   }
   return c.slice(0,-1)
 }
 return chain(unique).concat(chain(unique.reverse()))
}

export function finish(scene:Scene,isolated=false){
 const paint=isolated?'#acbac9':scene.doc.style.frame
 return {body:paint,rib:shade(paint,.18),flange:shade(paint,-.08),insert:'#414f61',steel:'#9faec1',bolt:'#253044',shadow:'#101c2c',brass:'#c89945'}
}
function addFace(faces:Face[],outer:V[],holes:V[][],from:number,to:number,material:Surface){
 faces.push({outer:ccw(outer),holes:holes.map(ccw),from,to,material})
}
// Hollow plates keep the slot, lightening windows and axle open on both
// faces. Reverse the bore walls, not the whole brake-side part.
export function faceMesh(shell:Shell,f:Face,sense:number,base:number,tone:string){
 const points=f.outer.slice(),indices:number[]=[]
 for(const hole of f.holes){indices.push(points.length);points.push(...hole)}
 const data=points.flatMap(p=>[p.x,p.y]),t=earcut(data,indices,2)
 if(!t.length||!(deviation(data,indices,2,t)<1e-6))return false
 const low=sense*(base+(sense>0?f.from:f.to)),high=sense*(base+(sense>0?f.to:f.from))
 const loop=(ps:V[],z:number)=>ps.map(a=>pt(a.x,a.y,z))
 const a=loop(points,low),b=loop(points,high)
 for(let i=0;i<t.length;i+=3){
   shell.tri(tone,a[t[i]],a[t[i+2]],a[t[i+1]])
   shell.tri(tone,b[t[i]],b[t[i+1]],b[t[i+2]])
 }
 shell.join(loop(f.outer,low),loop(f.outer,high),tone)
 for(const hole of f.holes)shell.join(loop(hole,high),loop(hole,low),shade(tone,-.37))
 return true
}
const slot=(x:number,end:number,r:number)=>rim([pt(x,0),pt(end,0)],r,6)
type Plate=(outer:V[],holes:V[][],from:number,to:number,material:Surface)=>void

// DSO has a solid, scalloped web and two short curved flanges. Paragon
// and VGS have pierced webs. Flat plates omit the rolled edges.
function slidingBody(push:Plate,body:RearPart,travel:number){
 const strato=body.id==='dso22',flat=body.kind==='plate',vgs=body.id.startsWith('vgs')
 const back=21-travel,front=43,r=9.5
 const opening=slot(back,front,4.5),cap=arc(pt(back,0),r,90,270)
 const wing=(side:number)=>{
    const low=side<0,h=strato?21.71:vgs?27:flat?22:low?27.8:21.6
    const k=strato?36.54:flat?42:low?35:38
    const outer=curve(pt(back,side*r),pt(12,side*11.3),pt(k-7,side*(h-7)),pt(k,side*h))
    if(flat)return [...outer,pt(52,side*(h+4)),pt(62,side*(h+4)),pt(62,side*17),
       ...arc(pt(68,0),16.5,side*111,side*180)]
    // Keep the plate inside the rolled edge to avoid two faces on top of one another.
    const radius=strato?16.2625:Math.min(h-1,low?20:16)
    return [...outer,...arc(pt(k,side*(h-radius)),radius,side*90,0)]
 }
 const windows:V[][]=[]
 if(!strato&&!flat){
   for(const side of [1,-1]){
     const extra=side<0||vgs?3.1:0
     windows.push(rim([pt(23,side*11.8),pt(39,side*11.8),pt(37,side*(15.6+extra))],1.45,6))
   }
 }
 const skin=flat?7.3+(body.width||5):12.8
 push([...cap,...wing(-1),...wing(1).reverse()], [opening,...windows],7.3,skin,'body')
 push(slot(back,front,8.45),[opening],skin,skin+2.1,'rib')
 // The dark recess and narrow bevel are visible through the washer gap.
 push(slot(back,front,5.15),[opening],skin+2.1,skin+2.45,'steel')
 return skin+2.45
}

function hanger(push:Plate,q:V,dh:V,outer:number,inner:number,depth:number,udh:boolean){
 const r=udh?8.2:7.3,at=mid(q,dh,.62)
 const side=unit(perp(sub(dh,q))),edge=(v:V,n:number)=>add(v,mul(side,n))
 const body=hull([...circle(q,outer),...circle(dh,r),edge(at,r*.81),edge(at,-r*.81)])
 push(body,[circle(q,inner),circle(dh,4.8)],depth,depth+4.8,'insert')
 push(circle(dh,r-1),[circle(dh,4.8)],depth+4.8,depth+5.4,'steel')
}
// Traverse the open dropout slot as part of the outside contour. A disk
// with a center hole would show a closed thru-axle in the QR versions.
function quickRelease(push:Plate,axle:V,screws:V[],bore:number,geared:boolean,direct:boolean,rohloff:boolean){
 const [a,b]=screws,at=(x:number,y:number)=>off(axle,x,y)
 const reach=rohloff?27:13,eye=direct?at(-31,-30):at(-12,-27)
 const slot=[at(bore,-reach),...arc(axle,bore,0,180),at(-bore,-reach)]
 const tail=geared?[
   ...curve(at(-bore,-reach),at(-5,-21),off(eye,8,5),off(eye,7.25,0)),
   ...arc(eye,7.25,0,-215),...curve(add(eye,vec(-215,7.25)),at(-13,-16),at(-12,-10),at(-13.6,0))
 ]:[at(-bore-2,-reach),...curve(at(-bore-2,-reach),at(-12,-reach+3),at(-14,-6),at(-13.6,0))]
 const edge=[...arc(b,7.9,90,-90),...curve(off(b,0,-7.9),off(b,-13,-2),at(15,2-reach/2),at(bore+2,-reach)),
    ...slot,...tail,...curve(at(-13.6,0),at(-14,15),off(a,-23,7.9),off(a,-13,7.9))]
 const holes=screws.map(p=>circle(p,3.7))
 if(geared)holes.push(circle(eye,4.8))
 push(edge,holes,0,7.3,'insert')
 const route=(r:number,y:number)=>[at(r,y),...arc(axle,r,0,180),at(-r,y)]
 push([...route(bore+3.1,2-reach),...route(bore,2-reach).reverse()],[],7.31,8.3,'steel')
 if(geared)push(circle(eye,6.2),[circle(eye,4.8)],7.3,8.1,'steel')
}

function insert(push:Plate,scene:Scene,left:boolean,axle:V,screws:V[],lip:number){
 const {doc}=scene,g=doc.design.g,pair=findPair(doc.hardware.choices?.insert)
 const qr=(pair?.axle||g.rearAxle)===10,udh=pair?pair.hanger==='udh':['udh','full'].includes(g.hanger)
 const direct=pair?.drive==='Shimano Direct Mount'
 const r=Math.max(udh?17:13.25,g.rearAxle/2+3),bore=g.rearAxle/2
 const geared=!left&&g.hanger!=='full'&&(pair?pair.hanger!=='fixed':g.hanger!=='fixed')
 const mount=pair?pair.mount:g.brakes==='disc'?g.rearBrakeMount:undefined
 const at=(x:number,y:number)=>off(axle,x,y)
 const [a,b]=screws
 const tip=off(b,0,-7.9),outer=off(b,0,7.9)
 const side=[...arc(b,7.9,90,-90),...curve(tip,off(tip,-13,-2),at(r+6,-3),add(axle,vec(-49,r))),
   ...arc(axle,r,-49,-200),...curve(add(axle,vec(-200,r)),at(-10,19),off(a,-22,7.9),off(a,-13,7.9)),outer]
 const holes=[circle(axle,bore),...screws.map(p=>circle(p,3.7))]
 const conventional=Math.abs(axle.y+22.28)<3&&bore<9
 if(qr&&conventional)quickRelease(push,axle,screws,bore,geared,direct,pair?.left==='DR4010')
 else{
    const plate=conventional?side:hull([...circle(axle,r),...screws.flatMap(p=>circle(p,7.9))])
    push(plate,holes,0,7.3,'insert')
    if(geared){
       const dh=direct?at(-32,-31):udh?at(-9,-25):at(-11,-27.8)
       hanger(push,axle,dh,r,bore,udh?7.35:1,udh)
    }
    const boss=Math.max(bore+2.4,udh?14:10),outer=udh&&!left?13:9.4
    push(circle(axle,boss),[circle(axle,bore)],7.31,outer,'bolt')
    push(circle(axle,bore+.9),[circle(axle,bore)],outer,outer+.55,'steel')
 }
 if(left&&mount){
   const rise=pair?.rotor===180?10:pair?.rotor===140?-10:0
   if(mount==='IS'){
     const x=at(-9,39),y=at(29.5,72.4)
     const bridge=hull([...circle(x,5.4),...circle(y,5.4),...circle(at(32,23),6),...circle(at(0,23),5.5)])
     push(bridge,[circle(x,3.1),circle(y,3.1),rim([at(10,40),at(26,40),at(25,53)],2,7)],.4,7.1,'insert')
   }else if(mount==='Flat mount'){
     const base=at(-5,34)
     push(rim([base,at(37,34),at(12,21)],6,6),[],.6,6.95,'insert')
     push(rim([off(base,-3,6),off(base,39,6)],2.6,6),[],0,10,'bolt')
   }else{
     // Raised post-mount bridge. A separate insert moves with the axle.
     const a=at(-7,55+rise),b=at(67,37+rise)
     const arcTop=curve(a,off(a,16,-22),off(b,-25,-5),b)
     const foot=at(43,18+rise*.25)
     push([...arcTop,off(b,1,-8),...curve(off(b,1,-8),off(b,-10,-11),at(55,18+rise*.5),foot),
        at(5,17),at(-6,19),...curve(at(-6,19),at(6,32),off(a,-1,-18),off(a,-5,-8))],[],.45,6.9,'insert')
     for(const p of [a,b])push([off(p,-5,-8),off(p,5,-9),off(p,5,0),off(p,-5,1)],[], -1.4,9.4,'insert')
   }
 }
 // Conventional hardware uses a common two-bolt washer.
 if(!udh)push(rim(screws,6.8,5),screws.map(c=>circle(c,3.95)),lip,lip+1,'steel')
 if(udh)push(rim(screws,7.1,5),screws.map(c=>circle(c,4.05)),lip,lip+2,'steel')
 const z=lip+(udh?2:1)
 for(const c of screws){
   push(circle(c,3.6),[],1,z+.15,'steel')
   push(circle(c,6.5),[],z+.15,z+1.15,'steel')
   push(circle(c,5.7),[circle(c,2.8,6)],z+1.15,z+5.6,'bolt')
   push(circle(c,2.84,6),[],z+1.15,z+4.1,'shadow')
 }
}

function trackBody(push:Plate,part:RearPart,left:boolean,r:number){
 const axle=pt(0,0),back=-(part.slot||38)+r
 const mouth=[pt(back,-r),...arc(axle,r,-90,90),pt(back,r)]
 const fish=part.id.startsWith('fish')
 if(!fish){
   const outer=[...mouth,pt(back,10),pt(13,36),...arc(pt(16,32),5,115,22),pt(34,-11),pt(back+3,-11),pt(back,-9)]
   const window=rim([pt(-10,13),pt(14,13),pt(11,24)],1.8,6)
   push(outer,part.id==='bkc1'?[window]:[],0,5.5,'body')
   return
 }
 const outline=[...mouth,pt(back,10),pt(-4,23),pt(9,33),pt(17,23),pt(29,28),
    pt(27,21),pt(32,16),pt(15,16),pt(15,-5),pt(11,-11),pt(back,-11)]
 const window=rim([pt(-4,14),pt(10,14),pt(6,21)],1.6,6)
 push(outline,[window],0,6,'body')
 if(part.id==='fish16'&&left){
    const a=pt(-5,43),b=pt(34,76),c=pt(21,22)
    push(hull([a,b,off(a,7,0),off(b,-6,-5),c,pt(2,22)].flatMap(p=>circle(p,5.5))),[rim([a,off(a,7,0)],2.8,6),rim([b,off(b,-6,-5)],2.7,6)],0,5.5,'body')
 }
}

function fixedBody(push:Plate,scene:Scene,left:boolean,part:RearPart,contacts:V[],pads:LocatedPad[]){
 const g=scene.doc.design.g,axle=pt(0,0),r=g.rearAxle/2
 if(part.kind==='track')return trackBody(push,part,left,r)
 const udh=part.hanger==='udh'||g.hanger==='full'
 const seat=Math.max(r+5.5,udh?16.8:12.8)
 const modular=part.id==='c4043'
 const shape=contacts.flatMap(q=>circle(q,4.8,24))
 for(const pad of pads){
   const path=hoodEdge(pad,true).map(a=>xy(sub(a,scene.s.p.rear)))
   shape.push(...path)
 }
 const outer=hull([...circle(axle,seat),...shape])
 const holes=[circle(axle,r)]
 const depth=part.kind==='plate'&&part.width?part.width:7.5
 push(outer,holes,0,depth,modular?'insert':'body')
 push(circle(axle,seat-1.4),holes,depth,depth+2.5,modular?'bolt':'rib')
 push(circle(axle,r+2.4),holes,depth+2.5,depth+3.5,'steel')
 if(!left&&!['full','fixed'].includes(g.hanger)){
    const dh=udh?pt(-21,-14):part.id==='x12'?pt(-8,-26):pt(-12,-23)
    hanger(push,axle,dh,seat-1,r,depth+3.5,udh)
 }
 if(modular)for(const p of [vec(76,13.4),vec(-28,13.4)]){
    const reach=Math.max(13,...pads.map(h=>h.to-g.hubWidth/2))
    push(circle(p,5.2),[circle(p,3.45)],6.5,reach,'rib')
    push(circle(p,3.4),[circle(p,1.75,6)],reach-2,reach+.35,'bolt')
    push(circle(p,1.75,6),[],reach-2.4,reach-1.1,'shadow')
 }
 if(part.id==='lr29a2'){
   for(const p of [pt(-17,16),pt(-15,30)]){
      push(rim([p,off(p,10,0)],4.1,6),[circle(p,2.4)],3,8,'body')
   }
 }
 if(left&&part.brake==='Flat mount'){
    const a=pt(-3,17),b=pt(57,9)
    const centers=[pt(12,15),pt(46,10.5)]
    push(rim([a,b,pt(10,6)],6.4,6),[],0,12,'body')
    push(rim([a,b],3,6),[],12,13,'rib')
    for(const p of centers)push(rim([p,off(p,1,7)],4.1,5),[],0,11,'body')
 }
 if(left&&part.brake==='IS'){
    for(const q of [pt(-9,39),pt(29.5,72.4)])push(rim([q,contacts[1]],5.8,6),[circle(q,3.1)],1.5,6.8,'body')
 }
}

// An imported frame can identify a slider without any measured hood
// records. Give the preview a flange without creating a cut surface.
export function displayPad(part:RearPart,id:string):Hood|undefined{
 if(part.kind!=='hood'||!part.travel)return
 // Use the same provisional dimensions as a new selection in rear_parts.rs.
 // This also keeps an older slider's drawing and its preview on one cylinder.
 const cs=id.startsWith('cs'),strato=part.id==='dso22'
 const [x,y,z]=(cs?part.cs:part.ss)||(cs?[44,-13,19]:[45,17,18])
 const width=part.width||22,od=(cs?part.csOD:part.ssOD)||34.925
 return {id,od,width,thickness:2,inner:z-width/2,draft:true,
   arc:strato?90:cs?105:110,clock:strato?(cs?-45:45):cs?0:50,
   x:strato?36.54:x-od*(cs?.25:.15),y:strato?(cs?-5.45:5.45):cs?y:y-od*.18}
}
export function dropoutBody(scene:Scene,left=false){
 const {doc,s}=scene,g=doc.design.g,part=installedPart(doc,'dropout')
 if(s.motion||!part||!part.kind||['reference','socket','plug'].includes(part.kind))return
 const slide=g.sliderModel!=='fixed'
 if(slide!==!!part.travel)return
 const sign=left?-1:1,base=g.hubWidth/2,faces:Face[]=[]
 const axis=vec(slide?g.sliderAxis:0),normal=perp(axis)
 const stop=slide?g.sliderPosition+(g.sliderOffset||0):0,lift=slide?g.sliderLift:0
 const origin=add(s.p.rear,add(mul(axis,stop),mul(normal,lift)))
 const at=(q:V)=>add(origin,add(mul(axis,q.x),mul(normal,q.y)))
 const ids=['cs','ss'].map(k=>k+(left?'L':''))
 const pads=ids.flatMap(id=>{
    const h=doc.design.hoods?.find(m=>m.id===id)||displayPad(part,id)
    return h?[locateHood(scene,h)]:[]
 })
 const push:Plate=(path,holes,from,to,mat)=>addFace(faces,path.map(at),holes.map(loop=>loop.map(at)),from,to,mat)
 const accessories=new Set<Face>()
 const axle=pt(-stop,-lift)
 let adjust:V[]=[]
 if(slide){
    const screws=[pt(22-stop,0),pt(38-stop,0)]
    const lip=slidingBody(push,part,part.travel!)
    const start=faces.length
    insert(push,scene,left,axle,screws,lip)
    faces.slice(start).forEach(f=>accessories.add(f))
    if(part.kind==='hood'){
       // Threaded adjuster at the leading end of the slot.
       const end=54+(part.id.startsWith('vgs')?2:0)
       adjust=[pt(40-stop,0),pt(end,0),pt(end+4,0),pt(end+10,0),pt(end+19-stop*.35,0)].map(at)
    }
 }else{
   const contacts=ids.map(id=>xy(sub(hardwareAnchor(scene,id,'A'),origin)))
   fixedBody(push,scene,left,part,contacts,pads)
 }
 return {part,left,sign,base,origin,axis,normal,accessories,faces:faces.sort((a,b)=>a.to-b.to),pads,adjust,ids,
         pair:slide?findPair(doc.hardware.choices?.insert):undefined,slide}
}
export type Body=NonNullable<ReturnType<typeof dropoutBody>>

export function lipBridge(form:Body){
 if(form.part.id!=='dso22'||form.pads.length!==2)return
 const [low,high]=form.pads.map(p=>hoodOutline(p))
 const a=low[low.length/2-1],b=high[0]
 const ai=low[low.length/2],bi=high.at(-1)!
 if(dist(a,b)>20||dist(a,b)<.01)return
 return [a,b,bi,ai]
}

function barrel(shell:Shell,form:Body,tones:ReturnType<typeof finish>){
 const {adjust,base,sign,axis,normal}=form
 const z=sign*(base+10),pos=(q:V,d=0)=>add(off(q,0,0,z),mul(axis,d))
 const end=pos(adjust[4])
 shell.cylinder(pos(adjust[0]),end,2.1,tones.steel,24)
 // Small ridges reveal the adjuster through the open part of the slot.
 const stop=dist(adjust[0],adjust[1])-2
 for(let t=4;t<stop;t+=1.25)shell.cylinder(pos(adjust[0],t),pos(adjust[0],t+.44),2.34,tones.insert,16)
 shell.cylinder(pos(adjust[1]),pos(adjust[2]),4.5,tones.bolt,6)
 const ring=(d:number,r:number,flute=0)=>Array.from({length:60},(_,i)=>{
    const radius=r+(i%2)*flute
    return add(pos(adjust[2],d),add(mul(normal,radius*cos(6*i)),pt(0,0,radius*sin(6*i))))
 })
 const a=ring(.4,3.95,.25),b=ring(5.6,3.95,.25)
 shell.join(ring(0,3.58),a,shade(tones.brass,.18))
 shell.join(a,b,tones.brass)
 shell.join(b,ring(6,3.58),shade(tones.brass,.18))
 shell.join(ring(6,3.58),ring(6,2.04),tones.brass)
 shell.cylinder(end,pos(adjust[4],2.7),3.5,tones.bolt,12)
 shell.cylinder(pos(adjust[4],2.7),pos(adjust[4],2.77),1.8,tones.shadow,6)
}

export function dropoutMesh(shell:Shell,scene:Scene,form:Body,isolated=false,bare=false){
 const {base,sign,faces,pads,ids,adjust}=form
 const tones=finish(scene,isolated)
 for(const face of faces)if(!bare||!form.accessories.has(face))faceMesh(shell,face,sign,base,tones[face.material])
 for(const f of pads)flangeMesh(shell,f,tones.flange)
 for(const id of ids){
   const fit=atJoint(scene.s,id,'A')
   if(fit)coupling(shell,fit,tubeTone(fit,color.steel))
 }
 if(adjust.length&&!bare)barrel(shell,form,tones)
 // Each flange has its own measured offset. The bridge meets both edges
 // across their full widths, even with staggered landing points.
 const bridge=lipBridge(form)
 if(bridge){
    const row=([a,b]:V[],i:number)=>{
       const p=pads[i],from=sign>0?p.from:-p.to,to=sign>0?p.to:-p.from
       return [off(a,0,0,from),off(a,0,0,to),off(b,0,0,to),off(b,0,0,from)]
    }
    shell.join(row([bridge[1],bridge[2]],1),row([bridge[0],bridge[3]],0),tones.flange)
 }
}
