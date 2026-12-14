import type {HardwareMesh} from './hardwareMesh'

const closed='Could not start the local STEP reader. Reopen the complete Windows package.'
export function stepWorker(name:string,file?:ArrayBuffer,signal?:AbortSignal):Promise<HardwareMesh>{
 return new Promise((resolve,reject)=>{
   if(signal?.aborted){reject(Error('Import canceled.'));return}
   let worker:Worker
   try{worker=new Worker('./step-worker.js',{name:'Velodraft STEP reader'})}
   catch{reject(Error(closed));return}
   const finish=()=>{
     worker.terminate()
     clearTimeout(timer)
     signal?.removeEventListener('abort',cancel)
   }
   const stop=(message:string)=>{finish();reject(Error(message))}
   const cancel=()=>stop('Import canceled.')
   const timer=setTimeout(()=>stop('The STEP part took over 45 seconds. Export one part at a time or use a smaller mesh.'),45000)
   worker.onmessage=e=>{
      const {ok,error}=e.data
      finish()
      if(error||!ok?.xyz?.length)reject(Error(error||closed))
      else resolve({...ok,name})
   }
   worker.onerror=e=>{e.preventDefault();stop(closed)}
   worker.onmessageerror=()=>stop('Could not transfer the model. Try a smaller part.')
   signal?.addEventListener('abort',cancel,{once:true})
   try{worker.postMessage({file},file?[file]:[])}catch{stop(closed)}
 })
}
export async function readStep(file:File,signal?:AbortSignal){
 if(file.size>16*1024*1024)throw Error('Choose a STEP part smaller than 16 MB. Export only the hardware you are placing.')
 const buffer=await file.arrayBuffer()
 const head=new TextDecoder().decode(buffer.slice(0,200))
 const tail=new TextDecoder().decode(buffer.slice(-4096))
 if(!/^\s*ISO-10303-21\s*;/i.test(head)||!/END-ISO-10303-21\s*;/i.test(tail))throw Error('Choose a complete plain-text STEP file (.step or .stp).')
 return stepWorker(file.name,buffer,signal)
}
export async function testKernel(){
 const mesh=await stepWorker('Test.step')
 if(![18,22].every(size=>mesh.surfaces?.some(s=>Math.abs(s.diameter-size)<1e-6)))throw Error('Missing STEP cylinders.')
 return mesh.xyz.length/9
}
