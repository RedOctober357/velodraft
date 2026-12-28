// Validate the exported file independently of the mesh writer and preview.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

export async function readAssembly(file){
 const data=await readFile(file),u=i=>data.readUInt32LE(i)
 assert.equal(u(0),0x46546c67)
 assert.equal(u(4),2)
 assert.equal(u(8),data.length)
 assert.equal(u(16),0x4e4f534a)
 const at=20+u(12),json=data.subarray(20,at).toString('utf8')
 assert.doesNotMatch(json,/Private test label|private-source|data:image|[.]svg|[.]stl/)
 const gltf=JSON.parse(json)
 assert.equal(gltf.buffers[0].byteLength,u(at))
 assert.equal(u(at+4),0x004e4942)
 assert.equal(at+8+u(at),data.length)
 assert.equal(gltf.asset.generator,'Velodraft')
 assert.equal(gltf.buffers.length,1)
 assert.ok(!gltf.buffers[0].uri&&!gltf.images&&!gltf.textures)
 const parts=new Map()
 for(const i of gltf.nodes[0].children){
   const parent=gltf.nodes[i]
   for(const j of parent.children){
     const node=gltf.nodes[j],name=parent.name+' / '+node.name
     assert.ok(!parts.has(name))
     const mesh=gltf.meshes[node.mesh],low=[Infinity,Infinity,Infinity],high=low.map(()=>-Infinity)
     const inks=new Set()
     for(const primitive of mesh.primitives){
       inks.add(gltf.materials[primitive.material].name)
       const {POSITION,NORMAL}=primitive.attributes
       const a=gltf.accessors[POSITION],b=gltf.accessors[NORMAL]
       assert.equal(a.count,b.count)
       assert.equal(a.count%3,0)
       for(const access of [a,b]){
         const buf=gltf.bufferViews[access.bufferView]
         assert.equal(buf.byteLength,access.count*12)
         assert.ok(buf.byteOffset+buf.byteLength<=u(at))
         assert.equal(buf.byteOffset%4,0)
         const data3=new Float32Array(data.buffer,data.byteOffset+at+8+buf.byteOffset,access.count*3)
         for(let n=0;n<data3.length;n+=3){
            if(access===b){
              const normal=data3[n]**2+data3[n+1]**2+data3[n+2]**2
              if(Math.abs(normal-1)>1e-5||!Number.isFinite(normal))assert.fail('Invalid normal '+name)
            }else for(let k=0;k<3;k++){
              const xyz=data3[n+k]
              if(!(a.min[k]<=xyz&&a.max[k]>=xyz))assert.fail('Outside GLB bounds')
              low[k]=Math.min(low[k],xyz*1000)
              high[k]=Math.max(high[k],xyz*1000)
            }
         }
       }
     }
     parts.set(name,{low,high,inks})
   }
 }
 assert.equal(gltf.meshes.length,parts.size)
 return parts
}
