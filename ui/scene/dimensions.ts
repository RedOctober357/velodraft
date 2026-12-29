import type {Chunk} from './render'
import {inside,type Anchor,type Cut,type Hit} from './inspection'
import {pt,sub,dist} from '../math'
import {csv} from '../output/csv'

export type SavedMeasure={id:string,label:string,hidden:boolean,a:Anchor,b:Anchor,dx:number,dy:number}
export const measureLimit=64
export const anchor=({part,face,b,c}:Hit):Anchor=>({part,face,b,c})

// Barycentric coordinates survive serialization and changes in camera, layer
// order or unrelated parts. A mesh rebuild may reorder the face array. Never
// promote the nearest remaining triangle to a previously selected surface.
export function location({face:f,b,c}:Anchor){
 const at=(i:number)=>f[i]*(1-b-c)+b*f[i+3]+c*f[i+6]
 return pt(at(0),at(1),at(2))
}
export function checkMeasures(marks:SavedMeasure[],parts:Chunk[],isolated:string,cut?:Cut){
 const index=new Map<string,Map<number,Anchor[]>>(),found=new Set<Anchor>(),available=new Set<string>()
 for(const {a,b} of marks)for(const pin of [a,b]){
   let rows=index.get(pin.part)
   if(!rows){rows=new Map();index.set(pin.part,rows)}
   const key=pin.face[0]
   rows.set(key,[...rows.get(key)??[],pin])
 }
 for(const {data,component} of parts){
   const key=component||'Model',rows=index.get(key)
   if(!rows)continue
   available.add(key)
   for(let i=0;i<data.length;i+=18){
     const pins=rows.get(data[i])
     if(pins)for(const pin of pins){
       if(!found.has(pin)&&pin.face.every((v,j)=>data[i+j+3*Math.floor(j/3)]===v))found.add(pin)
     }
   }
 }
 return marks.map(mark=>{
   const pins=[mark.a,mark.b],a=location(mark.a),b=location(mark.b)
   const status=pins.some(p=>!available.has(p.part))?'Part unavailable':
     pins.some(p=>!found.has(p))?'Recheck surface':
     isolated&&pins.some(p=>p.part!==isolated)?'Outside isolation':
     !inside(a,cut)||!inside(b,cut)?'Outside section':'Current'
   return {mark,a,b,status,length:dist(a,b),delta:sub(b,a)}
 })
}
export type Measurement=ReturnType<typeof checkMeasures>[number]
export function measureCsv(rows:Measurement[]){
 return csv({title:'3D measurements',columns:['Label','Surface A','Surface B','Current view','Saved length (mm)','Delta X (mm)','Delta Y (mm)','Delta Z (mm)','A X','A Y','A Z','B X','B Y','B Z'],
   rows:rows.map(({mark:m,a,b,status,length,delta:d})=>[m.label,m.a.part,m.b.part,status,length,d.x,d.y,d.z,a.x,a.y,a.z,b.x,b.y,b.z])})
}
