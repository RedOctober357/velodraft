import type {Bag,BagKind,BagPoint,BagPlan,Zipper} from '../bagModel'
import type {Scene,V} from '../types'
import {tubeLabel} from '../types'
import {add,along,clamp,cos,dist,dot,mid,mul,perp,pt,sin,sub,unit,vec,xy} from '../math'

export type Face='side'|'front'|'fork'
export type Pose=Face|'orbit'|'top'
export type Tool='draw'|'edit'|'move'
export type Details={open:boolean,point:number,mirror:boolean}
export type Update=(change:Partial<Bag>,detail?:Partial<Details>,gesture?:string)=>void
export const maxPoints=64
export const maxBags=12
export const panelView=(q?:Bag):Face=>q?.kind==='handlebar'?'front':q?.kind==='fork'?'fork':'side'
export const toV=(p:BagPoint):V=>pt(p.x,p.y)
export const toPoint=(p:V):BagPoint=>({x:p.x,y:p.y})
export const round=(n:number)=>Math.round(n*1000)/1000
export const bounded=(n:number)=>clamp(round(n),-5000,5000)
export const coord=(v:V)=>({x:bounded(v.x),y:bounded(v.y)})
export const after=(a:BagPoint[],i:number)=>(i+1)%a.length
export const before=(a:BagPoint[],i:number)=>(i+a.length-1)%a.length
export const canRound=(a:BagPoint[],i:number)=>!!a[i]&&!a[i].curve&&!a[before(a,i)].curve

export function preset(kind:BagKind):Bag{
 const sizes={
   partial:[55,400,110,35,8],full:[55,400,110,0,8],top:[55,215,92,45,5],
   bar:[410,155,155,45,10],saddle:[120,235,105,35,10],
   custom:[55,400,110,0,8],handlebar:[110,400,110,0,40],fork:[95,400,110,0,12]
 }
 const [width,length,depth,offset,gap]=sizes[kind]
 return {kind,width,length,depth,offset,gap,enabled:true,grams:0,
   ...(kind==='custom'||kind==='handlebar'||kind==='fork'?{points:[]}:{}),
   ...(kind==='fork'?{side:'right',angle:0}:{})}
}
export function limits(points:BagPoint[]){
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
 const x=points.length?Math.min(...xs):0,y=points.length?Math.min(...ys):0
 const w=points.length?Math.max(...xs)-x:0,h=points.length?Math.max(...ys)-y:0
 return {x,y,w,h,c:pt(x+w/2,y+h/2)}
}
export function translate(points:BagPoint[],delta:V){
 const box=limits(points)
 const x=clamp(delta.x,-5000-box.x,5000-box.x-box.w)
 const y=clamp(delta.y,-5000-box.y,5000-box.y-box.h)
 return points.map(p=>({...p,x:bounded(p.x+x),y:bounded(p.y+y)}))
}
export function resize(points:BagPoint[],sx:number,sy:number):BagPoint[]{
 const {c}=limits(points)
 return points.map(p=>{
    const curve=p.curve?.map((n,j)=>round(n*(j%2?sy:sx))) as BagPoint['curve']
    return {...p,x:round(c.x+(p.x-c.x)*sx),y:round(c.y+(p.y-c.y)*sy),
       ...(p.r?{r:round(p.r*Math.min(sx,sy))}:{}),...(curve?{curve}:{})}
 })
}
// Explicit zipper ends live in the same drawing plane as the panel.
// Preserve the distinction between automatic (absent) and none ([]).
function moveZips(zippers:Bag['zippers'],map:(p:V)=>V):Pick<Bag,'zippers'>{
 if(!zippers?.length)return {}
 const end=([x,y]:Zipper['a']):Zipper['a']=>{
    const v=map(pt(x,y))
    return [v.x,v.y]
 }
 return {zippers:zippers.map(z=>({...z,a:end(z.a),b:end(z.b)}))}
}
export function movePanel(q:Pick<Bag,'points'|'zippers'>,delta:V):Partial<Bag>{
 const a=q.points??[],points=translate(a,delta)
 if(!points.length)return {points}
 const shift=sub(toV(points[0]),toV(a[0]))
 return {points,...moveZips(q.zippers,v=>add(v,shift))}
}
export function scalePanel(q:Bag,sx:number,sy:number):Partial<Bag>{
 const a=q.points??[],{c}=limits(a)
 return {points:resize(a,sx,sy),...moveZips(q.zippers,v=>pt(c.x+(v.x-c.x)*sx,c.y+(v.y-c.y)*sy))}
}
export function movePreset(scene:Scene,q:Bag,patch:Partial<Bag>):Partial<Bag>{
 if(q.zipperBasis||!q.zippers?.length||'zippers' in patch||'kind' in patch||!('offset' in patch||'gap' in patch||'depth' in patch))return patch
 const next={...q,...patch},g=scene.doc.design.g
 const delta=q.offset-next.offset,gap=next.gap-q.gap
 let shift:V
 if(q.kind==='bar')shift=pt(gap+(next.depth-q.depth)/2,delta)
 else if(q.kind==='saddle'){
    const axis=vec(g.saddleTilt)
    shift=sub(mul(axis,delta),mul(perp(axis),gap))
 }else if(q.kind==='partial'||q.kind==='top'){
    const tube=scene.s.tubes.tt
    if(!tube?.stations.length)return patch
    const head=(v:Bag)=>along(tube,clamp(tube.length-v.offset,0,tube.length))
    const axis=unit(xy(sub(tube.b,tube.a)))
    shift=add(xy(sub(head(next),head(q))),mul(perp(axis),gap*(q.kind==='top'?1:-1)))
 }else return patch
 if(!shift.x&&!shift.y)return patch
 return {...patch,...moveZips(q.zippers,p=>add(p,shift))}
}
export function starter(scene:Scene,kind:BagKind){
 if(kind==='handlebar'){
   const w=Math.min(210,Math.max(65,scene.doc.design.g.barWidth*.245))
   return [{x:-w,y:42,r:16},{x:-w,y:-115,r:16},{x:w,y:-115,r:16},{x:w,y:42,r:16}]
 }
 if(kind==='fork')return [{x:-66,y:88,r:18},{x:64,y:88,r:18},{x:64,y:328,r:18},{x:-66,y:328,r:18}]
 const {p}=scene.s
 const front=p.ttB,back=p.ttA,low=pt(0,0)
 const center=mul(add(add(front,back),low),1/3)
 return [back,low,front].map(v=>({...coord(mid(v,center,.31)),r:15}))
}
// Remove redundant collinear stations when converting a fitted outline.
// Keep the largest deviations first if a formed tube supplied >64 samples.
function simplify(input:V[]){
 const pts=input.map(coord)
 while(pts.length>3){
   let best=Infinity,remove=0
   for(let i=0;i<pts.length;i++){
     const a=toV(pts[before(pts,i)]),b=toV(pts[after(pts,i)]),p=toV(pts[i])
     const err=dist(p,closest(a,b,p))
     if(err<best){best=err;remove=i}
   }
   if(pts.length<=maxPoints&&best>.001)break
   pts.splice(remove,1)
 }
 return pts
}
export function convert(q:Bag,plan:BagPlan):Bag{
 // Once editable, coordinates stay in the new fixed panel plane.
 if(q.zipperBasis)q={...q,zipperBasis:undefined,zippers:plan.zippers??q.zippers}
 const bar=q.kind==='bar'
 if(bar){
   const a=q.width/2,h=q.depth/2,y=-q.offset,r=Math.min(a*.45,h*.45,26)
   const points=[{x:-a,y:y+h,r},{x:-a,y:y-h,r},{x:a,y:y-h,r},{x:a,y:y+h,r}]
   const {c}=limits(plan.outline)
   return {...q,kind:'handlebar',width:q.depth,points,offset:0,
     ...moveZips(q.zippers,p=>pt((p.x-c.x)*q.width/q.depth,p.y-c.y+y))}
 }
 return {...q,kind:'custom',points:simplify(plan.outline),offset:0}
}

// Relative Bézier handles keep the adjacent shape intact when a vertex moves.
export function controls(a:BagPoint[],i:number){
 const p=toV(a[i]),q=toV(a[after(a,i)]),c=a[i].curve!
 return [add(p,pt(c[0],c[1])),add(q,pt(c[2],c[3]))] as const
}
function handles(start:V,end:V,c:V,d:V):NonNullable<BagPoint['curve']>{
 const a=sub(c,start),b=sub(d,end)
 return [round(a.x),round(a.y),round(b.x),round(b.y)]
}
export function curveAt(a:BagPoint[],i:number,t=.5){
 const p=toV(a[i]),q=toV(a[after(a,i)])
 if(!a[i].curve)return mid(p,q,t)
 const [c,d]=controls(a,i)
 return mid(mid(mid(p,c,t),mid(c,d,t),t),mid(mid(c,d,t),mid(d,q,t),t),t)
}
export function curveDefault(a:BagPoint[],i:number){
 const p=toV(a[i]),q=toV(a[after(a,i)]),delta=sub(q,p)
 const n=mul(perp(unit(delta)),Math.min(35,dist(p,q)*.17))
 return handles(p,q,add(mid(p,q,.33),n),add(mid(p,q,.67),n))
}
export function split(a:BagPoint[],i:number,lineMid?:V){
 const points=a.slice(),p=toV(a[i]),q=toV(a[after(a,i)])
 if(a[i].curve){
    const [c,d]=controls(a,i)
    const e=mid(p,c),f=mid(c,d),g=mid(d,q),h=mid(e,f),j=mid(f,g),k=mid(h,j)
    points[i]={...a[i],curve:handles(p,k,e,h)}
    points.splice(i+1,0,{...coord(k),curve:handles(k,q,j,g)})
 }else points.splice(i+1,0,coord(lineMid??mid(p,q)))
 return points
}
export function erase(a:BagPoint[],i:number){
 const points=a.slice()
 points[before(a,i)]={...points[before(a,i)],curve:undefined}
 points.splice(i,1)
 return points
}
const reflected=(a:BagPoint)=>({...a,x:-a.x})
const flip=(c?:BagPoint['curve']):BagPoint['curve']=>c&&[-c[2],c[3],-c[0],c[1]]
// Mirror an ordered half around the clamp. Reversed edge order requires
// swapping incoming and outgoing control handles, including the end points.
export function mirrorHalf(a:BagPoint[],sign:number){
 const side=a.filter(p=>sign*p.x>=0)
 if(side.length<2||side.length+side.filter(p=>p.x!==0).length>maxPoints)return
 // Keep the path continuous if a closed outline crosses X=0 at index zero.
 if(side.length<a.length){
    const start=a.findIndex((p,i)=>sign*p.x>=0&&sign*a[before(a,i)].x<0)
    if(start<0)return
    for(let i=0;i<side.length;i++){
       side[i]=a[(i+start)%a.length]
       if(sign*side[i].x<0)return
    }
 }
 if(side.slice(1,-1).some(p=>p.x===0))return
 const points:BagPoint[]=side.map(p=>({...p}))
 points.at(-1)!.curve=undefined
 for(let j=side.length-1;j>=0;j--){
   if(side[j].x===0&&j===0)continue
   const curve=j?flip(side[j-1].curve):undefined
   if(side[j].x===0)points[j].curve=curve
   else points.push({...reflected(side[j]),curve})
 }
 return points.length>=3?points:undefined
}
export const partner=(a:BagPoint[],i:number)=>a.findIndex(p=>Math.abs(a[i].x+p.x)<.001&&Math.abs(a[i].y-p.y)<.001)
export const symmetric=(a:BagPoint[])=>a.length>2&&a.every((p,i)=>{
 const j=partner(a,i),k=partner(a,after(a,i))
 if(j<0||k!==before(a,j)||(p.r??0)!==(a[j].r??0))return false
 const f=flip(p.curve),g=a[k].curve
 return !f&&!g||!!f&&!!g&&f.every((v,n)=>Math.abs(v-g[n])<.001)
})
export function editPoint(a:BagPoint[],i:number,patch:Partial<BagPoint>,mirror=false){
 const points=a.slice()
 points[i]={...a[i],...patch}
 if(mirror){
    const j=partner(a,i)
    if(j>=0){
       // A linked pair cannot occupy the stem together or swap the winding.
       // Keep the independent Y edit. A single center point stays on axis.
       if(j!==i&&Math.sign(a[i].x)*points[i].x<.001)points[i].x=a[i].x
       const {x,y,r}=points[i]
       points[j]={...points[j],x:j===i?0:-x,y,r}
       if('curve' in patch){
          const k=before(a,j)
          let c=flip(patch.curve)
          if(k===i&&c&&patch.curve){
             const changed=patch.curve[0]!==a[i].curve?.[0]||patch.curve[1]!==a[i].curve?.[1]
             const h=changed?patch.curve:c
             c=[h[0],h[1],-h[0],h[1]]
          }
          points[k]={...points[k],curve:c}
       }
    }
 }
 if(patch.curve)points.forEach((p,k)=>{
    if(!canRound(points,k)&&p.r)points[k]={...p,r:0}
 })
 return points
}
export function outlinePath(a:BagPoint[],open:boolean){
 if(!a.length)return ''
 let d='M'+a[0].x+' '+a[0].y
 for(let i=0;i<a.length-(open?1:0);i++){
   const p=a[after(a,i)]
   if(a[i].curve){
     const [c,v]=controls(a,i)
     d+='C'+c.x+' '+c.y+' '+v.x+' '+v.y+' '+p.x+' '+p.y
   }else d+='L'+p.x+' '+p.y
 }
 return d+(open?'':'Z')
}

export function closest(a:V,b:V,p:V){
 const v=sub(b,a)
 return mid(a,b,clamp(dot(sub(p,a),v)/Math.max(.000001,dot(v,v)),0,1))
}
export type Skin={a:V,b:V,out:V,name:string}
export function skinEdges(scene:Scene){
 const edges:Skin[]=[]
 const {g}=scene.doc.design
 const ids=['st','ht',...(g.topPresent?['tt']:[]),...(g.downPresent?['dt']:[]),
    ...(g.brace?['brace']:[]),...(scene.doc.design.extraTubes??[]).map(t=>t.id)]
 for(const id of ids){
    const t=scene.s.tubes[id]
    if(!t?.form_ok||!t.outlines.length)continue
    const points=t.outlines.map(xy)
    const area=points.reduce((x,a,i)=>x+a.x*points[after(points,i)].y-a.y*points[after(points,i)].x,0)
    points.forEach((a,i)=>{
      const b=points[after(points,i)]
      if(dist(a,b)<.001)return
      const out=mul(unit(perp(sub(b,a))),area>0?-1:1)
      edges.push({a,b,out,name:tubeLabel[id]||id.toUpperCase()})
    })
 }
 return edges
}
export function snapTo(p:V,edges:Skin[],gap:number,tolerance:number){
 const candidates:{source:V,at:V,name:string,normal:V,score:number}[]=[]
 for(const edge of edges){
    const source=closest(edge.a,edge.b,p),at=add(source,mul(edge.out,gap))
    const score=dist(p,at),near=dist(source,p)
    if(Math.min(score,near)>tolerance)continue
    if(dot(sub(p,source),edge.out)<-tolerance*.75)continue
    candidates.push({source,at,name:edge.name,normal:edge.out,score:Math.min(score,near+gap*.55)})
 }
 candidates.sort((a,b)=>a.score-b.score)
 const first=candidates[0]
 if(!first)return
 // At a joint, aim for the intersection of both clearance lines.
 for(const other of candidates.slice(1)){
    if(first.name===other.name)continue
    const t=perp(first.normal),den=dot(other.normal,t)
    if(Math.abs(den)<.12)continue
    const k=dot(other.normal,sub(other.at,first.at))/den
    const at=add(first.at,mul(t,k))
    if(dist(p,at)>tolerance*1.6)continue
    return {...first,at,source:sub(at,mul(first.normal,gap)),name:first.name+' + '+other.name}
 }
 return first
}
export function panelAxes(scene:Scene,face:Face){
 const h=scene.doc.design.g.headAngle
 const zero=face==='fork'?xy(scene.s.p.front):pt(0,0)
 const u=face==='fork'?pt(sin(h),cos(h)):pt(1,0)
 const v=perp(u)
 const world=(p:V)=>add(zero,add(mul(u,p.x),mul(v,p.y)))
 const local=(p:V)=>pt(dot(sub(p,zero),u),dot(sub(p,zero),v))
 return {world,local,transform:'matrix('+[u.x,u.y,v.x,v.y,zero.x,zero.y].join(' ')+')'}
}
