// Original practice parts, not production drawings. Regenerate from the
// same pinned kernel used by the local STEP reader. No supplier artwork.
import {OcctKernel} from 'occt-wasm'
import {writeFile,mkdir} from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
export async function makePracticeParts(folder,interrupt=false){
 await mkdir(folder,{recursive:true})
 const k=await OcctKernel.init()
 const out={}
 const save=async(name,p)=>{
   const step=Buffer.from(k.exportStep(p)).toString('utf8')
       .replace(/'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d'/g,"'2000-01-01T00:00:00'")
   if(!step.includes('END-ISO-10303-21;'))throw Error('Incomplete STEP output.')
   const f=path.join(folder,name+'.step')
   await writeFile(f,step)
   out[name]=f
 }
 try{
   const cyl=(x,y,z,r,h)=>k.translate(k.makeCylinder(r,h),x,y,z)
   const box=(x,y,z,w,h,d)=>k.translate(k.makeBox(w,h,d),x,y,z)
   // A half-round pad with split surfaces, a backing plate and four bores.
   const thick=6,center=36,r=18
   let plate=k.fuse(cyl(0,0,0,16,thick),box(0,-12,0,center,24,thick))
   plate=k.fuse(plate,cyl(center,0,0,r,thick))
   plate=k.cut(plate,cyl(0,0,-1,6,8))
   plate=k.cut(plate,cyl(20,0,-1,6.5,8))
   for(const y of [-9,9])plate=k.cut(plate,cyl(-5,y,-1,2,8))
   const hood=k.common(k.cut(cyl(center,0,0,r,25),cyl(center,0,-1,r-2,27)),box(center,-22,-1,22,44,27))
   const body=k.fuse(plate,hood)
   await save('Practice hood',body)
   if(interrupt)await save('Interrupted hood',k.cut(body,box(48,-1,9,12,6,9)))
   // These two yokes share a shoulder/mouth. Each plug/bore points to
   // the attachment of an unbent stay on the supplied practice bike.
   const o={x:0,y:0,z:0}
   const target=[-Math.sqrt(450**2-58**2)+16,56,76],p=[-96,12,48]
   const vector=(a,b)=>b.map((t,i)=>t-a[i])
   const line=(p,v,r,a,b)=>{
      const tilt=Math.atan2(Math.hypot(v[0],v[1]),v[2])
      const shape=k.rotate(cyl(0,0,a,r,b-a),{point:o,direction:{x:-v[1],y:v[0],z:0}},tilt)
      return k.translate(shape,...p)
   }
   const v=vector(p,target)
   for(const male of [true,false]){
      const root=[-12,1,24],elbow=[-77,9,46.4],a=vector(root,elbow)
      const arm=line(root,a,10,0,Math.hypot(...a)+3)
      let hub=k.fuse(arm,line(p,v,11.5,-26,0))
      hub=male?k.fuse(hub,line(p,v,8.52,-1,18)):k.cut(hub,line(p,v,9.6,-14,1))
      const other=k.mirror(hub,o,{x:0,y:0,z:1})
      const yoke=k.cut(k.fuse(k.fuse(cyl(0,0,-36,22,72),hub),other),cyl(0,0,-37,20,74))
      await save('Practice '+(male?'plug':'socket')+' yoke',yoke)
   }
   return out
 }finally{k[Symbol.dispose]()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(!process.argv[2])throw Error('Provide an output directory.')
 console.log(await makePracticeParts(process.argv[2]))
}
