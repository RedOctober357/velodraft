// Reproduce the Bag Designer walkthrough from the synthetic, packaged design.
import {renderer} from '../tests/renderer.mjs'
import {mkdir,mkdtemp,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import path from 'node:path'

const dir='.test-output/bag-guide'
await mkdir(dir,{recursive:true})
process.env.VELODRAFT_DATA_DIR=await mkdtemp(path.resolve(dir,'profile-'))
const root=process.argv[2]||'dist/Example designs'
const ui=await renderer({dir,width:1440,height:920,kernel:true})
const {page:p,call,memory}=ui
const box=p.getByRole('region',{name:'Frame Bags',exact:true})
const button=(parent,name)=>parent.getByRole('button',{name,exact:true})
const tab=name=>box.getByRole('tab',{name,exact:true}).click()
const settle=async()=>{
 await box.locator('.bagDrawing[aria-busy=false]').waitFor()
 assert.equal(await box.locator('.bagWarnings[role=alert]').count(),0)
}
async function capture(name){
 await p.mouse.move(2,2)
 await p.locator('.toast').first().waitFor({state:'detached'})
 await p.waitForTimeout(420)
 await ui.shot('bag-'+name)
}
try{
 const doc=await call('read',{text:await readFile(path.join(root,'Bag designer practice.velo'),'utf8')})
 assert.deepEqual(doc.design.bags.map(b=>b.name),['Juniper','Divide','Headwater'])
 memory.launch={doc,path:''}
 await ui.load()
 await button(p.locator('.rail'),'Frame Bags').click()
 await settle()
 await tab('Shape')
 await capture('outline')
 await tab('Appearance')
 await button(box,'Edit zippers (4)').click()
 const zip=p.getByRole('dialog',{name:'Zipper layout'})
 await zip.waitFor()
 await capture('zippers')
 const switchUnit=name=>button(zip.getByRole('group',{name:'Length units'}),name).click()
 await switchUnit('Inches')
 await capture('inches')
 await switchUnit('Millimeters')
 await button(zip,'Set zippers').click()
 await settle()
 await tab('Attachments')
 await capture('connections')
 await tab('Export')
 await capture('files')
 const menu=box.getByLabel('Selected bag',{exact:true})
 await menu.selectOption('1')
 await settle()
 await tab('Shape')
 await capture('front')
 await tab('Side profile')
 await settle()
 await box.locator('[data-side-level="2"]').first().waitFor()
 await capture('side-profile')
 await menu.selectOption('2')
 await settle()
 await tab('Dimensions')
 await capture('blade')
 await button(box,'3D').click()
 await box.locator('canvas').waitFor()
 await p.waitForTimeout(600)
 await capture('rigid')
 assert.deepEqual(ui.errors,[])
} finally {
 await ui.close()
}
