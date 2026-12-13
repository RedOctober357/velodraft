export type FileResult={path:string,source?:string,doc:import('./types').Doc}
declare global {
 interface Window {
  ipc?:{postMessage:(message:string)=>void}
  testBridge?:(cmd:string,args:unknown)=>Promise<unknown>
  vdReply:(id:number,reply:{value?:unknown,error?:string})=>void
  vdEvent:(name:string,data:unknown)=>void
 }
}
let number=0
const pending=new Map<number,{resolve:(v:any)=>void,reject:(e:Error)=>void}>()
window.vdReply=(id,reply)=>{
 const wait=pending.get(id)
 if(!wait)return
 pending.delete(id)
 if(reply.error)wait.reject(new Error(reply.error))
 else wait.resolve(reply.value)
}
window.vdEvent=(name,data)=>window.dispatchEvent(new CustomEvent('vd:'+name,{detail:data}))
export async function rpc<T=unknown>(cmd:string,args:unknown={}):Promise<T>{
 if(window.testBridge)return await window.testBridge(cmd,args) as T
 if(!window.ipc)throw Error('Open Velodraft.exe to use the desktop engine.')
 const id=++number
 return new Promise<T>((resolve,reject)=>{
  pending.set(id,{resolve,reject})
  try{window.ipc!.postMessage(JSON.stringify({id,cmd,args}))}
  catch(e){pending.delete(id);reject(e)}
 })
}
export function toBase64(bytes:Uint8Array){
 let str=''
 for(let i=0;i<bytes.length;i+=0x6000)str+=String.fromCharCode(...bytes.subarray(i,i+0x6000))
 return btoa(str)
}
export const fromBase64=(base64:string)=>Uint8Array.from(atob(base64),v=>v.charCodeAt(0))
export const errorText=(e:unknown)=>e instanceof Error?e.message:String(e)
export const fileName=(base:string)=>base.replace(/[^\p{Letter}\p{Number}_ .()-]+/gu,'-').trim().slice(0,100)||"Bike"
export function saveOutput(name:string,ext:string,data:Uint8Array|string,preview=false){
 const base64=toBase64(typeof data==='string'?new TextEncoder().encode(data):data)
 return rpc<string|null>("export",{name:fileName(name),ext,base64,preview})
}

