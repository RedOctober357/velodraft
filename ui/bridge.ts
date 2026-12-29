import {incompatible as yokeProblem,onFrame} from './yoke/placement'
import type {Doc,Scene,Solution,Pattern,GuideOptions,MeshFile} from './types'
import {toBase64} from './bytes'
export {toBase64,fromBase64} from './bytes'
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
// Keep the preset identity with every solve so visually identical components
// (for example an alloy bar and a carbon bar) can carry different weights.
export async function solveDesign(doc:Doc,design=doc.design){
 const s=await rpc<Solution>('solve',{design,choices:doc.hardware.choices})
 const saved=doc.drawing.suspensionYoke
 if(s.motion&&saved&&design.linkage){
   const source={...doc,design}
   try{
     const issue=yokeProblem(source)
     if(issue)throw Error(issue)
     onFrame(saved,s.motion.unloaded.points,s.motion.bottomOut.points)
     s.suspensionYoke={choice:saved.choice,base:await neutralYoke({doc:source,s},saved.choice)}
   }catch(e){
     const error=errorText(e)
     s.suspensionYoke={choice:saved.choice,error}
     s.issues.push({area:'linkage',target:'suspension',level:'warning',text:'Saved suspension yoke hidden. '+error})
   }
 }
 return s
}
// Build just the reference body on an independent, unloaded copy. Preserve
// the master stays, measured interfaces and mounted reference meshes.
export async function neutralYoke(scene:Scene,choice:string):Promise<Scene>{
 const linkage=scene.doc.design.linkage
 if(!linkage&&choice==='installed')return scene
 let doc:Doc={...scene.doc,setups:undefined,drawing:{marks:[],overlay:null,
   models:choice==='installed'?scene.doc.drawing.models?.filter(m=>m.mount==='yoke'):undefined}}
 if(linkage)doc=await rpc<Doc>('update',{doc,patch:{linkage:null}})
 if(choice!=='installed')doc=await rpc<Doc>('update',{doc,patch:{framePart:{slot:'yoke',id:choice}}})
 if(!doc.design.g.yoke||doc.design.linkage)throw Error('Choose an available yoke surface.')
 return {doc,s:await rpc<Solution>('solve',{design:doc.design,choices:doc.hardware.choices})}
}
export async function rpc<T=unknown>(cmd:string,args:unknown={}):Promise<T>{
 // A geometric patch cannot edit a drawing overlay. Keep the cached
 // mesh in the renderer during adjustments and omit it from live sharing.
 if((cmd==='update'||cmd==='share')&&args&&typeof args==='object'&&'doc' in args){
   const doc=args.doc as Doc
   if(doc?.drawing?.bagAssets){
     const {bagAssets,...drawing}=doc.drawing
     const reply=await rpc<Doc>(cmd,{...args,doc:{...doc,drawing}})
     return (cmd==='update'?{...reply,drawing:{...reply.drawing,bagAssets}}:reply) as T
   }
   if(doc?.drawing?.models?.length){
     const change=cmd==='update'&&'patch' in args?(args.patch as import('./types').Patch).framePart:undefined
     const mount=change?.slot==='insert'||change?.slot==='fitting'?'dropout':change?.slot
     if(mount&&doc.drawing.models.some(m=>m.mount===mount)){
        throw Error('Remove the placed '+mount+' model before replacing this part.')
     }
     const {models,...drawing}=doc.drawing
     const reply=await rpc<Doc>(cmd,{...args,doc:{...doc,drawing}})
     return (cmd==='update'?{...reply,drawing:{...reply.drawing,models}}:reply) as T
   }
 }
 if(window.testBridge)return await window.testBridge(cmd,args) as T
 if(!window.ipc)throw Error('Open Velodraft.exe to use the desktop engine.')
 const id=++number
 return new Promise<T>((resolve,reject)=>{
  pending.set(id,{resolve,reject})
  try{window.ipc!.postMessage(JSON.stringify({id,cmd,args}))}
  catch(e){pending.delete(id);reject(e)}
 })
}
export const movingGuide:import('./linkage/memberGuidePlan').MakeArmGuide=(doc,query)=>rpc('arm_guide',{design:doc.design,...query})
export function guideFiles(doc:Doc,p:Pattern,opt:GuideOptions){
 return rpc<MeshFile[]>('guide',{design:doc.design,id:p.id,end:p.end,options:opt})
}
export const errorText=(e:unknown)=>e instanceof Error?e.message:String(e)
export const fileName=(base:string)=>base.replace(/[^\p{Letter}\p{Number}_ .()-]+/gu,'-').trim().slice(0,100)||"Bike"
export function saveOutput(name:string,ext:string,data:Uint8Array|string,preview=false){
 const base64=toBase64(typeof data==='string'?new TextEncoder().encode(data):data)
 return rpc<string|null>("export",{name:fileName(name),ext,base64,preview})
}

