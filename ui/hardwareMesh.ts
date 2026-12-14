import type {Photo} from './Decal'

import type {V} from './types'
export type Surface={a:V,b:V,out:V,diameter:number,arc:number,inward:boolean,partial:boolean,count:number}
export type HardwareMesh={name:string,xyz:Float64Array,min:number[],max:number[],surfaces?:Surface[],skipped?:boolean}
const maxTriangles=200000,maxSize=16*1024*1024
const malformed=()=>Error('Check the mesh. Export a triangulated STL or OBJ with finite vertex coordinates.')
const tooLarge=()=>Error('Use a mesh up to 16 MB and 200,000 triangles. Simplify small details first.')

// Local geometry only. No materials, external resources or scene commands.
export function parseHardwareMesh(name:string,data:ArrayBuffer):HardwareMesh{
 if(data.byteLength>maxSize)throw tooLarge()
 const obj=/\.obj$/i.test(name),bytes=new DataView(data)
 const count=bytes.byteLength>=84?bytes.getUint32(80,true):0
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
 let xyz:Float64Array
 if(!obj&&count>0&&84+count*50===bytes.byteLength){
   if(count>maxTriangles)throw tooLarge()
   xyz=new Float64Array(count*9)
   for(let t=0;t<count;t++)for(let j=0;j<9;j++)xyz[t*9+j]=bytes.getFloat32(96+t*50+j*4,true)
 }else{
   if(!obj&&!/^\s*solid\b/i.test(new TextDecoder().decode(data.slice(0,120))))throw malformed()
   const raw=new TextDecoder().decode(data)
   if(raw.includes('\0'))throw malformed()
   const vertices:number[]=[],tri:number[]=[]
   let facet=-1,ended=false
   const numeric=(v:string)=>/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v)?Number(v):NaN
   let start=0
   while(start<raw.length){
     let end=raw.indexOf('\n',start)
     if(end<0)end=raw.length
     if(end-start>16384)throw malformed()
     const line=raw.slice(start,end).split('#',1)[0].trim()
     start=end+1
     if(!line)continue
     const [cmd,...fields]=line.split(/\s+/),key=cmd.toLowerCase()
     if(obj){
       if(key==='v'){
         if(vertices.length>=maxTriangles*9)throw tooLarge()
         if(fields.length<3)throw malformed()
         vertices.push(...fields.slice(0,3).map(numeric))
       }else if(key==='f'){
         if(fields.length!==3&&fields.length!==4)throw Error('Export the OBJ with triangular or quad faces.')
         const ids=fields.map(v=>{
           const index=v.split('/',1)[0],n=Number(index)
           const i=n<0?vertices.length/3+n:n-1
           if(!/^[+-]?\d+$/.test(index)||!Number.isInteger(i)||i<0||3*i>=vertices.length)throw malformed()
           return i*3
         })
         for(const j of ids.length===3?ids:[...ids.slice(0,3),ids[0],ids[2],ids[3]])tri.push(vertices[j],vertices[j+1],vertices[j+2])
       }
     }else if(key==='facet'){
       if(facet!==-1)throw malformed()
       facet=tri.length;ended=false
     }else if(key==='vertex'){
       if(facet<0||fields.length!==3)throw malformed()
       tri.push(...fields.map(numeric))
     }else if(key==='endfacet'){
       if(facet<0||tri.length!==facet+9)throw malformed()
       facet=-1
     }else if(key==='endsolid')ended=true
     else if(!['solid','outer','endloop'].includes(key))throw malformed()
     if(tri.length>maxTriangles*9)throw tooLarge()
   }
   if(!tri.length||facet!==-1||(!obj&&!ended))throw malformed()
   xyz=new Float64Array(tri)
 }
 for(let j=0;j<xyz.length;j++){
    const n=xyz[j],k=j%3
    if(!Number.isFinite(n)||Math.abs(n)>1e9)throw malformed()
    min[k]=Math.min(min[k],n);max[k]=Math.max(max[k],n)
 }
 if(min.filter((v,i)=>max[i]-v>1e-8).length<2)throw malformed()
 return {name,xyz,min,max}
}
export async function readHardwareMesh(file:File){
 if(file.size>maxSize)throw tooLarge()
 return parseHardwareMesh(file.name,await file.arrayBuffer())
}

export const planeOptions=['XY','XZ','YZ','YX','ZX','ZY'].map(k=>[k,k[0]+' right · '+k[1]+' up'] as const)
export function axes(mesh:HardwareMesh,plane:string){
 const x='XYZ'.indexOf(plane[0]),y='XYZ'.indexOf(plane[1])
 if(x<0||y<0||x===y)throw malformed()
 const z=3-x-y,sign=(x+1)%3===y?1:-1
 return {x,y,z,sign,w:mesh.max[x]-mesh.min[x],h:mesh.max[y]-mesh.min[y]}
}
export function bestPlane(mesh:HardwareMesh){
 let best='',area=0
 for(const [p] of planeOptions){
    const {w,h}=axes(mesh,p)
    if(w*h>area){best=p;area=w*h}
 }
 return best
}

// Orthographic, no perspective. Units are deliberately not assumed.
// The bounding box is the model envelope, excluding screen margins.
export function meshProjection(mesh:HardwareMesh,plane:string,invert=false){
 const {x,y,z,sign,w,h}=axes(mesh,plane)
 if(Math.min(w,h)<1e-8||Math.max(w/h,h/w)>100)throw Error('That view is edge-on. Choose a different pair of axes.')
 const scale=1440/Math.max(w,h)
 const width=Math.ceil(w*scale),height=Math.ceil(h*scale)
 const pixels=new Uint8ClampedArray(width*height*4)
 const depth=new Float64Array(width*height).fill(-Infinity)
 const {xyz,min,max}=mesh
 const px=(i:number)=>(xyz[i+x]-min[x])*width/w
 const py=(i:number)=>(invert?xyz[i+y]-min[y]:max[y]-xyz[i+y])*height/h
 const pz=(i:number)=>(xyz[i+z]-min[z])*scale*sign*(invert?-1:1)
 let budget=85000000,visible=false
 for(let i=0;i<xyz.length;i+=9){
   const ax=px(i),ay=py(i),az=pz(i),bx=px(i+3),by=py(i+3),bz=pz(i+3),cx=px(i+6),cy=py(i+6),cz=pz(i+6)
   const dx=bx-ax,dy=by-ay,dz=bz-az,ex=cx-ax,ey=cy-ay,ez=cz-az
   const det=dx*ey-dy*ex
   if(Math.abs(det)<1e-9)continue
   const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(width,Math.ceil(Math.max(ax,bx,cx)))
   const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(height,Math.ceil(Math.max(ay,by,cy)))
   budget-=(x1-x0)*(y1-y0)
   if(budget<0)throw Error('Choose a simpler mesh or export a flat side view.')
   const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez
   const light=Math.max(0,(-.37*nx-.58*ny+.72*det)*Math.sign(det)/Math.hypot(nx,ny,det))
   const tone=Math.round(73+light*144)
   for(let row=y0;row<y1;row++)for(let col=x0;col<x1;col++){
     const u=col+.5-ax,v=row+.5-ay,b=(u*ey-v*ex)/det,c=(v*dx-u*dy)/det
     if(b< -1e-8||c< -1e-8||b+c>1+1e-8)continue
     const index=row*width+col,d=az+b*dz+c*ez
     if(d<depth[index])continue
     depth[index]=d;visible=true
     const j=index*4
     pixels[j]=tone-24;pixels[j+1]=tone;pixels[j+2]=tone+20;pixels[j+3]=255
   }
 }
 if(!visible)throw Error('No visible faces. Choose a different pair of axes.')
 return {pixels,width,height,w,h}
}
export function meshPicture(mesh:HardwareMesh,plane:string,invert:boolean):Photo{
 const {pixels,width,height,w,h}=meshProjection(mesh,plane,invert)
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 const ctx=canvas.getContext('2d')
 if(!ctx)throw Error('Unable to draw this mesh.')
 ctx.putImageData(new ImageData(pixels,width,height),0,0)
 const output=document.createElement('canvas')
 for(const factor of [1,.8,.6,.45,.3]){
    output.width=Math.max(1,Math.round(width*factor));output.height=Math.max(1,Math.round(height*factor))
    output.getContext('2d')!.drawImage(canvas,0,0,output.width,output.height)
    const png=output.toDataURL('image/png').split(',')[1]
    if(png&&png.length<=1048576)return {name:mesh.name,png,view:[0,0,w,h]}
 }
 throw tooLarge()
}
