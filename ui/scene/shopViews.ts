// Optional, PC-local reference drawings. No SVG, file names or scripts in
// the pack. Only the part ID and selected fitting belong in a saved project.
import type {Doc,V} from '../types'
import type {RearPart} from '../rearPartsData'
import {pt} from '../math'

type Paths=V[][]
export type Drawing={layers:Paths[],lift:number,bare:boolean}
type Sides={drive:Drawing,brake:Drawing}
type Entry={options:Map<string,Sides>,side?:Paths,top?:Paths}
let library=new Map<string,Entry>()

export function installViews(data:unknown){
 library=new Map()
 if(!data||typeof data!=='object')return
 const pack=data as {version?:number,parts?:Record<string,unknown>,outlines?:unknown[]}
 if(pack.version!==1||!Array.isArray(pack.outlines)||pack.outlines.length>7500||
     !pack.parts||typeof pack.parts!=='object'||Array.isArray(pack.parts))return
 let count=0
 const paths=pack.outlines.map(list=>{
   if(!Array.isArray(list)||list.length>512)return
   let total=0
   const lines:Paths=[]
   for(const line of list){
     if(!Array.isArray(line)||line.length<4||line.length>4000||line.length%2||
         (total+=line.length)>16000||(count+=line.length)>1200000)return
     const points:V[]=[]
     for(let i=0;i<line.length;i+=2){
       const x=line[i],y=line[i+1]
       if(!Number.isInteger(x)||!Number.isInteger(y)||Math.abs(x)>50000||Math.abs(y)>50000)return
       points.push(pt(x/100,y/100))
     }
     lines.push(points)
   }
   return lines
 })
 const get=(i:unknown)=>typeof i==='number'&&Number.isInteger(i)?paths[i]:undefined
 const drawings=(raw:unknown,lift:number):Drawing|undefined=>{
   if(!Array.isArray(raw)||raw.length!==8||raw.some(i=>i!==-1&&!get(i)))return
   const layers=raw.map(i=>get(i)||[])
   if(!layers[0].some(p=>p.length>=3))return
   return {layers,lift,bare:false}
 }
 let n=0
 for(const [id,item] of Object.entries(pack.parts)){
   if(!item||typeof item!=='object'||id.length>64||library.size>=1500)continue
   const {views,side,top}=item as Record<string,unknown>
   const options=new Map<string,Sides>()
   if(views&&typeof views==='object'){
     for(const [key,v] of Object.entries(views)){
       if(++n>6000)return
       if(!v||typeof v!=='object'||key.length>96)continue
       const {d,b,lift}=v
       if(!Number.isFinite(lift)||Math.abs(lift)>250)continue
       const drive=drawings(d,lift),brake=drawings(b,lift)
       if(drive&&brake)options.set(key,{drive,brake})
     }
   }
   if(options.size||get(side)?.length&&get(top)?.length)library.set(id,{options,side:get(side),top:get(top)})
 }
}
// An even/odd contour may contain windows and islands. Split at each
// island so the mesh and the drawing preserve the same open areas.
const regions=new WeakMap<Paths,{outer:V[],holes:V[][]}[]>()
function inside(p:V,path:V[]){
 let hit=false
 for(let i=0,j=path.length-1;i<path.length;j=i++){
   const a=path[i],b=path[j]
   if((a.y>p.y)!==(b.y>p.y)&&p.x<a.x+(b.x-a.x)*(p.y-a.y)/(b.y-a.y))hit=!hit
 }
 return hit
}
export function filledRegions(list:Paths){
 const cache=regions.get(list)
 if(cache)return cache
 const sorted=list.map(path=>({
    path,area:Math.abs(path.reduce((sum,p,i)=>{
       const q=path[(i+1)%path.length]
       return sum+p.x*q.y-q.x*p.y
    },0))
 })).filter(r=>r.area>.002).sort((a,b)=>b.area-a.area)
 const faces:{outer:V[],holes:V[][]}[]=[]
 const owner:number[]=[]
 for(const [i,{path}] of sorted.entries()){
   let parent=-1
   for(let j=i-1;j>=0;j--){
     if(inside(path[0],sorted[j].path)){parent=j;break}
   }
   if(parent>=0&&owner[parent]>=0){
     faces[owner[parent]].holes.push(path)
     owner.push(-1)
   }else{
     owner.push(faces.length)
     faces.push({outer:path,holes:[]})
   }
 }
 regions.set(list,faces)
 return faces
}
export function shopYoke(part:RearPart){
 const entry=library.get(part.id)
 if(entry?.side&&entry?.top)return {side:entry.side,top:entry.top}
}
export function shopView(doc:Doc,part:RearPart,left=false):Drawing|undefined{
 const entry=library.get(part.id)
 if(!entry?.options.size)return
 const c=doc.hardware.choices
 const key=c?.insert||c?.fitting||part.fitting
 const side=left?'brake':'drive'
 const match=entry.options.get(key||'standard')
 if(match)return match[side]
 // Never illustrate one insert with a different part's outline.
 const first=entry.options.values().next().value
 if(!key&&first)return {...first[side],layers:first[side].layers.slice(0,2),bare:true}
}
