import {meshPoints,Placement,placedModels,type Mount} from '../partModels'
import {RGB,Shell,color} from './model'
import type {Scene} from '../types'
import type {Chunk} from './render'

// Indexed models expand once per pose for WebGL and the software fallback.
// Use a typed buffer directly, keeping large meshes out of Shell's JS arrays.
const buffers=new WeakMap<Placement['model'],Map<boolean,{key:string,data:Float32Array}>>()
export function referenceChunk(p:Placement,tone=color.steel):Chunk{
 const {start,angle,sign,model,left}=p
 const key=[start.x,start.y,start.z,angle,sign].join(':')
 let cache=buffers.get(model)
 if(!cache){cache=new Map();buffers.set(model,cache)}
 const prior=cache.get(left)
 const ink=RGB(tone),shift={x:0,y:0,z:0}
 if(prior?.key===key)return {data:prior.data,shift,ink}
 const {xyz,indices}=meshPoints(p)
 const data=new Float32Array(indices.length*6)
 let d=0
 for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+(sign<0?2:1)]*3,c=indices[i+(sign<0?1:2)]*3
    const u=xyz[b]-xyz[a],v=xyz[b+1]-xyz[a+1],w=xyz[b+2]-xyz[a+2]
    const x=xyz[c]-xyz[a],y=xyz[c+1]-xyz[a+1],z=xyz[c+2]-xyz[a+2]
    const nx=v*z-w*y,ny=w*x-u*z,nz=u*y-v*x
    const norm=Math.hypot(nx,ny,nz)
    if(!(norm>1e-12))continue
    for(const j of [a,b,c]){
       data[d++]=xyz[j];data[d++]=xyz[j+1];data[d++]=xyz[j+2]
       data[d++]=nx/norm;data[d++]=ny/norm;data[d++]=nz/norm
    }
 }
 const output=d===data.length?data:data.subarray(0,d)
 cache.set(left,{key,data:output})
 return {data:output,shift,ink}
}
export function referenceAt(scene:Scene,id:string,end:string){
 if(!/^(cs|ss)L?$/.test(id)||end==='whole'||end==='B'&&id.startsWith('ss'))return
 const left=id.endsWith('L')
 if(end==='B'&&left&&scene.doc.design.g.yokeDs)return
 return placedModels(scene).find(p=>p.model.mount===(end==='A'?'dropout':'yoke')&&(p.left===left||p.model.side==='whole'))
}
export function references(mesh:Shell,scene:Scene,on=true){
 const models=on?placedModels(scene):[]
 for(const [i,p] of models.entries()){
    mesh.part('Custom hardware / '+(p.model.mount==='yoke'?'Yoke':'Dropout')+' '+(i+1)+(p.model.side==='whole'?'':p.left?' · Non-drive':' · Drive'))
    mesh.surface(referenceChunk(p))
 }
 return (mount:Mount,suffix:string)=>models.some(p=>p.model.mount===mount&&(p.left===!!suffix||p.model.side==='whole'))
}
