import type {Design,Scene,StayFit,V} from '../types'
import {installedPart,type RearPart} from '../rearPartsData'
import {sidewinderRows} from './sidewinder'
import {pt,add,sub,mul,unit,xy,len,dot,mid,cos,sin,clamp,shade} from '../math'
import {Shell,color,cross,reject} from './model'
import {atJoint,backing,coupling,shoulderRadius,tubeTone} from './stayHardware'

// One set of physical stations supplies the plan, side drawing and orbit view.
// Exterior sections between measured datums are illustrative. They must never
// be used to infer plug engagement, stock length or a machining operation.
const count=48
const power=(x:number,n:number)=>Math.abs(x)<1e-8?0:Math.sign(x)*Math.pow(Math.abs(x),n)
type Section={ring:V[],center:V}
function section(center:V,out:V,up:V,half:number,height:number,exponent:number){
 const ring=Array.from({length:count},(_,i)=>{
   const angle=360*i/count
   return add(center,add(mul(out,half*power(cos(angle),exponent)),mul(up,height*power(sin(angle),exponent))))
 })
 return {ring,center}
}
const rail=(rows:Section[],i:number)=>rows.map(r=>r.ring[i])
const strip=(rows:Section[],a:number,b:number)=>[...rail(rows,a),...rail(rows,b).reverse()]
function skin(shell:Shell,rows:Section[],tone:string,reverse:boolean,saddle=false,plug?:V[]){
 const rings=rows.map(q=>reverse?[...q.ring].reverse():q.ring)
 for(let i=1;i<rings.length;i++){
   const collar=saddle&&i===rings.length-1
   shell.join(rings[i-1],rings[i],collar?shade(tone,-.14):tone)
 }
 if(saddle){
    // Close each strip across the width at a constant shell height. A fan
    // from the middle would put triangles through the concave shell seat.
    const point=(i:number)=>rows[0].ring[(i+count)%count]
    for(let i=-count/4;i<count/4;i++){
       const a=point(i),b=point(i+1),c=point(count/2-i-1),d=point(count/2-i)
       if(a!==d)shell.tri(tone,a,reverse?b:d,reverse?d:b)
       if(b!==c)shell.tri(tone,b,reverse?c:d,reverse?d:c)
    }
 }
 if(plug){
    // Close the shoulder up to the plug rim only. This keeps the
    // illustrated assembly free of an internal disc or an open seam.
    const rim=rings.at(-1)!
    if(len(sub(plug[0],rim[0]))>1e-6)shell.join(rim,plug,tone)
    return
 }
 for(const i of (saddle?[rings.length-1]:[0,rings.length-1])){
    const q=rings[i],center=rows[i].center
    for(let j=0;j<count;j++){
       const a=q[j],b=q[(j+1)%count]
       shell.tri(tone,center,i?a:b,i?b:a)
    }
 }
}

export function yokeArm(scene:Scene,left:boolean){
 const {doc,s}=scene,g=doc.design.g
 if(s.motion||!g.yoke||!s.p.bb||left&&g.yokeDs)return
 const part=installedPart(doc,'yoke'),id=left?'csL':'cs'
 const fit=atJoint(s,id,'B'),end=fit?.stop||s.tubes[id]?.b
 if(!end)return
 return yokeShape(doc.design,part,left,s.p.bb,end,fit,!!s.tubes[id]?.form_ok)
}

// The hardware trial has a solved end point but no full scene. Generate its
// outline from the same stations as the installed part, including the BB cut.
export function yokeShape(d:Design,part:RearPart|undefined,left:boolean,bb:V,end:V,fit:StayFit|undefined,formed:boolean){
 const g=d.g,id=left?'csL':'cs',sign=left?-1:1,side=g.yokeDs,out=pt(0,0,sign)
 if(part?.sidewinder&&fit?.spec.kind!=='socket'){
    const offset=left&&g.yokeSplit?g.leftYokeOffset:g.yokeOffset
    const rigid=sidewinderRows(part,bb,end,out,fit?.yokeAxis,count,offset||0,fit?.spec.bbMiterOd,fit?.spec.axis?fit.axis:undefined)
    if(!rigid)return
    return {id,fit,measured:false,part,code:part.id,left,sign,side,out,shoulder:end,stop:end,bb,...rigid}
 }
 const measured=!!fit&&!!(fit.spec.depth||fit.spec.diameter||fit.spec.kind==='socket')
 const shoulder=measured?backing(fit):end
 const r=d.tubes.bb.h/2
 const length=len(xy(sub(shoulder,bb)))
 if(length<r+5||Math.abs(shoulder.z)<2)return
 const axis=unit(xy(sub(shoulder,bb))),up=pt(axis.y,-axis.x)
 const reach=length-r,span=sign*shoulder.z,od=part?.tube||fit?.tubeOd||d.tubes.cs.h2
 const R=clamp(measured?shoulderRadius(fit):od/2,3,25)
 const code=part?.id||'custom',strato=code.startsWith('strato-'),gravel=code.includes('gravel')
 const plate=code.startsWith('jbypm'),printed=code==='jb38'||code==='jb47'
 const h=clamp((part?.tube||od)/2,5,16)
 const zone=(x:number,y:number,z:number)=>add(bb,add(mul(axis,x),add(mul(up,y),mul(out,z))))
 // Each side is registered independently, including split lengths and pitch.
 const root=clamp(g.bbWidth/2-(side?5.8:10.4),5,Math.max(5,span-4))
 const inside=span-R,base=printed?.67:side?.32:.17
 const row=(t:number,z:number,w:number,height=h,exp=base)=>{
    const x=r+reach*t
    const q=section(zone(x,0,z),out,up,Math.max(1.2,w/2),height,exp)
    if(t===0){
       // The saddle against the shell follows the diameter in the design.
       q.ring=q.ring.map(p=>{
         const y=(p.x-bb.x)*up.x+(p.y-bb.y)*up.y
         return add(p,mul(axis,Math.sqrt(Math.max(0,r*r-y*y))-r))
       })
    }
    return q
 }
 const flat=(t:number,w:number)=>row(t,inside+w/2,w)
 let rows:Section[]
 if(strato){
    // Narrow drive relief and a wide rolled shoulder on the machined pair.
    rows=[row(0,root-2.2,7.1),row(.05,root-.3,8.1),row(.09,root+1.1,9),
     row(.18,midZ(root,inside,.64),10.8),row(.235,inside+.2,9.2),
     row(.27,inside+1.94,7.35),row(.3,inside+2.55,5.85),
     flat(.33,gravel?5.1:5.5),flat(.4,gravel?5.6:5.3),flat(.58,gravel?6.4:5.6),
     flat(.64,gravel?6.9:5.8),flat(.69,gravel?7.5:6.15),flat(.74,gravel?8.3:7),
     flat(.8,gravel?10.9:9.9)]
 }else if(printed){
    const station=(t:number,z:number,w:number,height:number)=>row(t,z,w,height,.62)
    const stock=inside+3.6
    rows=[station(0,root-2,13,12.5),station(.11,root+1.8,12.4,12.5),
     station(.24,midZ(root,inside,.74),10.2,12.4),station(.31,stock-2,8.2,12.1),
     station(.4,stock,7.2,11.8),station(.63,stock,7.2,10.8),
     station(.72,stock+.8,8.8,10.25),station(.81,span-3,13.1,9.8)]
 }else if(plate){
    // 3/16 in vertical plates. The oblique section is wider in plan
    // because its thickness is measured normal to the 30° leg.
    const w=part?.plateThickness??4.7625,normal=w/cos(30),run=reach*sin(30)/cos(30)
    const rail=span-R*.5,heel=rail-run*.55
    rows=[row(0,heel,normal,12.7),row(.23,heel+run*.23,normal,12.7),
      row(.49,heel+run*.49,normal,12.7),row(.55,rail-run*.015,w*1.04,12.7),
      row(.61,rail,w,12.7),row(.81,rail,w,11.4)]
 }else{
    const v=side?7:9
    rows=[row(0,root-1,side?10:9,side?11:h),row(.13,root+2,9.4),
     row(.28,midZ(root,inside,.82),v),flat(.43,v),flat(.62,v+.5),flat(.79,v+2.2)]
 }
 // Use the solver's part axis at the shoulder. With no measured axis this
 // follows the stay's end tangent, including the second bend and any rise.
 const shoulderAxis=fit&&len(fit.axis)>.99&&(measured||formed)?unit(fit.axis):axis
 const normal=reject(up,shoulderAxis)
 const endUp=unit(len(normal)>.01?normal:reject(out,shoulderAxis))
 const lateral=mul(unit(cross(shoulderAxis,endUp)),-sign)
 const last=(t:number,radius:number)=>section(add(shoulder,mul(shoulderAxis,-t)),lateral,endUp,radius,radius,1)
 const neck=Math.min(2.2,reach*.035)
 if(strato){
    // The outside face blends first at the top and bottom, leaving a
    // shallow scallop at the middle of each flare.
    for(const [t,taper,amount] of [[.825,.35,.20],[.855,.46,.44],[.895,.66,.72],[.925,.84,.88],[.95,.96,.97]]){
       const q=row(t,span-R*(1-amount)*.47,(1.06+amount*.94)*R,h+(R-h)*amount,taper)
       q.ring.forEach((p,i)=>{
         const z=cos(i*360/count)
         if(z>0)q.ring[i]=add(p,mul(out,-R*.25*z**4*Math.sin(amount*Math.PI)))
       })
       rows.push(q)
    }
 }else rows.push(row(.87,span-R*.27,1.47*R,(h+R)/2,.5),row(.93,span-R*.11,1.79*R,R,.82))
 // Blend the last stations into that plane so a tilted shoulder won't
 // slice back through the flare or protrude from one side of the tube.
 for(const q of rows){
    const behind=dot(sub(shoulder,q.center),axis)
    const t=clamp(1-(behind-neck)/Math.max(.33*reach,1),0,1)
    if(!t)continue
    const amount=t*t*(3-2*t)
    const tilt=(p:V)=>{
       const d=sub(p,shoulder)
       const turned=add(shoulder,add(mul(shoulderAxis,dot(d,axis)),add(mul(lateral,dot(d,out)),mul(endUp,dot(d,up)))))
       return mid(p,turned,amount)
    }
    q.ring=q.ring.map(tilt)
    q.center=tilt(q.center)
 }
 rows.push(last(neck,R),last(0,R))
 return {id,rows,fit,measured,part,code,left,sign,side,axis,up,out,length,r,shoulder,stop:end,R,root,inside,
         shoulderAxis,endUp,lateral,zone,bb,plan:strip(rows,0,24),
         profile:[...strip(rows,12,36),...rows[0].ring.slice(37),...rows[0].ring.slice(0,12)],
         fillet:rail(rows,5),edge:rail(rows,43)}
}
const midZ=(a:number,b:number,t:number)=>a+(b-a)*t
export type YokeArm=NonNullable<ReturnType<typeof yokeArm>>

// A shallow web leaves the tire throat open. Its curved back edge joins both
// arms while the front edge is relieved for the shell and seat tube.
export function yokeWeb(drive:YokeArm,left:YokeArm){
 const {bb,r,code}=drive
 const plate=code.startsWith('jbypm'),printed=code==='jb38'||code==='jb47'
 const rows:Section[]=[]
 const xAxis=unit(add(drive.axis,left.axis))
 // End each bridge inside the actual arm at the join, even when the
 // shoulder distances and pitch differ across the frame.
 const anchor=(a:YokeArm)=>{
    const travel=Math.min((a.length-r)*.32,25)
    const distance=(p:V)=>dot(sub(p,bb),a.axis)
    const x=r+travel*.955
    const i=a.rows.findIndex(row=>distance(row.center)>=x)
    const p=a.rows[Math.max(0,i-1)].center,q=a.rows[Math.max(0,i)].center
    const t=clamp((x-distance(p))/Math.max(.01,distance(q)-distance(p)),0,1)
    return {travel,width:Math.abs(midZ(p.z,q.z,t))}
 }
 const ends=[anchor(left),anchor(drive)]
 for(let i=-24;i<=24;i++){
    const a=i<0?left:drive,t=Math.abs(i)/24
    const {width,travel}=ends[i<0?0:1]
    const axis=unit(add(mul(xAxis,1-t),mul(a.axis,t))),yAxis=pt(axis.y,-axis.x)
    const at=(x:number,z:number)=>add(add(bb,mul(axis,x)),pt(0,0,z))
    const z=width*i/24
    const f=r+Math.pow(clamp((t-.45)/.55,0,1),1.8)*travel*.85
    const b=r+travel*(.41+.65*t*t)
    const h=plate?(drive.part?.bridgeThickness??3.175)/2:printed?2.1+t*t*1.4:1.6+1.4*t**6
    rows.push(section(at((f+b)/2,z),axis,yAxis,(b-f)/2,h,printed?.52:.2))
 }
 return {rows,plan:strip(rows,0,24)}
}

// The recessed lip is illustrative. The specified OD and length define
// the mating surface. A Sidewinder shares its rim with the shoulder.
function turnedEnd(shell:Shell,arm:YokeArm){
 const part=arm.part!
 if(arm.measured)shell.cylinder(arm.shoulder,arm.stop,arm.R,'#93a4b7',48)
 const length=arm.fit?.spec.depth??part.depth
 const r=(arm.fit?.spec.diameter??part.plug??0)/2
 if(!length||r<=1||r>arm.R)return
 const lip=Math.min(.35,length*.18),wall=Math.min(1.6,r*.25)
 const at=(d:number,radius:number)=>{
    const ring=section(add(arm.stop,mul(arm.shoulderAxis,d)),arm.lateral,arm.endUp,radius,radius,1).ring
    return arm.left?ring.reverse():ring
 }
 const face=at(length,r-lip),inside=at(length,r-wall)
 const root=at(0,r)
 shell.join(root,at(length-lip,r),'#8697a9')
 shell.join(at(length-lip,r),face,'#bbc9d7')
 shell.join(face,inside,'#a8b5c3')
 shell.join(inside,at(.07,r-wall),'#47586d')
 const floor=at(.07,r-wall),center=add(arm.stop,mul(arm.shoulderAxis,.07))
 for(let i=0;i<count;i++)shell.tri('#334255',center,floor[i],floor[(i+1)%count])
 return root
}

export function yokeMesh(shell:Shell,scene:Scene,show:(left:boolean)=>boolean,isolated=false,mark?:(part:'drive'|'left'|'bridge')=>void){
 const drive=show(false)?yokeArm(scene,false):undefined
 const left=show(true)?yokeArm(scene,true):undefined
 const tone=isolated?'#a8b5c3':scene.doc.style.frame
 if(drive&&left&&!drive.part?.sidewinder){
    mark?.('bridge')
    skin(shell,yokeWeb(drive,left).rows,tone,true)
 }
 for(const arm of [drive,left]){
   if(!arm)continue
   mark?.(arm.left?'left':'drive')
   const rigid=arm.part?.sidewinder&&arm.fit?.spec.kind!=='socket'
   const plug=rigid?turnedEnd(shell,arm):undefined
   skin(shell,arm.rows,tone,arm.left,true,plug)
   if(!rigid){
     if(isolated&&arm.part&&arm.fit?.spec.kind!=='socket')turnedEnd(shell,arm)
     else if(arm.measured&&arm.fit)coupling(shell,arm.fit,tubeTone(arm.fit,color.steel))
   }
 }
 return {drive,left}
}
