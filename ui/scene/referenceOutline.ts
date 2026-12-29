import type {V} from '../types'
import {pt,linePath,cos,sin} from '../math'
import {unpackModel,type PartModel} from '../partModels'

// Orthographic display only. Rasterize the union of projected facets into
// rows, then walk and simplify closed boundaries, including bolt holes.
// These polylines must never be used as a tool path or a contact surface.
const memo=new WeakMap<PartModel,string>()
const rings=new WeakMap<PartModel,V[][]>()
export function modelRings(model:PartModel){modelOutline(model);return rings.get(model)??[]}
export function modelOutline(model:PartModel){
 const prior=memo.get(model)
 if(prior!==undefined)return prior
 const contours:V[][]=[]
 const outline=build(unpackModel(model),contours)
 if(outline)rings.set(model,contours)
 memo.set(model,outline)
 return outline
}
// Top projections need the part's installed pitch before we discard Y.
// Placement and handedness stay in the SVG transform so a mirrored pair
// can share the same silhouette.
const topMemo=new WeakMap<PartModel,{angle:number,outline:string}>()
export function modelPlan(model:PartModel,angle:number){
 const prior=topMemo.get(model)
 if(prior?.angle===angle)return prior.outline
 const data=unpackModel(model),{xyz}=data,c=cos(angle),s=sin(angle)
 for(let i=0;i<xyz.length;i+=3){
    xyz[i]=xyz[i]*c-xyz[i+1]*s
    xyz[i+1]=-xyz[i+2]
 }
 const outline=build(data)
 topMemo.set(model,{angle,outline})
 return outline
}
function build({xyz,indices}:ReturnType<typeof unpackModel>,loops?:V[][]){
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
 for(let i=0;i<xyz.length;i+=3){
   x0=Math.min(x0,xyz[i]);x1=Math.max(x1,xyz[i])
   y0=Math.min(y0,xyz[i+1]);y1=Math.max(y1,xyz[i+1])
 }
 if(!(x1>x0&&y1>y0))return ''
 const scale=1024/Math.max(x1-x0,y1-y0)
 const w=Math.ceil((x1-x0)*scale)+4,h=Math.ceil((y1-y0)*scale)+4
 const grid=new Uint8Array(w*h)
 const px=(id:number)=>(xyz[id*3]-x0)*scale+2
 const py=(id:number)=>(xyz[id*3+1]-y0)*scale+2
 let budget=6000000
 for(let i=0;i<indices.length;i+=3){
    let a=indices[i],b=indices[i+1],c=indices[i+2]
    if(py(a)>py(b))[a,b]=[b,a]
    if(py(b)>py(c))[b,c]=[c,b]
    if(py(a)>py(b))[a,b]=[b,a]
    const ax=px(a),ay=py(a),bx=px(b),by=py(b),cx=px(c),cy=py(c)
    const start=Math.ceil(ay-.5),end=Math.ceil(cy-.5)
    if(start===end)continue
    if((budget-=end-start)<0)return ''
    for(let j=start;j<end;j++){
       const y=j+.5
       const f=ax+(cx-ax)*(y-ay)/(cy-ay)
       const g=y<by?ax+(bx-ax)*(y-ay)/(by-ay):bx+(cx-bx)*(y-by)/(cy-by)
       grid.fill(1,j*w+Math.ceil(Math.min(f,g)-.5),j*w+Math.ceil(Math.max(f,g)-.5))
    }
 }
 const links=new Map<number,number[]>()
 const edge=(a:number,b:number)=>{
    const rows=links.get(a)
    if(!rows)links.set(a,[b])
    else rows.push(b)
 }
 for(let i=w;i<grid.length-w;i++){
    if(!grid[i])continue
    if(!grid[i-w])edge(i,i+1)
    if(!grid[i+1])edge(i+1,i+1+w)
    if(!grid[i+w])edge(i+1+w,i+w)
    if(!grid[i-1])edge(i+w,i)
    if(links.size>90000)return ''
 }
 const paths:string[]=[]
 let total=0
 const all=Array.from(links.keys())
 for(const first of all){
    if(!links.has(first))continue
    const line:V[]=[]
    let cur=first,area=0
    do{
       const sides=links.get(cur),next=sides?.pop()
       if(!sides||next===undefined)return ''
       if(!sides.length)links.delete(cur)
       const x=cur%w,y=Math.floor(cur/w)
       area+=x*Math.floor(next/w)-y*(next%w)
       line.push(pt(x,y));cur=next
    }while(cur!==first)
    if(line.length<5||Math.abs(area)<6)continue
    line.push(line[0])
    const keep=new Set<number>([0])
    const stack=[[0,line.length-1]]
    while(stack.length){
       const [a,b]=stack.pop()!
       if(b<=a+1)continue
       if((budget-=b-a)<0)return ''
       const dx=line[b].x-line[a].x,dy=line[b].y-line[a].y,size=dx*dx+dy*dy
       let at=-1,best=.88
       for(let i=a+1;i<b;i++){
          const x=line[i].x-line[a].x,y=line[i].y-line[a].y
          const t=size?Math.min(1,Math.max(0,(dx*x+dy*y)/size)):0
          const d=(x-t*dx)**2+(y-t*dy)**2
          if(d>best){at=i;best=d}
       }
       if(at!==-1){keep.add(at);stack.push([a,at],[at,b])}
    }
    if(keep.size>=3){
       const pts=Array.from(keep).sort((a,b)=>a-b).map(i=>pt((line[i].x-2)/scale+x0,(line[i].y-2)/scale+y0))
       loops?.push(pts)
       paths.push(linePath(pts,true))
       if((total+=pts.length)>20000)return ''
    }
 }
 return paths.join('')
}
