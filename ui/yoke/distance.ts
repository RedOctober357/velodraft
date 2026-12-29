// Clearance against a surface of revolution. Work in the yoke's neutral
// frame. A suspension pose changes the axle and BB axes, never the mesh.
import {pt,mid} from '../math'
import type {V} from '../types'
export type Band={key:string,title:string,kind:'tire'|'ring'|'arm',low:number,high:number,face:number,side:-1|1,outline?:number[][],note:string}
export type Near={gap:number,surface:V,target:V,limited:boolean}
export type Triangle=[V,V,V]
type Box={x:number,y:number,z:number,u:number,v:number,w:number}
type Tree=Box&{children?:Tree[],faces?:Triangle[]}

// A bound on surface sampling error for one pose, in mm. This is unrelated
// to the accuracy of the supplied part geometry or the motion samples.
export const tolerance=.025
const sq=(a:number)=>a*a
const hyp=(a:number,b:number)=>Math.sqrt(a*a+b*b)
const longest=(a:V,b:V)=>sq(a.x-b.x)+sq(a.y-b.y)+sq(a.z-b.z)
const faceZ=(b:Band)=>b.outline?.length?Math.min(...b.outline.map(p=>p[1])):b.face
const combined=(dr:number,dz:number)=>dr<=0||dz<=0?Math.max(dr,dz):hyp(dr,dz)
const aim=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))

// Matches the stay check: the tooth band and rotating arm occupy the space
// outboard of the inner face. Include both end walls and the step at a boot.
export function clearanceAt(b:Band,r:number,z:number,out?:number[]){
 if(b.kind==='tire'){
   const radius=(b.high-b.low)*.5,center=b.low+radius,d=hyp(r-center,z)
   if(out){out[0]=center+(d?(r-center)*radius/d:0);out[1]=d?z*radius/d:radius}
   return d-radius
 }
 z*=b.side
 const rows=b.outline
 if(!rows?.length){
   const radial=Math.max(b.low-r,r-b.high),lateral=b.face-z
   if(out){
      out[0]=aim(r,b.low,b.high)
      out[1]=Math.max(z,b.face)*b.side
      if(radial<=0&&lateral<=0){
        if(radial>lateral)out[0]=r-b.low<b.high-r?b.low:b.high
        else out[1]=b.face*b.side
      }
   }
   return combined(radial,lateral)
 }
 let x=b.low,y=Math.max(z,rows[0][1]),distance=sq(r-x)+sq(z-y)
 const end=Math.max(z,rows[rows.length-1][1]),d=sq(r-b.high)+sq(z-end)
 if(d<distance){x=b.high;y=end;distance=d}
 let inside=false
 for(let i=1;i<rows.length;i++){
   const a=rows[i-1],c=rows[i],dx=c[0]-a[0],dy=c[1]-a[1]
   const t=aim(((r-a[0])*dx+(z-a[1])*dy)/Math.max(dx*dx+dy*dy,1e-24),0,1)
   const u=a[0]+t*dx,v=a[1]+t*dy,dd=sq(u-r)+sq(v-z)
   if(dd<distance){x=u;y=v;distance=dd}
   if(r>=a[0]&&r<=c[0]&&dx>0&&z>=a[1]+(r-a[0])*dy/dx)inside=true
 }
 if(out){out[0]=x;out[1]=y*b.side}
 return Math.sqrt(distance)*(inside?-1:1)
}

export function meshTree(faces:Triangle[]):Tree{
 if(!faces.length)throw Error('No yoke faces are available for this check.')
 function build(list:Triangle[],depth:number):Tree{
   let x=Infinity,y=x,z=x,u=-x,v=u,w=u
   for(const t of list)for(const p of t){
     x=Math.min(x,p.x);y=Math.min(y,p.y);z=Math.min(z,p.z)
     u=Math.max(u,p.x);v=Math.max(v,p.y);w=Math.max(w,p.z)
   }
   if(!Number.isFinite(x+y+z+u+v+w))throw Error('Check the coordinates in the placed yoke.')
   const box:Tree={x,y,z,u,v,w}
   if(list.length<=10||depth>32){box.faces=list;return box}
   const k=u-x>=v-y&&u-x>=w-z?'x':v-y>=w-z?'y':'z'
   const threshold=1.5*(k==='x'?x+u:k==='y'?y+v:z+w)
   let low:Triangle[]=[],high:Triangle[]=[]
   for(const face of list)(face[0][k]+face[1][k]+face[2][k]<threshold?low:high).push(face)
   if(Math.min(low.length,high.length)<.15*list.length){
      low=list.slice(0,list.length>>1);high=list.slice(low.length)
   }
   box.children=[build(low,depth+1),build(high,depth+1)]
   return box
 }
 return build(faces,0)
}

// Lower bound for an entire triangle (or tree node). The radial and lateral
// intervals include every interior point. The signed distance to an outboard
// keep-out is nonincreasing with lateral position and 1-Lipschitz in radius.
function lower(b:Band,face:number,axis:V,x:number,y:number,z:number,u:number,v:number,w:number){
 const cx=axis.x,cy=axis.y
 const lo=hyp(Math.max(x-cx,cx-u,0),Math.max(y-cy,cy-v,0))
 const hi=hyp(Math.max(Math.abs(x-cx),Math.abs(u-cx)),Math.max(Math.abs(y-cy),Math.abs(v-cy)))
 if(b.kind==='tire'){
   const c=(b.low+b.high)*.5
   return hyp(Math.max(0,lo-c,c-hi),Math.max(0,z,-w))-(b.high-b.low)*.5
 }
 const radial=Math.max(b.low-hi,lo-b.high,(b.low-b.high)*.5)
 const maxZ=b.side>0?w:-z
 const d=combined(radial,face-maxZ)
 return b.outline?.length?Math.max(d,clearanceAt(b,(lo+hi)*.5,maxZ*b.side)-(hi-lo)*.5):d
}

// Search triangle interiors as well as their edges. Subdivide only when a
// region could improve the running minimum. Stop reporting a usable margin
// when the work cap is reached, rather than silently sampling a large mesh.
export function nearest(tree:Tree,b:Band,axis:V,budget=145000):Near{
 let gap=Infinity,surface=pt(0,0),limited=false
 const face=faceZ(b)
 function test(p:V){
   const r=hyp(p.x-axis.x,p.y-axis.y)
   const distance=clearanceAt(b,r,p.z)
   if(distance<gap){gap=distance;surface=p}
 }
 function region(a:V,c:V,d:V,depth:number){
   if(limited)return
   const bound=lower(b,face,axis,Math.min(a.x,c.x,d.x),Math.min(a.y,c.y,d.y),Math.min(a.z,c.z,d.z),
     Math.max(a.x,c.x,d.x),Math.max(a.y,c.y,d.y),Math.max(a.z,c.z,d.z))
   if(bound>=gap-tolerance)return
   if(--budget<0||depth>=65){limited=true;return}
   const ac=longest(a,c),cd=longest(c,d),da=longest(d,a)
   const x=ac>=cd&&ac>=da?a:cd>=da?c:d
   const y=x===a?c:x===c?d:a,t=x===a?d:x===c?a:c
   const m=mid(x,y)
   test(m)
   if(bound>=gap-tolerance)return
   region(x,m,t,depth+1)
   region(m,y,t,depth+1)
 }
 const bound=(q:Tree)=>lower(b,face,axis,q.x,q.y,q.z,q.u,q.v,q.w)
 function walk(q:Tree){
   if(limited)return
   if(q.children){
     let [a,c]=q.children
     if(bound(c)<bound(a))[a,c]=[c,a]
     if(bound(a)<gap-tolerance)walk(a)
     if(bound(c)<gap-tolerance)walk(c)
   }else if(q.faces){
     for(const f of q.faces){test(f[0]);test(f[1]);test(f[2])}
     for(const f of q.faces)region(f[0],f[1],f[2],0)
   }
 }
 walk(tree)
 const r=hyp(surface.x-axis.x,surface.y-axis.y),aimAt:number[]=[]
 clearanceAt(b,r,surface.z,aimAt)
 const target=pt(axis.x+aimAt[0]*(r?(surface.x-axis.x)/r:1),axis.y+aimAt[0]*(r?(surface.y-axis.y)/r:0),aimAt[1])
 return {gap,surface,target,limited}
}
