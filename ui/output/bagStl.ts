import earcut from 'earcut'
import {profileMesh} from '../bags/profileMesh'
import type {V} from '../types'
import {sub,mid,unit,dot,dist,pt} from '../math'
import {alongEdge,bagCad,panelWorld,type BagShape} from './bagShape'
const cross=(a:V,b:V)=>pt(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
const invalid=()=>Error('STL could not close this panel. Check very short edges, tight corners or crossing curves.')

// Bound the chord error on both shoulders of every curve. Looking at a
// midpoint alone misses the change in curvature on S-shaped edges.
export function facetPanel(body:BagShape){
 const out:V[]=[]
 const tol=Math.min(.025,body.area/body.perimeter*.0004)
 const push=(p:V)=>{
   if(out.length>=24000)throw Error('Too many facets. Simplify the profile or save STEP.')
   if(!out.length||dist(out.at(-1)!,p)>1e-7)out.push(p)
 }
 const cubic=(a:V,b:V,c:V,d:V,depth:number)=>{
   const err=Math.max(dist(mid(a,d,1/3),b),dist(mid(a,d,2/3),c))
   if(err<tol){push(a);return}
   if(depth>18)throw invalid()
   const ab=mid(a,b),bc=mid(b,c),cd=mid(c,d)
   const left=mid(ab,bc),right=mid(bc,cd),middle=mid(left,right)
   cubic(a,ab,left,middle,depth+1)
   cubic(middle,right,cd,d,depth+1)
 }
 for(const s of body.path){
   if(s.kind==='line')push(s.a)
   else if(s.kind==='curve')cubic(s.a,s.c1!,s.c2!,s.b,0)
   else{
     const step=2*Math.acos(Math.max(-1,1-tol/s.radius!))
     const n=Math.max(2,Math.ceil(Math.abs(s.sweep!)/step))
     for(let i=0;i<n;i++)push(alongEdge(s,i/n))
   }
 }
 const clean=out.filter((p,i)=>{
   const a=sub(p,out[(i+out.length-1)%out.length]),b=sub(out[(i+1)%out.length],p)
   return Math.abs(a.x*b.y-b.x*a.y)>1e-11||dot(a,b)<0
 })
 if(clean.length<3)throw invalid()
 const orientation=clean.reduce((x,p,i)=>x+cross(p,clean[(i+1)%clean.length]).z,0)
 return orientation>0?clean:clean.reverse()
}
// Verify the actual float32 bytes, not only the source triangles. Every
// nonzero edge must occur once in each direction and each shell must have
// the expected positive signed volume.
export function verifyBagStl(bytes:Uint8Array,body:BagShape){
 if(bytes.length<84)throw invalid()
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const count=data.getUint32(80,true),per=count/body.poses.length
 if(bytes.length!==84+50*count||!Number.isInteger(per)||!per)throw invalid()
 const seen=new Map<string,number>()
 const edges=new Map<number,number>()
 const max=3*count+1
 const read=(at:number)=>{
   const p=pt(data.getFloat32(at,true),data.getFloat32(at+4,true),data.getFloat32(at+8,true))
   if(!Number.isFinite(p.x+p.y+p.z))throw invalid()
   const key=[p.x,p.y,p.z].join(',')
   if(!seen.has(key))seen.set(key,seen.size)
   return {id:seen.get(key)!,p}
 }
 const edge=(i:number,j:number)=>{
   const key=Math.min(i,j)*max+Math.max(i,j),direction=i<j?1:-1,prior=edges.get(key)
   if(i===j||prior!==undefined&&prior!==-direction)throw invalid()
   edges.set(key,prior===undefined?direction:0)
 }
 let v=0
 for(let j=0;j<count;j++){
   const at=84+50*j+12,a=read(at),b=read(at+12),c=read(at+24)
   edge(a.id,b.id);edge(b.id,c.id);edge(c.id,a.id)
   const n=cross(sub(b.p,a.p),sub(c.p,a.p))
   if(dot(n,n)===0)throw invalid()
   v+=dot(a.p,n)/6
   if((j+1)%per===0){
     const expected=body.volume??body.area*body.width
     if(Math.abs(v-expected)>.01+expected*.001)throw invalid()
     v=0
   }
 }
 for(const value of edges.values())if(value!==0)throw invalid()
}
export function bagStl(body:BagShape){
 const loop=facetPanel(body)
 const cap=earcut(loop.flatMap(p=>[p.x,p.y]))
 if(cap.length!==(loop.length-2)*3)throw invalid()
 const rows=body.sideProfile
 const triangles:V[]=[]
 if(rows){
   const {map,triangle}=profileMesh(body.width,body.bounds.bottom,body.bounds.top,rows)
   const level=(z:number)=>loop.map(v=>pt(v.x,v.y,z))
   const low=level(-body.width/2),high=level(body.width/2)
   const emit=(a:V,b:V,c:V)=>{
     if(triangles.length>1200000)throw Error('Too many faces. Simplify the side profile or save STEP.')
     triangles.push(a,b,c)
   }
   for(let i=0;i<cap.length;i+=3){
     const a=cap[i],b=cap[i+1],c=cap[i+2]
     triangle(low[a],low[c],low[b],emit)
     triangle(high[a],high[b],high[c],emit)
   }
   // The gusset is planar along each straight outline segment. Split it
   // at the identical levels as its adjacent faces, without diagonal
   // intersections that can introduce needles in thin, shallow segments.
   for(let i=0;i<loop.length;i++){
     const j=(i+1)%loop.length
     const [a,b]=loop[i].y<loop[j].y?[loop[i],loop[j]]:[loop[j],loop[i]]
     const chain=[a]
     for(const s of rows.slice(1,-1)){
       const y=body.bounds.bottom+body.bounds.h*s.level
       if(y>a.y+1e-8&&y<b.y-1e-8)chain.push(pt(a.x+(b.x-a.x)*((y-a.y)/(b.y-a.y)),y))
     }
     chain.push(b)
     if(a!==loop[i])chain.reverse()
     const edge=(v:V,side:number)=>{
       const station=rows.find(s=>Math.abs(body.bounds.bottom+body.bounds.h*s.level-v.y)<1e-8)
       return map(pt(v.x,station?body.bounds.bottom+body.bounds.h*station.level:v.y,side*body.width/2))
     }
     for(let k=1;k<chain.length;k++){
       const la=edge(chain[k-1],-1),lb=edge(chain[k],-1),ha=edge(chain[k-1],1),hb=edge(chain[k],1)
       emit(la,lb,hb);emit(la,hb,ha)
     }
   }
 }
 const count=body.poses.length*(rows?triangles.length/3:(cap.length/3+loop.length)*2)
 const bytes=new Uint8Array(84+50*count),file=new DataView(bytes.buffer)
 bytes.set(new TextEncoder().encode('Velodraft | Finished bag envelope | millimeters'))
 file.setUint32(80,count,true)
 let offset=84
 const write=(p:V)=>{
   for(const value of [p.x,p.y,p.z]){file.setFloat32(offset,value,true);offset+=4}
 }
 for(const pose of body.poses){
   const reversed=dot(cross(pose.u,pose.v),pose.n)<0
   const put=(a:V,b:V,c:V)=>{
     if(reversed)[b,c]=[c,b]
     write(unit(cross(sub(b,a),sub(c,a))))
     write(a);write(b);write(c)
     offset+=2
   }
   if(rows){
     const at=(p:V)=>bagCad(panelWorld(pose,p,p.z))
     for(let i=0;i<triangles.length;i+=3)put(at(triangles[i]),at(triangles[i+1]),at(triangles[i+2]))
     continue
   }
   const layer=(d:number)=>loop.map(v=>bagCad(panelWorld(pose,v,d)))
   const low=layer(-body.width/2),high=layer(body.width/2)
   for(let i=0;i<cap.length;i+=3){
     const a=cap[i],b=cap[i+1],c=cap[i+2]
     put(low[a],low[c],low[b])
     put(high[a],high[b],high[c])
   }
   for(let i=0;i<loop.length;i++){
     const j=(i+1)%loop.length
     put(low[i],low[j],high[j]);put(low[i],high[j],high[i])
   }
 }
 verifyBagStl(bytes,body)
 return bytes
}
