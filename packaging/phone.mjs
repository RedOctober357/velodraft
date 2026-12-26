// The published Pages branch contains only this small static reader.
// Do not publish the desktop application, QA fixtures or shop profiles.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {build} from 'esbuild'
const dir='.test-output/phone'
const page=await readFile('phone/template.html','utf8')
const bundle=await build({entryPoints:['phone/reader.ts'],bundle:true,platform:'browser',target:'es2020',format:'iife',write:false,minify:true})
const code=bundle.outputFiles[0].text
if(code.includes('</script'))throw Error('Unescaped script in reader')
await mkdir(dir,{recursive:true})
await writeFile(dir+'/index.html',page.replace('/*APP*/',()=>code))
await writeFile(dir+'/.nojekyll','')
console.log('Built standalone phone viewer in '+dir)
