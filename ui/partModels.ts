// Local reference models live in the drawing, beside photos. The engine
// solves with measured interfaces only. Calibration and unit conversion
// are baked into the vertex data once, in the part's moving coordinate frame.
import type {G,Scene,V} from './types'
import {pt,add,sub,rot,perp,angle,clamp,xy,len,rad,cos,sin} from './math'
import {axes,type HardwareMesh} from './hardwareMesh'
import {fromBase64,toBase64} from './bytes'
export type Mount='dropout'|'yoke'
export type ModelSide='drive'|'left'|'pair'|'whole'
export type PartModel={
 codec:'tri1',mount:Mount,side:ModelSide,vertices:number,faces:number,data:string,
 x:number,y:number,z:number,turn:number,flip:boolean,visible:boolean
}
export type Register={mount:Mount,side:ModelSide,plane:string,invert:boolean,reverse:boolean,scale:number,zero:V,depth:'inner'|'outer'|'mid',out:number,flip:boolean}
export const limitFaces=350_000
export const sideName=(s:ModelSide)=>s==='whole'?'Complete yoke':s==='pair'?'Mirrored pair':s==='left'?'Non-drive':'Drive'
export const modelName=(p:PartModel)=>(p.mount==='dropout'?'Dropout':'Yoke')+' · '+sideName(p.side)
const pair=(side:ModelSide)=>side==='whole'||side==='pair'
export function covers(part:PartModel,mount:Mount,left:boolean){
 return part.mount===mount&&(pair(part.side)||part.side===(left?'left':'drive'))
}
export function placeModel(prior:PartModel[]=[],next:PartModel){
 const models=prior.filter(p=>p.mount!==next.mount||(!pair(p.side)&&!pair(next.side)&&p.side!==next.side))
 models.push(next)
 if(models.reduce((sum,p)=>sum+p.faces,0)>limitFaces)throw Error('Simplify or remove a model. Retain up to 350,000 triangles across the drawing.')
 return models
}
export function modelDatum(scene:Scene,mount:Mount,left:boolean){
 const {s,doc}=scene,g=doc.design.g
 if(mount==='dropout'){
    const track=g.sliderModel!=='fixed'
    const a=track?g.sliderAxis:0
    const start=track?add(s.p.rear,rot(pt(g.sliderPosition+(g.sliderOffset||0),g.sliderLift),a)):s.p.rear
    return {start,a,z:g.hubWidth/2}
 }
 const id=left?'csL':'cs'
 return yokeDatum(g,left,s.p[id+'ReferenceA']||s.tubes[id].a)
}
export function yokeDatum(g:G,left:boolean,reference:V){
 const own=left&&g.yokeSplit
 if(own?g.leftYokeFixed:g.yokeFixed)return {start:pt(0,0),a:-(own?g.leftYokePitch:g.yokePitch),z:0}
 const axle=xy(reference)
 const a=angle(pt(-axle.x,-axle.y))+Math.asin(clamp(g.csShift/Math.max(1,len(axle)),-1,1))/rad
 return {start:pt(0,0),a,z:0}
}
export function modelSize(mesh:HardwareMesh,plane:string){
 const {z}=axes(mesh,plane)
 return mesh.max[z]-mesh.min[z]
}
export function depthFromModel(mesh:HardwareMesh,q:Pick<Register,'plane'|'depth'|'out'|'flip'|'scale'|'invert'>,v:number){
 const {z,sign}=axes(mesh,q.plane)
 const width=mesh.max[z]-mesh.min[z],mid=mesh.min[z]+width*.5
 const normal=sign*(q.invert?-1:1)*(q.flip?-1:1)
 const shift=q.depth==='mid'?0:q.depth==='inner'?width*.5:-width*.5
 return q.out+((v-mid)*normal+shift)*q.scale
}
export function packModel(scene:Scene,mesh:HardwareMesh,q:Register):PartModel{
 const {x,y,z}=axes(mesh,q.plane)
 const {start,a}=modelDatum(scene,q.mount,q.side==='left')
 const ref=q.mount==='dropout'?scene.s.p.rear:pt(0,0)
 const origin=sub(ref,start)
 const c=cos(a),s=sin(a)
 const forward=q.reverse?-q.scale:q.scale,up=q.invert?-q.scale:q.scale
 const dx=mesh.min[x]+q.zero.x,dy=q.invert?mesh.min[y]+q.zero.y:mesh.max[y]-q.zero.y
 const verts:number[]=[],indices:number[]=[]
 const used=new Map<string,number>()
 for(let i=0;i<mesh.xyz.length;i+=3){
    const u=(mesh.xyz[i+x]-dx)*forward+origin.x,v=(mesh.xyz[i+y]-dy)*up+origin.y
    const vx=Math.fround(u*c+v*s),vy=Math.fround(-u*s+v*c)
    const vz=Math.fround(depthFromModel(mesh,q,mesh.xyz[i+z])-q.out)
    if(!Number.isFinite(vx+vy+vz)||Math.max(Math.abs(vx),Math.abs(vy),Math.abs(vz))>2000)throw Error('Check the scale and origin. Hardware must fit within 2,000 mm of the datum.')
    const key=vx+','+vy+','+vz
    let j=used.get(key)
    if(j===undefined){
      j=verts.length/3;used.set(key,j);verts.push(vx,vy,vz)
    }
    indices.push(j)
 }
 const vertices=verts.length/3,faces=indices.length/3
 if(vertices<3||!faces||faces>200000)throw Error('Use a model with 1 to 200,000 faces.')
 const data=new Uint8Array(vertices*12+indices.length*(vertices<=65535?2:4))
 const xyz=new Float32Array(data.buffer,0,verts.length)
 xyz.set(verts)
 const view=vertices<=65535?new Uint16Array(data.buffer,xyz.byteLength):new Uint32Array(data.buffer,xyz.byteLength)
 const reverse=q.reverse!==q.flip
 for(let i=0;i<indices.length;i+=3){
   view[i]=indices[i];view[i+1]=indices[i+(reverse?2:1)];view[i+2]=indices[i+(reverse?1:2)]
 }
 return {codec:'tri1',mount:q.mount,side:q.side,vertices,faces,data:toBase64(data),x:0,y:0,z:q.out,turn:0,visible:true,flip:false}
}
export function unpackModel(p:PartModel){
 const data=fromBase64(p.data)
 const xyz=new Float32Array(data.buffer,0,p.vertices*3)
 const indices=p.vertices<=65535?new Uint16Array(data.buffer,xyz.byteLength):new Uint32Array(data.buffer,xyz.byteLength)
 if(indices.length!==p.faces*3)throw Error('Check the hardware model.')
 return {xyz,indices}
}
export type Placement={model:PartModel,start:V,angle:number,sign:number,left:boolean}
export function placement(scene:Scene,model:PartModel,left:boolean):Placement{
 return atDatum(modelDatum(scene,model.mount,left),model,left)
}
export function atDatum({a,start,z}:{a:number,start:V,z:number},model:PartModel,left:boolean):Placement{
 const side=left?-1:1
 return {model,start:add(start,rot(pt(model.x,model.y,(z+model.z)*side),a)),angle:a+model.turn,sign:side*(model.flip?-1:1),left}
}
export function placedModels(scene:Scene){
 if(scene.s.motion||!scene.doc.drawing.models?.length)return []
 const g=scene.doc.design.g
 const list:Placement[]=[]
 for(const model of scene.doc.drawing.models){
    if(!model.visible||model.mount==='yoke'&&!g.yoke)continue
    for(const left of [false,true]){
       if(!covers(model,model.mount,left))continue
       if(left&&(model.side==='whole'||model.mount==='yoke'&&g.yokeDs))continue
       list.push(placement(scene,model,left))
    }
 }
 return list
}
export function world(p:Placement,v:V){
 return add(p.start,rot(pt(v.x,v.y,v.z*p.sign),p.angle))
}
export function meshPoints(p:Placement){
 const {xyz,indices}=unpackModel(p.model)
 const c=cos(p.angle),s=sin(p.angle),o=p.start
 for(let i=0;i<xyz.length;i+=3){
   const x=xyz[i],y=xyz[i+1]
   xyz[i]=o.x+x*c-y*s
   xyz[i+1]=o.y+x*s+y*c
   xyz[i+2]=o.z+xyz[i+2]*p.sign
 }
 return {xyz,indices}
}
