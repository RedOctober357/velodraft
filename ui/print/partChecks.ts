// Physical comparison drawings. Use the solved reference, actual cut and
// measured receiving surface. Named stock may have a dashed context layer,
// isolated from the solid interfaces that a builder checks against the part.
import {type V,type StayFit,type HoodReport,type Pattern,shortName} from '../types'
import {add,sub,mul,pt,perp,unit,vec,polar,len,compact,clamp,linePath,delta} from '../math'
import {Sheet,C,type PrintCtx} from './draft'
import {installedPart,hardwareLabel} from '../rearPartsData'
import {tile} from './tile'
import {printedYoke} from './yoke'
import {arcWord,depthText,landingText,yokeDims} from '../hardwareFit'

type Connection={id:string,h?:HoodReport,f?:StayFit,issue?:boolean}
type Stroke={ps:V[],width:number,color:string,dash:number[]}
type View={xs:number,ys:number,x:number,y:number,draw:(q:Sheet,x:number,y:number)=>void}
const round=(r:number)=>clamp(Math.ceil(Math.sqrt(r)*48),120,720)
const path=(n:number,f:(t:number)=>V)=>Array.from({length:n+1},(_,i)=>f(i/n))
const cross=(a:V,b:V)=>pt(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
const ink=(id:string)=>id.startsWith('cs')?C.blue:C.orange
const pointName=(v:V)=>[v.x,v.y].map(n=>compact(n,3)).join(' / ')

// Views use physical world coordinates in millimeters. In the top view
// +Z is below, with the wheel on the far side for the drive dropout.
// The non-drive side view is mirrored so both parts can face out.
function drawing(ctx:PrintCtx,parts:Connection[],yoke:boolean,left:boolean,top:boolean,arm?:ReturnType<typeof printedYoke>):View{
 const {g,tubes}=ctx.doc.design
 const sign=left?-1:1
 const base=yoke?ctx.s.p.bb:ctx.s.p.rear
 const origin=pt(base.x,base.y,yoke?0:sign*g.hubWidth/2)
 const map=(p:V)=>top?pt(p.x-origin.x,p.z-origin.z):pt((p.x-origin.x)*sign,origin.y-p.y)
 const normal=top?pt(0,1,0):pt(0,0,1)
 const strokes:Stroke[]=[]
 const point=pt(0,0)
 let x0=-6,x1=6,y0=-6,y1=6
 const include=(ps:V[])=>{
    for(const p of ps){
       if(!Number.isFinite(p.x+p.y))throw Error('Check the measured hardware positions.')
       x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)
    }
 }
 const addLine=(ps:V[],width=.23,color=C.ink,dash:number[]=[])=>{
    include(ps)
    if(ps.length>1)strokes.push({ps,width,color,dash})
 }
 const circle=(c:V,r:number,color:string,width=.22,dash:number[]=[])=>addLine(path(round(r),t=>polar(c,360*t,r)),width,color,dash)
 const mark=(q:V,size:number,color:string)=>{
    addLine([add(q,pt(-size,0)),add(q,pt(size,0))],.19,color)
    addLine([add(q,pt(0,-size)),add(q,pt(0,size))],.19,color)
 }
 const cylinder=(a:V,b:V,axis:V,r:number,color:string,dash:number[]=[])=>{
   if(!(r>0)||len(axis)<.999)return
   const u=unit(axis)
   const h=cross(normal,u)
   const v=len(h)>1e-8?unit(h):unit(cross(Math.abs(u.z)>.99?pt(1,0):pt(0,0,1),u))
   const w=unit(cross(u,v))
   for(const p of [a,b]){
      addLine(path(round(r),t=>map(add(p,add(mul(v,r*Math.cos(2*Math.PI*t)),mul(w,r*Math.sin(2*Math.PI*t)))))),.21,color,dash)
   }
   for(const step of [-r,r])addLine([map(add(a,mul(v,step))),map(add(b,mul(v,step)))],.32,color,dash)
 }
 const outline=arm&&(top?arm.plan:arm.profile).map(map)
 if(outline)include(outline)
 if(yoke){
    const r=tubes.bb.h/2
    if(!top){
       circle(point,r,C.ink,.28)
       if(r>tubes.bb.wall)circle(point,r-tubes.bb.wall,C.muted,.18)
    }else{
       const end=sign*g.bbWidth/2
       addLine([pt(-r,0),pt(-r,end),pt(r,end),pt(r,0)],.28)
    }
 }else{
    if(!top&&g.rearAxle>0)circle(point,g.rearAxle/2,C.ink,.32)
    if(top&&g.rearAxle>0){
       for(const x of [-g.rearAxle/2,g.rearAxle/2])addLine([pt(x,-6),pt(x,6)],.22,C.muted)
    }
    if(g.sliderModel!=='fixed'){
       const u=vec(g.sliderAxis)
       const p=add(origin,mul(u,g.sliderPosition+(g.sliderOffset||0))),q=sub(p,mul(u,installedPart(ctx.doc,'dropout')?.travel||g.sliderTravel))
       const fixed=map(add(p,mul(perp(u),g.sliderLift)))
       addLine([map(p),map(q)],.38,C.navy,[1.4,.65])
       mark(map(p),1.6,C.navy);mark(map(q),1.6,C.navy)
       if(!top){addLine([map(p),fixed],.17,C.muted,[1.3,.6]);mark(fixed,2,C.navy)}
    }
 }
 const seen=new Set<string>()
 for(const {id,h,f} of parts){
    const col=ink(id)
    if(h){
       const q=h.spec,theta=(s:number)=>h.axis+q.clock+q.arc*(s-.5)
       const at=(a:number,r:number,z:number)=>({...polar(h.center,a,r),z:z*sign})
       const pad=(s:number,r:number,z:number)=>map(at(theta(s),r,z))
       const n=Math.ceil(round(q.od/2)*q.arc/360)+2
       const key=[h.center.x,h.center.y,h.axis,q.od,q.thickness,q.clock,q.arc,h.from,h.to,q.reserve||0].join(',')
       if(!seen.has(key)){
       seen.add(key)
       for(const r of [q.od/2,q.od/2-q.thickness]){
         for(const z of top?[h.from,h.to]:[h.from])addLine(path(n,t=>pad(t,r,z)),r===q.od/2?.38:.2,C.ink)
       }
       if(q.arc<360)for(const t of [0,1]){
          const a=pad(t,q.od/2,h.from),b=pad(t,q.od/2,h.to)
          if(top)addLine([a,b],.26,C.ink)
          else addLine([a,pad(t,q.od/2-q.thickness,h.from)],.26,C.ink)
       }
       if(top){
          // An axial silhouette can occur between the two end angles.
          for(const t of [0,180])if(Math.abs(delta(t-h.axis-q.clock))<=q.arc/2)
             addLine([map(at(t,q.od/2,h.from)),map(at(t,q.od/2,h.to))],.28,C.ink)
          addLine([map(at(0,0,h.from)),map(at(0,0,h.to))],.18,C.muted,[1.3,.7])
       }else{
          const ctr=map(h.center)
          mark(ctr,2.8,C.ink)
          if(q.arc<360)for(const t of [0,1])addLine([ctr,pad(t,q.od/2,h.from)],.17,C.muted,[1.1,.75])
       }
       const reserve=q.reserve||0
       const inset=q.arc<360?reserve*360/(q.arc*Math.PI*q.od):0
       if(reserve>0&&2*reserve<q.width&&inset<.5){
          // Dashed boundaries enclose the usable surface after the edge allowance.
          if(top)for(const z of [h.from+reserve,h.to-reserve])
            addLine(path(n,t=>pad(inset+t*(1-inset*2),q.od/2,z)),.19,C.muted,[1.1,.8])
          if(q.arc<360)for(const t of [inset,1-inset]){
             const p=pad(t,q.od/2,h.from+reserve)
             const b=top?pad(t,q.od/2,h.to-reserve):pad(t,Math.max(0,q.od/2-q.thickness-2),h.from)
             addLine([p,b],.2,C.muted,[.7,.55])
          }
       }
       }
       const ref=map(ctx.s.tubes[id].a)
       circle(ref,1.55,col)
       if(h.count===720){
          const outline=h.contacts.map(([,z,a])=>map(at(h.axis+a,q.od/2,z)))
          addLine([...outline,outline[0]],.28,h.complete&&!h.neighbor?.overlap?col:C.red)
       }
       if(h.landing){
          const p=map(h.landing.point)
          addLine([ref,p],.2,col,[1.65,.75]);circle(p,.7,C.black,.55);circle(p,1.4,col,.23)
       }
    }
    if(f){
       const s=f.spec,plug=s.kind==='plug'
       if(s.depth>0&&s.diameter>0){
          if(!plug&&s.wall>0)cylinder(f.stop,f.tip,f.axis,s.diameter/2+s.wall,col)
          cylinder(f.stop,f.tip,f.axis,s.diameter/2,col,plug?[]:[1.15,.65])
          addLine([map(f.stop),map(f.tip)],.18,C.navy,[1.5,.8])
          mark(map(plug?f.tip:f.stop),2.4,col)
       }
       mark(map(f.face),3.3,col)
       circle(map(f.face),1.55,col)
       circle(map(f.cut),.65,C.black,.55)
    }
 }
 const hit=parts.find(p=>p.f?.pair?.point)?.f?.pair?.point
 if(hit){
    const p=map(hit)
    for(const v of [pt(1.8,1.8),pt(1.8,-1.8)])addLine([sub(p,v),add(p,v)],.48,C.red)
    circle(p,2.9,C.red,.25)
 }
 return {xs:x1-x0,ys:y1-y0,x:-x0,y:-y0,draw(q,x,y){
    q.layer='PART_DATUM'
    q.line(x+x0-2,y,x+x1+2,y,.14,C.line,[2,.9])
    q.line(x,y+y0-2,x,y+y1+2,.14,C.line,[2,.9])
    if(outline){
       q.layer='PART_CONTEXT'
       q.path(linePath(outline.map(p=>pt(p.x+x,p.y+y)),true),.2,C.muted,'',[1.6,1])
    }
    q.layer='PART_CHECK'
    for(const s of strokes)q.path(linePath(s.ps.map(p=>pt(p.x+x,p.y+y))),s.width,s.color,'',s.dash)
    q.cross(x,y,4,C.black);q.circle(x,y,.43,.16,C.black)
    q.layer='LINEWORK'
 }}
}

function label(ctx:PrintCtx,part:Connection,yoke:boolean){
 const {f,h}=part
 const zero=yoke?ctx.s.p.bb:ctx.s.p.rear
 if(h){
    const d=h.spec,c=sub(h.center,zero)
    return ['Hood center   '+pointName(c)+'   ·   Ø'+compact(d.od,4)+'   ·   '+compact(d.arc,2)+'° at '+arcWord(d.clock)+' on body',
     'Width '+compact(d.width,3)+'   ·   inner '+depthText(d.inner)+'   ·   wall '+compact(d.thickness,3)+'   ·   '+h.coverage+' / 720 in limits'+(d.reserve?'   ·   keep '+compact(d.reserve,3)+' mm':''),
     h.landing?'Landing   '+pointName(sub(h.landing.point,zero))+'   ·   '+landingText(h.landing.angle,h.landing.out)+(Math.abs(h.landing.out)<.0005?'':' from hub face'):'No landing. Check the tube and hood.']
 }
 const j=f!.spec,plug=j.kind==='plug'
 const z=Math.abs(f!.face.z)-(yoke?0:ctx.doc.design.g.hubWidth/2)
 const out=yoke?compact(z,3)+' from center':depthText(z)
 const name=plug?'Shoulder':'Mouth'
 const dims=j.diameter&&j.depth?(plug?'Plug OD ':'Bore ID ')+compact(j.diameter,4)+'   ·   '+(plug?'length ':'depth ')+compact(j.depth,3):'Measure diameter and depth'
 return [(j.datum==='cut'&&!j.depth?'Cut reference':name)+'   '+pointName(sub(f!.face,zero))+'   ·   '+out,
    dims+'   ·   gap '+compact(j.gap,3)+'   ·   '+(j.axis?'fixed axis':f!.yokeAxis?'axis square to spindle':'axis follows stay'),
   'Cut center   '+pointName(sub(f!.cut,zero))+'   ·   '+(yoke?compact(Math.abs(f!.cut.z),3)+' from center':depthText(Math.abs(f!.cut.z)-ctx.doc.design.g.hubWidth/2))+'   ·   overlap '+compact(f!.engagement,3)]
}

function check(ctx:PrintCtx,parts:Connection[],yoke:boolean,left:boolean){
 const g=ctx.doc.design.g
 const arm=yoke&&(!ctx.doc.design.yokeModel||parts.some(p=>p.f?.yokeAxis))?printedYoke(ctx,left):undefined
 const side=drawing(ctx,parts,yoke,left,false,arm),plan=drawing(ctx,parts,yoke,left,true,arm)
 const panel=Math.max(147,Math.max(side.xs,plan.xs)+10)
 const w=panel+9
 const height=(view:View)=>Math.max(23,view.ys)+18
 const h=height(side)+height(plan)+parts.length*19+12
 const q=new Sheet(w,h)
 const hand=left?'Non-drive':'Drive',name=yoke?'Yoke':'Dropout',at=yoke?'BB center':'axle center'
 const draft=parts.some(p=>p.f?.spec.draft||p.h?.spec.draft)
 const held=parts.some(p=>p.issue||p.f?.holds.length||p.h&&(!p.h.complete||p.h.neighbor?.overlap))
 const view=(box:View,start:number,top:boolean)=>{
    const y=start+7.2,H=height(box)-9
    const from=top?(yoke?'BB center plane':'hub face'):at
    const x=box.x+(panel-box.xs)/2,Y=y+box.y+(H-box.ys)/2
    q.text(0,start+4,top?'02    TOP VIEW':'01    OUTSIDE FACE UP',3.2,C.navy,'bold')
    q.text(panel,start+4,'Zero at '+from+'   /   Front '+(left&&!top?'left':'right')+(top?'   /   Outboard '+(left?'above':'below'):''),2.85,C.muted,'plain','end',panel-50)
    q.box(0,y,panel,H,.16,C.soft)
    box.draw(q,x,Y)
 }
 view(side,0,false);view(plan,height(side),true)
 // A second control length catches a printer that scales the axes differently.
 const tx=w-5
 q.line(tx,8,tx,58,.23,C.black)
 for(let j=0;j<=50;j+=5)q.line(tx-(j%50?1:2),8+j,tx+(j%50?1:2),8+j,.2,C.black)
 q.text(tx+3.6,33,'50 mm   /   Verify vertical',2.75,C.ink,'bold','middle',49,-90)
 let y=height(side)+height(plan)+3.4
 q.text(0,y,'X forward / Y up from '+at+'   ·   Ring = reference or face   ·   Dot = landing or cut center',2.85,C.muted,'plain','start',panel)
 for(const p of parts){
    const [first,second,third]=label(ctx,p,yoke)
    q.text(0,y+6,shortName(p.id),3.1,ink(p.id),'bold','start',15)
    q.text(17,y+6,first,3,C.ink,'mono','start',panel-17)
    q.text(17,y+10.7,second,2.9,C.muted,'plain','start',panel-17)
    q.text(17,y+15.4,third,2.95,ink(p.id),'plain','start',panel-17)
    y+=19
 }
 const miter=arm?.fit?.spec.bbMiterOd??arm?.part?.shellOD
 const dim=yokeDims(g,left?'csL':'cs')
 const seat=arm?.part?.id.startsWith('strato-')?'BB Ø'+compact(ctx.doc.design.tubes.bb.h,2)+'   /   F '+(dim.f>0?'+':'')+compact(dim.f,3)+'   /   X + F '+compact(dim.length,3)+' mm.':arm?(miter?(arm.fit?.spec.bbMiterOd?'Measured':'Stock')+' cut Ø'+compact(miter,2):'Uncut blank')+'   /   BB Ø'+compact(ctx.doc.design.tubes.bb.h,2)+'.':'Check the BB center and shell OD.'
 const detail=yoke?seat:g.sliderModel==='fixed'?'Check the fixed axle and hub face.':hardwareLabel(ctx.doc)+' · '+compact(g.sliderPosition,2)+' / '+compact(g.sliderTravel,2)+' mm · '+compact(g.sliderOffset||0,2)+' mm stop offset.'
 q.text(0,y+5.4,detail+'   Check both scales, both hands and the actual part.',2.8,C.ink,'bold','start',panel)
 const clash=parts.some(p=>p.f?.pair?.point)
 const review=parts.some(p=>p.f?.pair&&p.f.pair.gapBound==null)
 const state=clash?(draft?'DRAFT + HOLD':'HOLD')+' · X marks intersecting tube walls':draft?'DRAFT':held?'HOLD':review?'REVIEW · Check both stays':'REFERENCE'
 const caution=arm?(draft&&held?'DRAFT + HOLD':state)+'   /   Placement only. Dashed body for orientation. Check solid interfaces on the part. No machining.'
    :state+'   /   Placement only. No machining. Check the interfaces on the part. Body outline omitted.'
 const pages=tile(q,ctx,name+' check   /   '+hand,caution)
 for(const page of pages)page.operation='hardware-check'
 return pages
}

export function partChecks(ctx:PrintCtx,pats:Pattern[],ids?:string[]){
 if(ctx.s.motion)return []
 const pages:Sheet[]=[]
 for(const yoke of [false,true])for(const left of [false,true]){
    const parts:Connection[]=[]
    for(const role of yoke?['cs']:['cs','ss']){
       const id=role+(left?'L':'')
       if(ids&&!ids.includes(id))continue
       const f=ctx.s.stayJoints?.find(f=>f.spec.id===id&&f.spec.end===(yoke?'B':'A'))
       const pat=yoke?undefined:pats.find(p=>p.id===id&&p.end==='A')
       const h=pat?.hood
       if(!yoke&&!h&&ctx.doc.design.hoods?.some(d=>d.id===id))
          throw Error('No hood projection for '+shortName(id)+'. Resolve the stay or joint first.')
       if(f||h)parts.push({id,f,h,issue:!!(h&&(pat?.issue||pat?.approximation||!h.landing))})
    }
    if(parts.length)pages.push(...check(ctx,parts,yoke,left))
 }
 return pages
}
