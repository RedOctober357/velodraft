// Orthographic surfaces and solids share the same local part frame. Slots,
// arches and inserts below are for display only. The solver owns the axle,
// landing points and measured hood surfaces.
import earcut,{deviation} from 'earcut'
import type {Scene,V,Hood} from '../types'
import {add,sub,mul,unit,pt,mid,vec,perp,xy,off,dist,shade,cos,sin} from '../math'
import {findPair,installedPart,fittingOf,type RearPart} from '../rearPartsData'
import {rim} from '../linkage/shapes'
import {shopView,filledRegions} from './shopViews'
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
 // Use the inside of each roll as the web boundary. The short vertical
 // section at the adjuster belongs to the rolled lip, not to either cut.
 const wing=(sign:number)=>{
   if(body.id==='adg400'){
      const end=pt(47,sign*(sign>0?44:39))
      return [...curve(pt(back,sign*r),pt(15,sign*11),pt(28,sign*28),end),pt(65,sign*35),
        ...curve(pt(66,sign*34),pt(62,sign*23),pt(51,sign*17),pt(51,0))]
   }
   const lower=sign<0,start=pt(back,sign*r)
   if(flat){
     const p=lower?pt(46,-28.8):pt(56.5,34.2)
     const web=curve(start,pt(16,sign*11),pt(29,sign*18),p)
     return lower?[...web,pt(65,-29),pt(67,-14),...curve(pt(67,-14),pt(57,-13.4),pt(54,-10),pt(54,0))]
       :[...web,...curve(p,pt(63,34),pt(66,29),pt(67,26)),...curve(pt(67,26),pt(58,16),pt(54,12),pt(54,0))]
   }
   const pad=displayPad(body,lower?'cs':'ss')!
   const roll=arc(pt(pad.x,pad.y),pad.od/2-pad.thickness+.12,pad.clock+sign*pad.arc/2,0)
   const tip=roll[0]
   const web=curve(start,pt(13,sign*10.7),pt(tip.x-9,tip.y*.68),tip)
   return [...web,...roll.slice(1)]
 }
 const windows:V[][]=[]
 if(!strato&&!flat){
    // The larger lower pocket follows the chainstay flange.
    const pocket=(sign:number,x:number,h:number,w:number)=>{
       const c=pt(x,sign*13),u=pt(w,sign*13),v=pt(w-3,sign*h)
       windows.push(rim([c,u,v],2.4,6))
    }
    pocket(-1,vgs?35:27,21,vgs?50:47)
    pocket(1,vgs?35:33,vgs?21:14.4,vgs?50:43)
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

// A non-drive insert is a single plate from the axle to the brake
// seats. Build one pierced perimeter, including its two fixing holes.
// A bridge drawn on top of a drive blank hides half of each thread.
function brakePlate(push:Plate,axle:V,screws:V[],bore:number,r:number,mount:string,qr:boolean,vgs:boolean,udh:boolean,rise:number){
 const at=(x:number,y:number)=>off(axle,x,y),b=screws[1],nose=off(b,7.9,0),tip=off(b,0,-7.9)
 const inner=qr?at(-13.6,0):add(axle,vec(-200,r))
 const bottom=[...arc(b,7.9,0,-90),...(qr?[
    ...curve(tip,off(tip,-13,-2),at(15,-5),at(bore+2,-13)),at(bore,-13),...arc(axle,bore,0,180),
    at(-bore,-13),at(-bore-2,-13),...curve(at(-bore-2,-13),at(-12,-10),at(-14,-6),inner)
 ]:[...curve(tip,off(tip,-13,-2),at(r+6,-3),add(axle,vec(-49,r))),...arc(axle,r,-49,-200)])]
 const holes=screws.map(p=>circle(p,3.7))
 if(!qr)holes.push(circle(axle,bore))
 if(mount==='Post mount'){
   const x=vgs?at(-22.5,51.72):at(udh?-19.3:-19.08,(udh?52.85:52.98)+rise)
   const y=vgs?at(41.57,89.2):at(udh?46.76:47.11,(udh?86.54:86.42)+rise)
   const n=unit(perp(sub(y,x))),u=unit(sub(y,x))
   const seat=(p:V,along:number,out:number)=>add(p,add(mul(u,along),mul(n,out)))
   const a=seat(x,-4.8,-7),l=seat(x,4.8,-7),h=seat(y,-4.8,-7),c=seat(y,4.8,-7)
   const edge=[...bottom,...curve(inner,off(inner,-1,14),seat(x,-5,-20),a),
     ...curve(l,seat(x,20,-25),seat(y,-26,-29),h),...curve(c,seat(y,8,-26),off(nose,0,25),nose)]
   push(edge,holes,0,7.3,'insert')
   for(const p of [x,y])push([seat(p,-5,-7),seat(p,5,-7),seat(p,5,0),seat(p,-5,0)],[],-1,8.25,'insert')
 }else if(mount==='IS'){
   const x=vgs?at(-5.26,39.55):at(-9,39),y=vgs?at(36.26,69.17):at(29.5,72.4)
   const a=add(x,vec(177,6)),c=add(y,vec(5,6))
   push([...bottom,...curve(inner,off(inner,-1,11),off(a,0,-10),a),...arc(x,6,177,121),...arc(y,6,121,5),...curve(c,off(c,3,-21),off(nose,0,13),nose)],
     [...holes,circle(x,3.1),circle(y,3.1),rim([at(10,40),at(26,40),at(25,53)],2,7)],0,7.3,'insert')
 }else{
   const x=at(15.69,47.76),y=at(37.52,73.51)
   const a=add(x,vec(145,6.4)),c=add(y,vec(0,6.4))
   push([...bottom,...curve(inner,off(inner,1,18),off(a,-6,-8),a),...arc(x,6.4,145,139),...arc(y,6.4,139,0),...curve(c,off(c,0,-21),off(nose,0,13),nose)],holes,0,7.3,'insert')
   push(rim([x,y],3.8,6),[],7.3,10,'steel')
 }
}
function insert(put:Plate,scene:Scene,left:boolean,axle:V,screws:V[],lip:number,vgs:boolean,stopPlate:()=>void){
 const {doc}=scene,g=doc.design.g,pair=findPair(doc.hardware.choices?.insert)
 const qr=(pair?.axle||g.rearAxle)===10,udh=pair?pair.hanger==='udh':['udh','full'].includes(g.hanger)
 // Slider plates sit against the hub side of the welded web. The datum
 // shift on a restricted slot is longitudinal, never a change of side.
 const push=put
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
 if(conventional&&left&&mount)brakePlate(push,axle,screws,bore,r,mount,qr,vgs,udh,pair?.rotor===180?10:pair?.rotor===140?-10:0)
 else if(qr&&conventional)quickRelease(push,axle,screws,bore,geared,direct,pair?.left==='DR4010')
 else{
    const plate=conventional?side:hull([...circle(axle,r),...screws.flatMap(p=>circle(p,7.9))])
    push(plate,holes,0,7.3,'insert')
    if(geared){
       const dh=direct?at(-32,-31):udh?at(-9,-25):vgs?at(-10,-28.285):at(-11,-27.8)
       hanger(push,axle,dh,r,bore,udh?7.35:1,udh)
    }
 }
 if(!qr||!conventional){
    const boss=Math.max(bore+2.4,udh?14:10),outer=udh&&!left?13:9.4
    push(circle(axle,boss),[circle(axle,bore)],7.31,outer,'bolt')
    push(circle(axle,bore+.9),[circle(axle,bore)],outer,outer+.55,'steel')
 }
 stopPlate()
 // Keep the two sockets on the accessible face of the slot. Treat the
 // hardware as an illustration, not a specification of nut thickness.
 const z=lip+1.3
 for(const c of screws){
   put(circle(c,3.6),[],1,z+.15,'steel')
   put(circle(c,7.25),[circle(c,3.78)],lip,z,'steel')
   put(circle(c,6.5),[],z,z+1.15,'steel')
   put(circle(c,5.7),[circle(c,2.8,6)],z+1.15,z+5.6,'steel')
   put(circle(c,2.84,6),[],z+1.15,z+4.1,'shadow')
 }
}

// A rocker pivots above the axle. Its curved second slot follows that
// pivot. Keep the carrier stationary and draw only the chosen position.
function rockerBody(push:Plate,scene:Scene,part:RearPart,left:boolean,axle:V,r:number){
 const f=fittingOf(scene.doc,part),hole=pt(1,25),center=pt(46,0)
 const eyes=part.id==='ds0035'||part.id==='ds0091',deep=part.id==='ds0090'||part.id==='ds0091'
 const start=7,stop=deep?16:13
 const stay=[pt(-8,64),pt(8,77),pt(20,68)]
 const rise=curve(stay[2],pt(5,50),pt(11,33),pt(34,30))
 const body=[...stay,...rise,pt(63,7),pt(91,-3),pt(90,-18),pt(43,-17),pt(22,-9),pt(20,4),
    ...curve(pt(20,4),pt(10,13),pt(-10,8),pt(-14,20)),pt(-12,49)]
 const slotRadius=dist(center,hole),a0=Math.atan2(center.y-hole.y,center.x-hole.x)*180/Math.PI
 const path=[...arc(hole,slotRadius+4.5,a0-11,a0+11),...arc(hole,slotRadius-4.5,a0+11,a0-11)]
 const cuts=[circle(hole,4.1),path,rim([pt(-6,36),pt(4,36),pt(-2,48)],2.2,8)]
 push(body,cuts,start,stop,'body')
 if(eyes)for(const p of [pt(-18,31),pt(-15,48)])push(rim([p,off(p,10,0)],5,6),[circle(p,2.45)],start,stop,'body')
 if(!f)return
 const u=f.hanger==='udh',z=u?stop:0,bore=scene.doc.design.g.rearAxle/2
 const anchors=[hole,center],ends=[circle(axle,u?17:13),...anchors.map(v=>circle(v,8))]
 const top=left?(f.brake==='IS'?[pt(-8,40),pt(30,74)]:f.brake==='Flat mount'?[pt(45,30),pt(79,26)]:[pt(26,56),pt(98,22)]):[]
 const outline=hull([...ends.flat(),...top.flatMap(v=>circle(v,6))])
 const bores=anchors.map(p=>circle(p,3.75))
 if(f.brake==='IS')for(const p of top)bores.push(circle(p,3))
 if(f.axle===10){
   // Open QR mouth. Walk the lower edge instead of closing it with a bore.
   const cut=outline.findIndex(p=>p.x>0&&p.y<0)
   const path=outline.slice(cut).concat(outline.slice(0,cut)).filter(p=>p.y>=0||Math.abs(p.x)>bore+1)
   push([...path,pt(-bore,-12),...arc(axle,bore,180,0),pt(bore,-12)],bores,z,z+7,'insert')
 }else push(outline,[circle(axle,bore),...bores],z,z+7,'insert')
 for(const p of top)if(f.brake!=='IS')push(rim([p,off(p,-3,-6)],4.2,6),[],z,z+9,'rib')
 if(!left&&f.hanger!=='fixed'&&scene.doc.design.g.hanger!=='full'){
    const q=f.title.includes('Direct')?pt(-32,-31):pt(-12,-27)
    if(f.axle===10)push(rim([q,pt(-10,2)],6,6),[circle(q,4.6)],z,z+6,'insert')
    else hanger(push,axle,q,u?16:12,r,z+7,u)
 }
 for(const p of anchors)push(circle(p,6.2),[circle(p,2.6,6)],u?z+7:stop,(u?z+7:stop)+4,'bolt')
}

function trackBody(push:Plate,part:RearPart,left:boolean,r:number){
 const axle=pt(0,0),back=-(part.slot||38)+r
 const mouth=[pt(back,-r),...arc(axle,r,-90,90),pt(back,r)]
 const fish=part.id.startsWith('fish')
 if(!fish){
   const outer=[...mouth,pt(back,10),pt(13,36),...arc(pt(16,32),5,115,22),pt(34,-11),pt(back+3,-11),pt(back,-9)]
   const window=rim([pt(-10,13),pt(14,13),pt(11,24)],1.8,6)
   push(outer,part.id==='bkc1'?[window]:[],0,part.thickness||5.5,'body')
   return
 }
 // Two horizontal-slot tabs at the manufacturer's stay separation.
 // Keep daylight between the two tongues and the open axle mouth.
 const angle=part.stayAngle||32
 const arm=(x:number,y:number)=>add(vec(angle,x),vec(angle+90,y))
 const thickness=part.thickness||4.7625
 const outline=[...mouth,pt(back,r+4),pt(5,31),pt(9,32),arm(22,5),
    arm(34,5),arm(34,-5),arm(21,-5),pt(18,5),
    pt(32,5),pt(32,-5),pt(14,-5),pt(12,-r-4),pt(back,-r-4)]
 const window=rim([pt(-6,r+5),pt(9,r+5),pt(5.5,22)],1.6,6)
 push(outline,[window],0,thickness,'body')
 if(part.id==='fish16'&&left){
    const a=pt(-5,43),b=add(a,vec(40,51)),u=vec(40,3)
    const slot=(p:V)=>rim([sub(p,u),add(p,u)],2.8,8)
    const v=unit(perp(u)),along=unit(u)
    const at=(x:number,y:number)=>add(a,add(mul(along,x),mul(v,y)))
    const arch=[...arc(a,8.5,220,130),at(7,8.5),
       ...curve(at(7,8.5),at(17,-4),at(34,-4),at(44,8.5)),
       ...arc(b,8.5,130,-50),at(25,-8.5),at(5,-25),at(-9,-24)]
    push(arch,[slot(a),slot(b)],0,thickness,'body')
 }
}

function fixedBody(push:Plate,scene:Scene,left:boolean,part:RearPart,contacts:V[],pads:LocatedPad[]){
 const g=scene.doc.design.g,axle=pt(0,0),r=g.rearAxle/2
 if(part.kind==='track')return trackBody(push,part,left,r)
 if(part.family==='rocker')return rockerBody(push,scene,part,left,axle,r)
 const udh=part.hanger==='udh'||g.hanger==='full'
 const seat=Math.max(r+5.5,udh?16.8:12.8)
 const modular=part.id==='c4043'
 const extended=left&&!!part.leftPlug
 const shape=(extended?contacts.slice(1):contacts).flatMap(q=>circle(q,4.8,24))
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
    const a=pt(-3,17),b=extended?contacts[0]:pt(57,9)
    const along=unit(sub(b,a)),up=perp(along),first=add(a,mul(along,extended?26:15))
    const centers=[first,add(first,mul(along,34))]
    if(extended){
      // The brake side continues past the mounting bosses to the actual
      // plug shoulder. The drive side is a short, uninterrupted hood.
      const joint=atJoint(scene.s,'csL','A')
      const direction=joint&&dist(xy(joint.axis),pt(0,0))>.01?unit(xy(joint.axis)):along
      const end=perp(direction),before=sub(b,mul(direction,6))
      const z=joint?Math.abs(joint.stop.z)-g.hubWidth/2:15
      const root=pt(11,11),p=(o:V,n:V,k:number)=>add(o,mul(n,k))
      push([p(root,up,6),p(before,end,6.2),p(b,end,6),p(b,end,-6),
        p(before,end,-6.2),p(root,up,-6)],[],z-5.5,z+5.5,'body')
    }else{
      push(rim([a,b,pt(10,6)],6.4,6),[],0,12,'body')
      push(rim([a,b],3,6),[],12,13,'rib')
    }
    for(const p of centers){
      const top=add(p,mul(up,7))
      push(rim([p,top],4.1,5),[],0,extended?18:11,'body')
      push(rim([sub(top,mul(along,4)),add(top,mul(along,4))],1.3,5),[],0,extended?18.2:11.2,'rib')
    }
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
 const cs=id.startsWith('cs'),face=cs?part.csHood:part.ssHood
 const [x,y,z]=(cs?part.cs:part.ss)||(cs?[44,-13,19]:[45,17,18])
 const width=(cs?part.csWidth:part.ssWidth)||part.width||22,od=(cs?part.csOD:part.ssOD)||34.925
 return {id,od,width,inner:z-width/2,draft:true,...(face||{thickness:2,
   arc:cs?105:110,clock:cs?0:50,x:x-od*(cs?.25:.15),y:cs?y:y-od*.18})}
}
function sameFace(a:LocatedPad,b:LocatedPad){
 return dist(a.center,b.center)<1e-6&&Math.abs(a.from-b.from)<1e-6&&Math.abs(a.to-b.to)<1e-6&&
    (['od','clock','arc','thickness'] as const).every(k=>Math.abs(a.spec[k]-b.spec[k])<1e-6)
}
export function dropoutBody(scene:Scene,left=false){
 const {doc,s}=scene,g=doc.design.g,part=installedPart(doc,'dropout')
 if(s.motion||!part||!part.kind||['socket','plug','insert'].includes(part.kind))return
 const drawing=part.kind==='reference'&&scene.shopDrawings!==false?shopView(doc,part,left):undefined
 if(part.kind==='reference'&&!drawing)return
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
 // A shared hood has two independent fit checks but a single physical
 // surface. Drawing both would create dark seams and coplanar 3D faces.
 const skins=pads.filter((p,i)=>i===0||!sameFace(p,pads[0]))
 const push:Plate=(path,holes,from,to,mat)=>addFace(faces,path.map(at),holes.map(loop=>loop.map(at)),from,to,mat)
 const accessories=new Set<Face>(),plates=new Set<Face>()
 const axle=pt(-stop,-lift)
 let adjust:V[]=[]
 if(drawing){
    // Local outlines are measured in side view only. Illustrate depth
    // without changing axle, shell, stay landings or fabrication stock.
    const layer=(i:number,low:number,high:number,material:Surface)=>{
      for(const region of filledRegions(drawing.layers[i]||[])){
        const locate=(v:V)=>off(v,0,drawing.lift)
        push(region.outer.map(locate),region.holes.map(p=>p.map(locate)),low,high,material)
        if(i!==0)accessories.add(faces[faces.length-1])
        if(material==='insert')plates.add(faces[faces.length-1])
      }
    }
    const start=drawing.layers[2]?.length?5.5:0,end=start+(part.thickness||6)
    const cap=end+(drawing.layers[4]?.length?5.5:0)
    layer(2,0,start,'insert')
    layer(0,start,end,'body')
    layer(4,end,cap,'insert')
    layer(6,cap,cap+2.8,'steel')
    if(!faces.some(f=>f.material==='body'))return
 }else if(slide){
    const vgs=part.id.startsWith('vgs'),restricted=findPair(doc.hardware.choices?.insert)?.hanger==='udh'
    const screw=(vgs?24:restricted?32.05:23.05)-stop
    const screws=[pt(screw,0),pt(screw+16,0)]
    const lip=slidingBody(push,part,part.travel!)
    const start=faces.length
    insert(push,scene,left,axle,screws,lip,vgs,()=>faces.slice(start).forEach(f=>plates.add(f)))
    faces.slice(start).forEach(f=>accessories.add(f))
    if(part.kind==='hood'){
       // Threaded adjuster at the leading end of the slot.
       const end=part.id.startsWith('vgs')?56.79:part.id==='dso22'?54:55
       adjust=[pt(screw+18,0),pt(end,0),pt(end+4,0),pt(end+10,0),pt(end+19-stop*.35,0)].map(at)
    }
 }else{
   const contacts=ids.map(id=>xy(sub(hardwareAnchor(scene,id,'A'),origin)))
   fixedBody(push,scene,left,part,contacts,pads)
   if(part.family==='rocker')for(const f of faces)if(f.material!=='body'){
      accessories.add(f)
      if(f.material==='insert'||f.material==='rib')plates.add(f)
   }
 }
 return {part,left,sign,base,origin,axis,normal,accessories,plates,faces:faces.sort((a,b)=>a.to-b.to),pads,skins,adjust,ids,
         pair:slide?findPair(doc.hardware.choices?.insert):undefined,slide}
}
export type Body=NonNullable<ReturnType<typeof dropoutBody>>

export function lipBridge(form:Body){
 if(form.part.flange!=='nose'||form.pads.length!==2)return
 const [p,q]=form.pads.map(h=>h.spec)
 // Do not bridge a measured gap between independent, rotated pads.
 if(Math.abs(p.clock+p.arc/2)>.01||Math.abs(q.clock-q.arc/2)>.01||
    Math.abs(p.x+p.od/2-q.x-q.od/2)>.15||q.y<=p.y)return
 const [low,high]=form.pads.map(p=>hoodOutline(p))
 const a=low[low.length/2-1],b=high[0]
 const ai=low[low.length/2],bi=high.at(-1)!
 if(dist(a,b)>25||dist(a,b)<.01)return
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

export function dropoutMesh(shell:Shell,scene:Scene,form:Body,isolated=false,bare=false,alone=false){
 const {base,sign,faces,pads,ids,adjust}=form
 const tones=finish(scene,isolated)
 if(alone){
    for(const face of faces)if(form.plates.has(face))faceMesh(shell,face,sign,base,tones[face.material])
    return
 }
 const label=(piece:string)=>'Rear hardware / '+piece+' · '+(sign<0?'Non-drive':'Drive')
 for(const face of faces)if(!bare||!form.accessories.has(face)){
    shell.part(label(form.plates.has(face)?'Insert':form.accessories.has(face)?'Fasteners':'Dropout'))
    faceMesh(shell,face,sign,base,tones[face.material])
 }
 shell.part(label('Dropout'))
 for(const f of form.skins)flangeMesh(shell,f,tones.flange)
 for(const id of ids){
   const fit=atJoint(scene.s,id,'A')
   if(fit)coupling(shell,fit,tubeTone(fit,color.steel))
 }
 if(adjust.length&&!bare){
    shell.part(label('Adjuster'))
    barrel(shell,form,tones)
    shell.part(label('Dropout'))
 }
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
