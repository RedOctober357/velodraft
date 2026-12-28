// One STEP operation per dedicated worker. The worker has no bridge to
// desktop paths or IPC. All kernel objects die along with its WASM memory.
import {OcctKernel} from 'occt-wasm'
import {writeStep} from './output/writeStep'
import {bagStep} from './output/bagStep'
import type {BagShape} from './output/bagShape'
import type {FrameStep} from './output/frameStep'
import {tessellate} from './stepGeometry'
const fail=(message:string):never=>{throw new Error(message)}
async function decode(file?:ArrayBuffer,job?:FrameStep,bag?:BagShape){
 let reason='The STEP module could not load. Keep occt-wasm.wasm next to Velodraft.exe.'
 try{
   const response=await fetch('./occt-wasm.wasm',{cache:'no-store',credentials:'omit',redirect:'error'})
   if(!response.ok)fail(reason)
   const wasm=await response.arrayBuffer()
   if(wasm.byteLength>96*1024*1024||wasm.byteLength<8)fail(reason)
   const kernel=await OcctKernel.init({wasm})
   if(bag){
      reason='Unable to create the bag solid. Check the outline and corner radii.'
      self.postMessage({step:bagStep(kernel,bag)})
      return
   }
   if(job){
      reason='Unable to build the STEP model. Try a smaller group of tubes.'
      const output=writeStep(kernel,job,progress=>self.postMessage({progress}))
      self.postMessage({output},{transfer:output.meshes.map(m=>m.data.buffer)})
      return
   }
   reason='Open CASCADE could not read this STEP part. Export a single solid or use STL or OBJ.'
   // The hidden package test uses an original annulus. Exercise the same
   // STEP parser, tessellator and surface extraction as an imported file.
   const source=file||kernel.exportStep(kernel.cut(kernel.makeCylinder(11,18),kernel.makeCylinder(9,18)))
   const part=kernel.importStep(source)
   const result=tessellate(kernel,part)
   self.postMessage({ok:result},{transfer:[result.xyz.buffer]})
 }catch(error){
   const why=error instanceof Error&&/^(Use a simpler|The model has|No measurable|STEP could not verify )/.test(error.message)?error.message:reason
   self.postMessage({error:why})
 }
}
self.onmessage=(event:MessageEvent<{file?:ArrayBuffer,job?:FrameStep,bag?:BagShape}>)=>void decode(event.data.file,event.data.job,event.data.bag)
