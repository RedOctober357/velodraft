// Synthetic shop fixtures, the real headless solver and the packaged UI.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {renderer} from './renderer.mjs'

const ui=await renderer({width:1440,height:940,dir:'.test-output/derive-stays'})
const {page:p,call,memory}=ui
p.setDefaultTimeout(14000)
const box=p.getByRole('dialog',{name:'Derive stay bends'})
const button=name=>box.getByRole('button',{name,exact:true})
const field=name=>box.getByLabel(name,{exact:true})
const apply=box.locator('.modalFoot .primary')
const cards=box.locator('.deriveCards button')
const table=box.locator('.deriveFeed table')
const warn=box.locator('.deriveWarn')
const digits=n=>n.toFixed(2)
const shop=JSON.parse(await readFile('src/workshop.json','utf8')).shop
const fixture=(edit={})=>({...shop,dies:[{...shop.dies[0],...edit}]})
const launch=async(doc,rack=fixture())=>{
 // Complete the previous workspace teardown before installing the next rack.
 await p.goto('about:blank')
 memory.launch={doc,path:''}
 memory.prefs={shop:rack}
 await ui.load()
 await p.keyboard.press('Control+k')
 const search=p.getByLabel('Search tools and instructions',{exact:true})
 await search.fill('Derive stay bends')
 await search.press('Enter')
 await box.waitFor()
 await field('Bends').selectOption('1')
}
const run=async()=>{
 await button('Find bend plans').click()
 await cards.first().waitFor()
}
const save=async()=>{
 memory.saved=null
 await p.keyboard.press('Control+s')
 for(let i=0;i<150&&!memory.saved;i++)await p.waitForTimeout(40)
 assert.ok(memory.saved)
 return memory.saved
}
const noMarks=async(re,applicable=false)=>{
 assert.equal(await warn.isVisible(),true,await box.innerText())
 assert.match(await warn.textContent(),re)
 assert.equal(await apply.isEnabled(),applicable)
 assert.equal(await table.count(),0,'Withhold the entire schedule on a held pair')
 assert.doesNotMatch(await box.innerText(),/Cut blank|Roll stock|Pointer|Released/)
}
const fits=async()=>{
 const clipped=await box.evaluate(el=>[...el.querySelectorAll('.deriveSetup,.deriveMain,.deriveCards,.modalFoot,.deriveFeed')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.className))
 assert.deepEqual(clipped,[])
 const primary=await apply.boundingBox()
 assert.ok(primary&&primary.y+primary.height<=p.viewportSize().height)
}
try{
 const doc=await call('new',{bike:'trail'})
 const update=(project,patch)=>call('update',{doc:project,patch})
 const solve=project=>call('solve',{design:project.design,choices:project.hardware.choices})
 const before=await solve(doc)
 const dieIds=[shop.dies[0].id]
 const expected=await call('derive_stay_bends',{doc,tube:'cs',count:2,dieIds,shop:fixture()})
 const best=expected.options[0],right=best.hands[0]
 assert.ok(best.matches&&best.patch&&best.hands.length===2)
 await launch(doc)
 await field('Bends').selectOption('2')
 await run()
 await table.waitFor()
 assert.equal(await apply.innerText(),'Apply to both stays')
 assert.equal(await table.locator('tbody tr').count(),2)
 assert.ok((await box.innerText()).includes('Cut blank '+digits(right.schedule.cutLength)+' mm'))
 assert.doesNotMatch(await table.innerText(),/Scale|Pointer/,'Nominal radius has no machine corrections')
 assert.match(await table.innerText(),/CW|Flip|Hold/)
 for(const row of right.schedule.rows){
    const cells=await table.locator('tbody tr').nth(row.i-1).locator('td').allTextContents()
    assert.equal(cells[1],digits(row.mark))
    assert.equal(cells[2],digits(row.feed))
    assert.equal(cells[4],digits(row.turn)+'°')
 }
 await fits()
 await ui.shot('comparison')
 await button('Non-drive').click()
 await button('Side').click()
 assert.equal(await field('Stay to derive').inputValue(),'csL')
 await box.getByRole('img',{name:/Non-drive stay comparison · side/}).waitFor()
 assert.match(await box.locator('.deriveFeed').innerText(),/Non-drive · A → B/)
 assert.doesNotMatch(await box.locator('.deriveGaps').innerText(),/Ring 1/)
 if(await cards.count()>1){
    await cards.nth(1).click()
    assert.equal(await cards.nth(1).getAttribute('aria-pressed'),'true')
    await cards.first().click()
 }
 await field('Stay to derive').selectOption('cs')
 assert.equal(await button('Drive').getAttribute('aria-pressed'),'true')
 await apply.click()
 await box.waitFor({state:'hidden'})
 const changed=await save()
 // JSON file and browser IPC normalize the solver’s -0 rise to 0.
 assert.deepEqual(changed.design.tubes.cs.bends,JSON.parse(JSON.stringify(best.patch.tubes.cs.bends)))
 const after=await solve(changed)
 for(const id of ['cs','csL']){
   for(const end of ['a','b'])assert.deepEqual(after.tubes[id][end],before.tubes[id][end])
   assert.equal(after.tubes[id].bends.length,2)
 }
 await p.keyboard.press('Control+z')
 assert.deepEqual((await save()).design.tubes.cs,doc.design.tubes.cs)
 console.log('PASS paired stay preview, both projections, cut blank ceiling, bend marks, fixed endpoints, Apply and Undo')

 await launch(doc)
 await run()
 await field('Rear tire').fill('100')
 assert.equal(await apply.isDisabled(),true,'A pending edit must hide the old proposal before blur')
 assert.equal(await table.count(),0)
 await field('Rear tire').press('Enter')
 assert.equal(await field('Rear tire').inputValue(),'100')
 await run()
 await noMarks(/tire gap is .* short/)
 await button('Enter radius').click()
 assert.equal(await cards.count(),0)
 await field('Rear tire').fill('5')
 await field('Rear tire').press('Enter')
 await run()
 await table.waitFor()
 assert.doesNotMatch(await table.innerText(),/Pointer|Scale/)
 await button('Cancel').click()
 assert.deepEqual((await save()).design.tubes.cs,doc.design.tubes.cs)
 await launch(doc,fixture({diameter:45}))
 await button('Saved dies').click()
 await box.getByRole('checkbox').first().check()
 await run()
 await noMarks(/Check OD at bend/)
 assert.match(await cards.first().innerText(),/Limits missed/)
 await ui.shot('wrong-die')
 console.log('PASS immediate invalidation, impossible clearance, manual radius, cancel and die mismatch with positive margin')

 const draft=await update(doc,{framePart:{slot:'dropout',id:'ds1001'}})
 await launch(draft)
 await run()
 await noMarks(/End contour on hold/,true)
 assert.match(await apply.innerText(),/Apply trial/)
 await button('Non-drive').click()
 await noMarks(/End contour on hold/,true)
 assert.match(await warn.innerText(),/Non-drive · End contour on hold/)
 await ui.shot('draft')
 const tested=(lo,hi)=>fixture({comp:1,adjust:1.5,test:{first:{set:lo+1,measured:lo},second:{set:hi+1,measured:hi},pointer:{set:41.5,measured:40}}})
 await launch(doc,tested(51,60))
 await run()
 await noMarks(/outside your test angles/,true)
 const rack=tested(3,38)
 rack.schedule={...rack.schedule,reverse:true}
 rack.dieClock=270
 await launch(doc,rack)
 await run()
 await table.waitFor()
 const feed=box.locator('.deriveFeed')
 assert.match(await feed.innerText(),/Drive · B → A/)
 assert.match(await feed.innerText(),/BB shell|BB axis/)
 const cells=await table.locator('tbody tr').first().locator('td').allTextContents()
 assert.equal(cells[3],'Flip 180°')
 assert.equal(+cells[5],+(+cells[1]+1.5).toFixed(2))
 assert.equal(parseFloat(cells[6]),+(parseFloat(cells[4])+1).toFixed(2))
 await button('Bender preview').click()
 await button('Back to plans').waitFor()
 await fits()
 await ui.shot('bender')
 await button('Back to plans').click()
 await button('Bender preview').waitFor()
 console.log('PASS draft cuts and extrapolated corrections withheld, tested reverse B-to-A feed, pointer, stock flip and scale')

 const independent=await update(doc,{g:{asymmetric:true}})
 const single=await update(independent,{framePart:{slot:'yoke',id:'cobra-v9'}})
 await p.setViewportSize({width:970,height:640})
 await launch(single)
 await field('Stay to derive').selectOption('csL')
 assert.equal(await field('Chainring').count(),0)
 await run()
 await table.waitFor()
 assert.match(await box.locator('.deriveFacts').innerText(),/→ BB shell/)
 assert.equal(await apply.innerText(),'Apply to non-drive stay')
 await fits()
 await ui.shot('compact')
 await apply.click()
 await box.waitFor({state:'hidden'})
 const edited=await save()
 assert.deepEqual(edited.design.tubes.cs,single.design.tubes.cs)
 assert.notDeepEqual(edited.design.tubes.csL.bends,single.design.tubes.csL.bends)
 await launch(await update(doc,{g:{armMode:'flat',crankCheckStart:160,crankCheckEnd:120}}))
 await button('Find bend plans').click()
 await box.getByText(/valid inner and outer crank sweep/).waitFor()
 assert.ok(await apply.isDisabled())
 assert.equal(await table.count(),0)
 assert.deepEqual(ui.errors,[])
 console.log('PASS compact independent non-drive setup, single-sided yoke, missing crank protection')
}catch(e){
 await ui.shot('failure')
 if(await box.isVisible())console.error((await box.innerText()).slice(-1300))
 throw e
}finally{await ui.close()}
