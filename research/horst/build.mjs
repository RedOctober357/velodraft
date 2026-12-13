import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'

const dir=dirname(fileURLToPath(import.meta.url))
const font='../../node_modules/@fontsource-variable/inter/'
const content=p=>readFile(resolve(dir,p),'utf8').then(s=>s.replaceAll('\r\n','\n'))
const bytes=await readFile(resolve(dir,font+'files/inter-latin-wght-normal.woff2'))
const [layout,css,plan,notes,license,ofl]=await Promise.all(['study.html','style.css','plan.html','notes.html','reference/NOTICE.txt',font+'LICENSE'].map(content))
const script=await build({absWorkingDir:dir,entryPoints:['study.mjs'],write:false,bundle:true,format:'iife',platform:'browser',target:'es2022',
 tsconfigRaw:{compilerOptions:{alwaysStrict:true}},minify:true})
const out=resolve(process.argv[2]||'dist/Velodraft-Horst-study.html')
if(!out.toLowerCase().endsWith('.html')||out.startsWith(dir))throw Error('Choose an HTML destination outside the source folder.')
const html=layout.replace('/*SCRIPT*/',()=>script.outputFiles[0].text)
 .replace('/*STYLE*/',()=>css.replace('FONT_DATA',bytes.toString('base64')))
 .replace('<!--PLAN-->',()=>plan)
 .replace('<!--NOTES-->',()=>notes.replace('/*NOTICE*/',()=>(license+'\n'+ofl).replaceAll('&','&amp;').replaceAll('<','&lt;')))
await mkdir(dirname(out),{recursive:true})
await writeFile(out,html,'utf8')
console.log('Wrote',out,html.length,'characters')
