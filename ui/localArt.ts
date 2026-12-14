import {Decal,Photo} from './Decal'
import {rpc} from './bridge'

// Re-encode local photos without names of source folders, EXIF or links.
// Only validated bitmap formats go to the decoder. SVG uses the native
// static path importer, including for a file with a misleading extension.
async function picture(file:File):Promise<Photo>{
 if(file.size>12*1024*1024)throw Error('Choose an image up to 12 MB.')
 const head=new Uint8Array(await file.slice(0,12).arrayBuffer())
 const matches=(offset:number,...bytes:number[])=>bytes.every((v,i)=>head[i+offset]===v)
 const type=matches(0,137,80,78,71,13,10,26,10)?'image/png':matches(0,255,216,255)?'image/jpeg':
     matches(0,82,73,70,70)&&matches(8,87,69,66,80)?'image/webp':''
 if(!type)throw Error('Choose a static SVG, PNG, JPEG or WebP image.')
 const source=await createImageBitmap(file.slice(0,file.size,type)).catch(()=>{throw Error('Check the image or export a fresh PNG.')})
 try{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
    if(!ctx)throw Error('Unable to prepare the image.')
    const {width:w,height:h}=source
    if(w<1||h<1||Math.max(w/h,h/w)>100)throw Error('Use a cropped image with a clear outline.')
    for(let scale=Math.min(1,1200/Math.max(w,h));scale>0;scale*=.75){
       canvas.width=Math.max(1,Math.round(w*scale))
       canvas.height=Math.max(1,Math.round(h*scale))
       ctx.imageSmoothingQuality='high'
       ctx.drawImage(source,0,0,canvas.width,canvas.height)
       const png=canvas.toDataURL('image/png').split(',')[1]
       if(png&&png.length<=1048576)return {png,name:file.name,view:[0,0,canvas.width,canvas.height]}
       if(Math.max(canvas.width,canvas.height)<200)break
    }
    throw Error('Try a smaller image.')
 }finally{source.close()}
}

export async function readLocalArt(f:File):Promise<Photo|Decal>{
 if(!/\.svg$/i.test(f.name)&&f.type!=='image/svg+xml')return picture(f)
 if(f.size>524288)throw Error('Choose an SVG no larger than 512 KB.')
 return rpc<Decal>('import_decal',{name:f.name,text:await f.text()})
}
