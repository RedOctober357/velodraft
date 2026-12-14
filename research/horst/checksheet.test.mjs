// Exercise the offline worksheet, both PDF forms and the actual desktop paste path.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {PDFDocument} from 'pdf-lib'
import {renderer} from '../../tests/renderer.mjs'

const dir=resolve(process.argv[2]||'dist')
const base=join(dir,'Velodraft-Horst-check-RC13')
for(const [paper,width,height] of [['Letter',612,792],['A4',595,842]]){
 const doc=await PDFDocument.load(await readFile(base+'-'+paper+'.pdf'))
 assert.equal(doc.getPageCount(),1)
 const page=doc.getPage(0),form=doc.getForm()
 assert.ok(Math.abs(page.getWidth()-width)<1&&Math.abs(page.getHeight()-height)<1)
 assert.equal(form.getFields().length,35)
 for(const field of form.getFields()){
   assert.ok(!field.getText())
   field.setText('-3.856')
 }
 const saved=await PDFDocument.load(await doc.save())
 assert.ok(saved.getForm().getFields().every(f=>f.getText()==='-3.856'))
 console.log('PASS',paper,'35 fields on one page and a saved copy')
}
const ui=await renderer({dir:'.test-output/card',engine:process.argv[3]||'target/debug/engine.exe'})
const app=ui.page
try{
 const page=await app.context().browser().newPage()
 const requests=[]
 page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
 page.on('pageerror',err=>ui.errors.push(err.message))
 await page.addInitScript(()=>{
   Object.defineProperty(navigator,'clipboard',{value:{async writeText(text){
     if(window.refuse)throw Error('no clipboard')
     window.saved=text
   }}})
 })
 await page.goto(pathToFileURL(base+'.html').href)
 const by=id=>page.locator('#'+id)
 await page.evaluate(()=>document.fonts.ready)
 for(const width of [375,820,900,1200]){
   await page.setViewportSize({width,height:975})
   assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 }
 await page.screenshot({path:'.test-output/card/worksheet.png',fullPage:true})
 assert.ok(await by('copy').isDisabled())
 const fill=(key,value)=>by('shock-2-'+key).fill(value)
 await fill('dx','−3,856')
 await fill('rise','0')
 await by('copy').click()
 assert.ok((await page.evaluate(()=>window.saved)).endsWith('16.5,,,,0,-3.856'))
 await fill('rise','0°')
 assert.ok(await by('copy').isDisabled())
 await fill('rise','55.80')
 await fill('shock','')
 assert.ok(await by('save').isDisabled())
 await fill('shock','56')
 assert.ok(await by('save').isDisabled())
 await fill('shock','16.5')
 await page.evaluate(()=>window.refuse=true)
 await by('copy').click()
 assert.match(await by('manual').inputValue(),/16\.5,,,,55.8,-3.856/)
 await page.evaluate(()=>window.refuse=false)
 await by('axis').selectOption('travel')
 assert.ok(await by('copy').isDisabled())
 assert.ok(await by('manual').isHidden())
 await by('axis').selectOption('shock')
 assert.equal(await by('shock-2-rise').inputValue(),'55.80')
 console.log('PASS offline access, independent axes, zero, decimal comma, blanks, invalid positions and copy fallback')
 await ui.load()
 const doc=await ui.call('new',{bike:'trail',layout:'horst',name:'Horst practice'})
 ui.memory.open={doc,path:'',source:'Horst practice.velo'}
 await app.keyboard.press('Control+o')
 await app.waitForTimeout(600)
 const click=(where,name)=>where.getByRole('button',{name,exact:true}).click()
 await click(app,'Suspension')
 const panel=app.getByTestId('suspension')
 await app.locator('[data-testid="suspension"][aria-busy="false"]').waitFor()
 await click(panel,'Check data')
 async function compare(axis,csv,expected){
   await panel.getByLabel('Match by').selectOption(axis)
   await panel.getByLabel('Reference readings').fill(csv)
   await click(panel,'Compare readings')
   await app.getByTestId('deltas').waitFor({timeout:12000})
   assert.ok((await panel.innerText()).includes(expected),expected)
   await click(panel,'Clear')
 }
 await by('copy').click()
 await compare('shock',await page.evaluate(()=>window.saved),'1 rows · 2 readings · 0 to review')
 const values=await page.locator('.compare tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.cells,c=>c.textContent)))
 for(const axis of ['shock','travel']){
    await by('axis').selectOption(axis)
    for(const [i,[,shock,travel,lr,squat,rise,dx]]of values.entries()){
      const row={shock,travel,lr,squat,rise,dx}
      for(const [key,text]of Object.entries(row)){
        if(key!==axis)await by(axis+'-'+i+'-'+key).fill(text)
      }
    }
    await by('copy').click()
    const csv=await page.evaluate(()=>window.saved)
    const wait=page.waitForEvent('download',{timeout:7000})
    await by('save').click()
    const file=await wait
    assert.equal((await readFile(await file.path(),'utf8')).trim(),csv)
    await compare(axis,csv,'7 rows · 35 readings · 0 to review')
    await by(axis+'-2-rise').fill('5.58')
    await by('copy').click()
    await compare(axis,await page.evaluate(()=>window.saved),'7 rows · 35 readings · 1 to review')
    console.log('PASS',axis,'clipboard and CSV through the desktop, one changed reading flagged')
 }
 assert.deepEqual(ui.errors,[])
 assert.deepEqual(requests,[])
}finally{await ui.close()}
