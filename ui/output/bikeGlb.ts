// glTF uses metres, Y up. With the BB at the origin this is the native
// drawing basis. SolidCraft maps it to millimetres, X forward, Y left, Z up.
import type {V} from '../types'
import type {Chunk} from '../scene/render'
import {paintTransfer} from './paintTransfer'
import {fromBase64} from '../bytes'

type Node={name:string,mesh?:number,children?:number[]}
type Primitive={attributes:{POSITION:number,NORMAL:number,TEXCOORD_0?:number},material:number}
type Mesh={name:string,primitives:Primitive[]}
type Material={name:string,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:number[],baseColorTexture?:{index:number},metallicFactor:number,roughnessFactor:number}}
type Accessor={bufferView:number,componentType:number,count:number,type:string,min?:number[],max?:number[]}

const linear=(x:number)=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4
const hex=(x:number)=>Math.round(x*255).toString(16).padStart(2,'0')

export function bikeGlb(input:Chunk[],bb:V,nativeImages=false){
 const images:{mimeType:string,bufferView:number}[]=[],textures:{source:number}[]=[]
 const materials:Material[]=[],nodes:Node[]=[{name:'Velodraft',children:[]}],meshes:Mesh[]=[]
 const colours=new Map<string,number>(),parents=new Map<string,number>(),byName=new Map<string,Mesh>()
 const accessors:Accessor[]=[],binary:(Float32Array|Uint8Array)[]=[]
 const bufferViews:{buffer:number,byteOffset:number,byteLength:number,target?:number}[]=[]
 let length=0,triangles=0,graphics=0
 function appearance(ink:number[]){
   if(ink.length!==3||!ink.every(v=>v>=0&&v<=1))throw Error('Check the selected component colours.')
   const name='#'+ink.map(hex).join('')
   let index=colours.get(name)
   if(index!=null)return index
   index=materials.push({name,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[...ink.map(linear),1],metallicFactor:.12,roughnessFactor:.57}})-1
   colours.set(name,index)
   return index
 }
 // The stand-alone bag export carries a real, embedded PNG for viewers
 // that support textures. The SolidCraft path retains sampled materials.
 function painted(art:NonNullable<Chunk['art']>,ink:number[]){
    const {width,height,pixels}=art.texture
    const canvas=document.createElement('canvas')
    canvas.width=width;canvas.height=height
    const ctx=canvas.getContext('2d')
    if(!ctx)throw Error('Could not prepare the print texture.')
    const image=ctx.createImageData(width,height)
    for(let i=0;i<pixels.length;i+=4){
       const a=pixels[i+3]/255
       for(let j=0;j<3;j++)image.data[i+j]=a*pixels[i+j]+(1-a)*ink[j]*255
       image.data[i+3]=255
    }
    ctx.putImageData(image,0,0)
    const png=fromBase64(canvas.toDataURL('image/png').split(',')[1])
    const block=new Uint8Array(Math.ceil(png.length/4)*4);block.set(png)
    binary.push(block)
    const bufferView=bufferViews.push({buffer:0,byteOffset:length,byteLength:png.length})-1
    length+=block.byteLength
    const source=images.push({mimeType:'image/png',bufferView})-1
    const index=textures.push({source})-1
    graphics++
    return materials.push({name:'Fabric '+(index+1),doubleSided:true,pbrMetallicRoughness:{
        baseColorFactor:[1,1,1,1],baseColorTexture:{index},metallicFactor:0,roughnessFactor:.84}})-1
 }
 function part(path:string){
   const existing=byName.get(path)
   if(existing)return existing
   const [group,name]=path.includes(' / ')?path.split(' / ',2):['Other',path]
   let parent=parents.get(group)
   if(parent==null){
     parent=nodes.push({name:group,children:[]})-1
     nodes[0].children!.push(parent)
     parents.set(group,parent)
   }
   const mesh:Mesh={name,primitives:[]}
   const leaf=nodes.push({name,mesh:meshes.push(mesh)-1})-1
   nodes[parent].children!.push(leaf)
   byName.set(path,mesh)
   return mesh
 }
 function attribute(values:Float32Array,min?:number[],max?:number[],dim=3){
   binary.push(values)
   const bufferView=bufferViews.push({buffer:0,byteOffset:length,byteLength:values.byteLength,target:34962})-1
   length+=values.byteLength
   return accessors.push({bufferView,componentType:5126,count:values.length/dim,type:'VEC'+dim,min,max})-1
 }
 function add({data,shift,ink,component,art}:Chunk){
   const uv=nativeImages&&art?new Float32Array(data.length/3):undefined
   if(!component||data.length%18)throw Error('Incomplete part in the 3D view.')
   const offset=[shift.x-bb.x,shift.y-bb.y,shift.z-bb.z]
   const position=new Float32Array(data.length/2),normal=new Float32Array(position.length)
   const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
   let used=0
   for(let i=0;i<data.length;i+=18){
     // Test the actual rounded positions. Skip collapsed facets at seams
     // and end caps without losing the remaining surface of the part.
     for(let k=0;k<9;k++){
       const j=k%3
       position[used+k]=(data[i+2*(k-j)+j]+offset[j])/1000
     }
     const p=position,j=used
     const a=p[j+3]-p[j],b=p[j+4]-p[j+1],c=p[j+5]-p[j+2]
     const u=p[j+6]-p[j],v=p[j+7]-p[j+1],w=p[j+8]-p[j+2]
     const nx=b*w-c*v,ny=c*u-a*w,nz=a*v-b*u
     const size=Math.sqrt(nx*nx+ny*ny+nz*nz)
     if(!Number.isFinite(size))throw Error('Invalid coordinates in '+component+'.')
     if(size<=1e-18)continue
     if(uv&&art)uv.set(art.uv.subarray(i/3,i/3+6),used/3*2)
     for(let k=0;k<3;k++){
       normal[used]=nx/size;normal[used+1]=ny/size;normal[used+2]=nz/size
       for(let axis=0;axis<3;axis++){
          const x=p[used++]
          if(x<low[axis])low[axis]=x
          if(x>high[axis])high[axis]=x
       }
     }
   }
   if(!used)return
   const POSITION=attribute(position.subarray(0,used),low,high)
   const NORMAL=attribute(normal.subarray(0,used))
   triangles+=used/9
   const TEXCOORD_0=uv?attribute(uv.subarray(0,used/3*2),undefined,undefined,2):undefined
   part(component).primitives.push({attributes:{POSITION,NORMAL,TEXCOORD_0},material:art&&uv?painted(art,ink):appearance(ink)})
 }
 for(const item of input){
   if(item.art&&!nativeImages){
     const coloured=paintTransfer(item)
     if(coloured.some(c=>c.ink!==item.ink))graphics++
     for(const chunk of coloured)add(chunk)
   }else add(item)
 }
 if(!meshes.length)throw Error('No visible components to export.')
 const doc={asset:{version:'2.0',generator:'Velodraft'},scene:0,scenes:[{nodes:[0]}],nodes,meshes,materials,
  buffers:[{byteLength:length}],bufferViews,accessors,...(images.length?{images,textures}:{})}
 const json=new TextEncoder().encode(JSON.stringify(doc)),size=4*Math.ceil(json.length/4)
 const bytes=new Uint8Array(28+size+length),out=new DataView(bytes.buffer)
 const word=(at:number,value:number)=>out.setUint32(at,value,true)
 word(0,0x46546c67);word(4,2);word(8,bytes.length)
 word(12,size);word(16,0x4e4f534a)
 bytes.set(json,20);bytes.fill(32,20+json.length,20+size)
 word(20+size,length);word(24+size,0x004e4942)
 let start=28+size
 for(const block of binary){
   bytes.set(new Uint8Array(block.buffer,block.byteOffset,block.byteLength),start)
   start+=block.byteLength
 }
 return {bytes,triangles,graphics,components:[...byName.keys()],colours:materials.length}
}
