// Re-import only the three synthetic parts. Do not include any user CAD.
import {OcctKernel} from 'occt-wasm'
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {makePracticeParts} from './hardware-models.mjs'

const folder=process.argv[2]
if(!folder)throw Error('Provide a private staging directory.')
const parts=await makePracticeParts(folder)
const f=path.resolve(folder,'references.mjs')
await build({stdin:{contents:`
 export {packModel} from './ui/partModels'
 export {tessellate} from './ui/stepGeometry'
`,resolveDir:process.cwd()},outfile:f,platform:'node',bundle:true,format:'esm',target:'node22'})
const {packModel,tessellate}=await import(pathToFileURL(f).href)
const k=await OcctKernel.init()
const models={}
try{
 const origin={x:0,y:0,z:0}
 // Generated parts use the axle or BB center as their local origin.
 const scene={s:{p:{rear:origin,csReferenceA:origin},tubes:{}},
   doc:{design:{g:{sliderModel:'fixed',hubWidth:148,yokeFixed:true,yokePitch:0}}}}
 for(const [name,source] of Object.entries(parts)){
    const raw=await readFile(source)
    const shape=k.importStep(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
    const mesh=tessellate(k,shape)
    const yoke=name!=='Practice hood'
    const zero={x:-mesh.min[0],y:mesh.max[1],z:0}
    models[name]=packModel(scene,mesh,{mount:yoke?'yoke':'dropout',side:yoke?'whole':'pair',
      plane:'XY',invert:false,reverse:false,flip:false,scale:1,zero,depth:yoke?'mid':'inner',out:yoke?0:-14})
 }
 await writeFile(path.join(folder,'references.json'),JSON.stringify(models))
}finally{k[Symbol.dispose]()}
