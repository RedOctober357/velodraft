import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'

const outfile='.test-output/bag-packet.mjs'
await build({stdin:{contents:[
 'export {firstPrefs} from "./ui/types"',
 'export {produce} from "./ui/print/book"',
 'export {sectionDefaults} from "./ui/print/packet"'
].join('\n'),resolveDir:process.cwd(),loader:'ts'},outfile,bundle:true,format:'esm',target:'node22',platform:'node',
loader:{'.woff':'binary'},banner:{js:'import {createRequire as mk} from "node:module";const require=mk(import.meta.url)'}})
const {firstPrefs,produce,sectionDefaults}=await import(pathToFileURL(resolve(outfile)))
function call(cmd,args){
 const engine=resolve(process.env.VELODRAFT_TEST_ENGINE||'target/debug/engine.exe')
 const {value,error}=JSON.parse(execFileSync(engine,[],{input:JSON.stringify({cmd,args})+'\n',windowsHide:true,maxBuffer:64*1024*1024}))
 if(error)throw Error(error)
 return value
}
const points=[{x:-48,y:92,r:21},{x:42,y:92,r:13},{x:30,y:310,r:22},{x:-64,y:300,r:12}]
const doc=call('new',{bike:'trail',patch:{forkBuild:{},
 mounts:['fb','fbL','dt'].map(tube=>({tube,offset:145,pitch:64,count:2,enabled:true,below:false,fromB:false,cargo:false})),
 bags:[
 {kind:'partial',attachments:[{kind:'webbing',tube:'tt',width:20,at:50,count:3,pitch:85,color:'#202736'}]},
 {kind:'fork',side:'both',points},{kind:'fork',side:'right',points},
 {kind:'fork',side:'left',points},{kind:'fork',side:'both',points,enabled:false}
]}})
const {design}=doc,{print,shop}=firstPrefs
const ctx={doc,print,shop,bagUnit:'in',bagDigits:3,s:call('solve',{design}),...call('shop_miters',{design,saws:shop.saws}),runs:call('schedules',{design,options:shop.schedule})}
const none=Object.fromEntries(Object.keys(sectionDefaults).map(k=>[k,false]))
const run=(scope,options={})=>produce(ctx,{kind:'Pack',pack:{...none,scope,bags:true,...options}})
const pageText=p=>p.items.filter(e=>e.type==='text').map(e=>e.value).join(' ')
const specs=pages=>pages.filter(p=>p.name==='Bag specification').map(pageText)
for(const [scope,count,rows] of [['all',4,[1,2]],['fbL',2,[2]],['fb',2,[1]],['tt',1,[]],['fork',3,[1,2]]]){
 const pages=run(scope,{fork:true,bagTemplates:true})
 const jobs=specs(pages)
 assert.equal(jobs.length,count,scope)
 assert.ok(jobs.every(t=>t.includes('Reference   /   in')),scope)
 assert.ok(jobs.every(t=>t.includes('Length labels rounded to 0.001 in')),scope)
 assert.ok(pages.filter(p=>p.tile).length>=count,scope)
 const blade=scope==='fbL'?'Left':scope==='fb'?'Right':null
 if(blade){
    assert.ok(jobs.every(t=>t.includes(blade+'   /   1 bag')))
    const groups=pages.filter(p=>p.name.includes('Attachments'))
    assert.equal(groups.length,2)
    assert.ok(groups.every(p=>p.name.startsWith(blade)))
 }
 const holes=pages.map(p=>p.name).filter(name=>name.startsWith('Boss row'))
 assert.deepEqual(holes,rows.map(i=>i===1?'Boss row 1 · FB':'Boss row 2 · FBL'))
}
const all=run('all',{hardware:true,fork:true})
assert.equal(all.filter(p=>p.name.startsWith('Boss row')).length,3)
const sheets=(unit,mode,digits)=>produce({...ctx,bagUnit:unit,bagDigits:digits},{kind:'Bags',bagId:'2',bagMode:mode})
for(const unit of ['in','mm'])for(const digits of [undefined,0,1,2,3,4]){
 const jobs=specs(sheets(unit,'maker',digits))
 assert.equal(jobs.length,1)
 assert.ok(jobs[0].includes('Reference   /   '+unit))
 const thickness=ctx.s.bags[1].spec.width/(unit==='in'?25.4:1)
 assert.ok(jobs[0].includes('Thickness '+thickness.toFixed(digits??2)+' '+unit))
}
assert.deepEqual(sheets('mm','template',4),sheets('in','template',0))
console.log('PASS Workshop packet filters bags and bosses by fork leg and tube, preserves true size, and uses selected drawing units and decimals')
