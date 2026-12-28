// Companion GLBs for the release page. Export from the same practice files as the ZIP.
// Run from the project root with the example folder and a new destination directory.
import assert from 'node:assert/strict'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import path from 'node:path'
import {renderer} from '../tests/renderer.mjs'
import {readAssembly} from '../tests/read-assembly.mjs'

const [source,out]=process.argv.slice(2)
assert.ok(source&&out,'Use node packaging/assembly-samples.mjs "Example designs" "new-output-folder"')
await mkdir(out)
const ui=await renderer({kernel:true,engine:'target/release/engine.exe',dir:'.test-output/sample-assembly'})
const {page,memory,call}=ui
const panel=page.getByRole('dialog',{name:'Print & export'})
try {
 for(const name of ['Klunker','Bikepacking']){
    const example=name+' practice.velo'
    const doc=await call('read',{name:example,text:await readFile(path.join(source,example),'utf8')})
    assert.equal(doc.name,name+' practice')
    memory.launch={doc,path:''}
    await page.goto('about:blank')
    await ui.load()
    await page.keyboard.press('Control+k')
    await page.getByLabel('Search tools and instructions').fill('glb')
    await page.locator('#found-bike-glb').click()
    await panel.locator('.scStats').waitFor()
    assert.equal(await panel.getByLabel('Start with',{exact:true}).inputValue(),'bike')
    assert.equal(await panel.getByText(/Draft or held joints/).count(),0)
    const n=memory.exports.length
    await panel.getByRole('button',{name:'Save GLB',exact:true}).click()
    for(let i=0;i<210&&memory.exports.length===n;i++)await page.waitForTimeout(100)
    assert.equal(memory.exports.length,n+1)
    const file=memory.exports.at(-1)
    assert.ok(file.endsWith('.glb'))
    const parts=await readAssembly(file)
    for(const part of ['Front wheel / Tire','Rear wheel / Tire','Frame / Down tube','Drivetrain / Chain',
        ...(name==='Klunker'?['Frame / Extra tube 1','Frame / Extra tube 2']:
        ['Bags / Partial frame bag · 1','Bags / Handlebar roll · 2','Cargo / Down tube · Row 1',
         'Mounts / Down tube · Row 1','Water bottles / Down tube · Row 2'])])assert.ok(parts.has(part),part)
    assert.ok(!parts.has('Mounts / Down tube · Row 2'),'Bottle preview cannot add physical bosses')
    await writeFile(path.join(out,name+'-practice.glb'),await readFile(file),{flag:'wx'})
    console.log(example,parts.size,'checked parts')
 }
}finally{await ui.close()}
