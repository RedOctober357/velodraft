// SolidCraft reads material colours but drops texture maps. Partition the
// painted skin in UV space so the decal follows tapered and bent tubes. No
// second skin, floating graphic, embedded SVG or outside file is needed.
import type {Chunk,Texture} from '../scene/render'

type Vertex=[number,number,number,number,number] // x,y,z,u,v
type Run={end:number,colour:number}
function split(poly:Vertex[],axis:3|4,at:number){
 const before:Vertex[]=[],after:Vertex[]=[]
 let a=poly[poly.length-1]
 for(const b of poly){
    const d=a[axis]-at,e=b[axis]-at
    if(d*e<0){
       const f=d/(d-e),p=a.map((x,i)=>x+(b[i]-x)*f) as Vertex
       p[axis]=at
       before.push(p);after.push(p)
    }
    if(e<=0)before.push(b)
    if(e>=0)after.push(b)
    a=b
 }
 return [before,after]
}

function swatches(texture:Texture,ink:number[]){
 const {width:w,height:h,pixels}=texture
 // Bounded even for high-resolution artwork. Prefer frequent colours, so
 // edge anti-aliasing cannot consume the palette of a simple logo.
 const scale=Math.min(1,448/Math.max(w,h),Math.sqrt(36000/(w*h)))
 const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale))
 const samples:number[]=[],counts=new Map<number,number>()
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=4*(Math.floor((y+.5)*h/height)*w+Math.floor((x+.5)*w/width)),alpha=pixels[i+3]/255
   if(alpha<.12){samples.push(-1);continue}
   const mix=(n:number)=>Math.round(pixels[i+n]*alpha+255*ink[n]*(1-alpha))
   const key=mix(0)*65536+mix(1)*256+mix(2)
   samples.push(key);counts.set(key,(counts.get(key)??0)+1)
 }
 const rgb=(key:number)=>[key>>16,(key>>8)&255,key&255].map(v=>v/255)
 const palette=[ink,...[...counts].sort((a,b)=>b[1]-a[1]).slice(0,16).map(([key])=>rgb(key))]
 const lookup=new Map<number,number>([[-1,0]])
 for(const key of counts.keys()){
   const [r,g,b]=rgb(key)
   let best=Infinity,pick=0
   palette.forEach(([x,y,z],i)=>{
     const score=(x-r)**2+(y-g)**2+(z-b)**2
     if(score<best){best=score;pick=i}
   })
   lookup.set(key,pick)
 }
 const rows:Run[][]=[]
 for(let y=0;y<height;y++){
   const runs:Run[]=[{end:0,colour:0}]
   for(let x=0;x<width;x++){
      const colour=lookup.get(samples[y*width+x])!,end=(x+1)/width
      if(runs.at(-1)!.colour===colour)runs.at(-1)!.end=end
      else runs.push({end,colour})
   }
   if(!runs.at(-1)!.colour)runs.at(-1)!.end=Infinity
   else runs.push({end:Infinity,colour:0})
   rows.push(runs)
 }
 return {palette,rows}
}

export function paintTransfer(chunk:Chunk):Chunk[]{
 if(!chunk.art)return [chunk]
 const {uv,texture}=chunk.art,{data,shift,component}=chunk
 if(uv.length*3!==data.length)throw Error('Check the artwork placement on '+component+'.')
 const {palette,rows}=swatches(texture,chunk.ink)
 if(palette.length===1)return [chunk]
 const bins=palette.map(()=>[] as number[]),h=rows.length
 // Each clipped polygon is convex. The writer recomputes normals from
 // these exact triangles, keeping the original winding.
 const emit=(poly:Vertex[],colour=0)=>{
    const values=bins[colour]
    for(let i=2;i<poly.length;i++)for(const p of [poly[0],poly[i-1],poly[i]])values.push(p[0],p[1],p[2],0,0,0)
 }
 const vertex=(i:number):Vertex=>[data[i],data[i+1],data[i+2],uv[i/3],uv[i/3+1]]
 for(let i=0;i<data.length;i+=18){
   const a=vertex(i),b=vertex(i+6),c=vertex(i+12)
   let poly=[a,b,c]
   const low=Math.min(a[4],b[4],c[4]),high=Math.max(a[4],b[4],c[4])
   const left=Math.min(a[3],b[3],c[3]),right=Math.max(a[3],b[3],c[3])
   if(low>=1||high<=0||left>=1||right<=0||high===low){emit(poly);continue}
   if(low<0){const [base,rest]=split(poly,4,0);emit(base);poly=rest}
   for(let y=Math.max(0,Math.floor(low*h));y<h&&y/h<high&&poly.length;y++){
     let stripe:Vertex[]
     if((y+1)/h>=high){stripe=poly;poly=[]}
     else [stripe,poly]=split(poly,4,(y+1)/h)
     for(const run of rows[y]){
       if(stripe.length<3)break
       if(run.end<=left)continue
       if(run.end>=right){emit(stripe,run.colour);break}
       const [fill,rest]=split(stripe,3,run.end)
       emit(fill,run.colour);stripe=rest
     }
   }
   emit(poly)
 }
 return bins.flatMap((bin,i)=>bin.length?[{data:new Float32Array(bin),ink:palette[i],shift,component}]:[])
}
