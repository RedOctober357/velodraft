import {build} from 'esbuild'
import {Resvg} from '@resvg/resvg-js'
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises'
import {PNG} from 'pngjs'

await mkdir('dist',{recursive:true})
await copyFile('ui/index.html','dist/index.html')
const logo=await readFile('ui/brand.svg')
const sizes=[16,24,32,48,64,128,256]
const icons=sizes.map(value=>new Resvg(logo,{fitTo:{mode:'width',value}}).render().asPng())
let dir=Buffer.alloc(6+16*sizes.length)
dir.writeUInt16LE(1,2)
dir.writeUInt16LE(sizes.length,4)
let offset=dir.length
for(const [i,size] of sizes.entries()){
  const d=6+i*16
  dir[d]=dir[d+1]=size%256
  dir.writeUInt16LE(1,d+4)
  dir.writeUInt16LE(32,d+6)
  dir.writeUInt32LE(icons[i].length,d+8)
  dir.writeUInt32LE(offset,d+12)
  offset+=icons[i].length
}
await writeFile('dist/brand.ico',Buffer.concat([dir,...icons]))
await writeFile('dist/brand.rgba',PNG.sync.read(icons[5]).data)
await build({
 entryPoints:['ui/app.tsx'],bundle:true,outdir:'dist',platform:'browser',format:'iife',target:['chrome112'],
 loader:{'.woff':'binary','.woff2':'dataurl','.svg':'dataurl'},
 define:{'process.env.NODE_ENV':'"production"'},
 minify:true,legalComments:'external',logLevel:'info'
})

