import assert from 'node:assert/strict'
import {renderer} from './renderer.mjs'
import {feedbackDesk,drag} from './feedback-desk.mjs'
import {PNG} from 'pngjs'
import {readFile} from 'node:fs/promises'

const spec=JSON.parse(await readFile('src/feedback-options.json','utf8'))
for (const scale of [1,1.5,2]){
 const size={width:1248,height:816}
 const ui=await renderer({...size,scale,dir:'.test-output/feedback'})
 const {page:p,memory}=ui
 const desk=feedbackDesk(ui),modal=p.locator('dialog.fbModal')
 const click=(name,area=p)=>area.getByRole('button',{name,exact:true}).click()
 const key=k=>p.keyboard.press(k)
 const dismiss=async()=>{await key('Escape');await modal.waitFor({state:'detached'})}
 const wait=(n=160)=>p.waitForTimeout(n)
 const snap=async (label,area)=>{
   await key('Control+Shift+k')
   const plane=modal.locator('.fbSnip canvas')
   await plane.waitFor()
   const shape=await plane.evaluate(c=>[c.width,c.height])
   assert.deepEqual(shape,[size.width*scale,size.height*scale])
   const a=area?[area.x/size.width,area.y/size.height]:[.46,.2],b=area?[(area.x+area.width)/size.width,(area.y+area.height)/size.height]:[.86,.7]
   await drag(p,'.fbSnip canvas',a,b)
   await modal.locator('textarea[maxlength="2000"]').waitFor()
   const crop=modal.locator('.fbCanvasBox canvas')
   const [width,height,depth]=await crop.evaluate(c=>{
     const p=c.getContext('2d').getImageData(0,0,c.width,c.height)
     return [c.width,c.height,new Set(new Uint32Array(p.data.buffer)).size]
   })
   assert(Math.abs(width-size.width*(b[0]-a[0])*scale)<3&&Math.abs(height-size.height*(b[1]-a[1])*scale)<3&&depth>42)
   await modal.locator('textarea[maxlength="2000"]').fill(label)
   await key('Control+Enter')
   await modal.locator('.fbReceipt').waitFor()
   const item=Array.from(desk.local.values()).at(-1).payload
   assert(spec.areas.includes(item.context.area)&&spec.tools.includes(item.context.tool))
   assert.equal(item.context.scale,scale*100)
   assert.equal(item.note,label)
   const output=PNG.sync.read(Buffer.from(item.image,'base64'))
   assert.equal(output.width,width)
   assert.equal(output.height,height)
   await dismiss()
   console.log('PASS',scale*100+'%',label,depth,'colors',item.context.area,item.context.tool)
   return item
 }
 try{
   await ui.load()
   await p.evaluate(()=>document.fonts.ready)
   if(scale===1){
     const scrolled=await p.locator('input[aria-label=Reach]').first().evaluate(el=>{
        while(el&&!(el.scrollHeight>el.clientHeight+35&&['auto','scroll'].includes(getComputedStyle(el).overflowY)))el=el.parentElement
        if(!el)return 0
        el.dataset.fbScroll='yes'
        el.scrollTop=96
        return el.scrollTop
     })
     assert(scrolled>0)
     await p.getByTitle('Project menu',{exact:true}).click()
     await p.locator('.filemenu').waitFor()
     await snap('Menu and inspector')
     await p.locator('.filemenu').waitFor()
     assert.equal(await p.locator('[data-fb-scroll]').evaluate(e=>e.scrollTop),scrolled)
     await p.locator('.catch').first().click({position:{x:760,y:594}})
     await p.getByTitle('Inspect frame in 3D').click()
     await p.locator('.modelViewport canvas').waitFor()
     await wait(630)
     const item=await snap('3D assembly')
     assert.equal(item.context.tool,'3D view')
     await click('2D drawing')
   }else if(scale===1.5){
     await click('Notching')
     await p.getByLabel('Notch tube',{exact:true}).selectOption('tt')
     await p.locator('.sawBar').first().waitFor()
     await wait(430)
     const mill=await snap('Top tube at the mill')
     assert.equal(mill.context.tool,'Top tube')
     assert.equal(mill.context.end,'')
     const b=await p.locator('[data-feedback-setup=B] .angleline').boundingBox()
     const right=await snap('Only the B setup',b)
     assert.equal(right.context.end,'B')
     await click('Setup PDF')
     await p.locator('.bookleaf').waitFor()
     await wait(400)
     const paper=await snap('Setup preview')
     await p.locator('.bookleaf').waitFor()
     assert.equal(paper.context.area,'Print & export')
   }else{
     await click('Suspension')
     const start=p.locator('.motionStart')
     await start.locator('.motionList button').filter({hasText:'Horst four-bar'}).click()
     await start.locator('[data-motion=horst]').waitFor()
     await click('Use this layout',start)
     await p.locator('.motionPointTable').waitFor()
     // Exercise a browser frame timestamp that precedes the click.
     await p.evaluate(()=>{
       const next=window.requestAnimationFrame.bind(window)
       window.requestAnimationFrame=callback=>next(t=>callback(t-180))
     })
     await p.getByTitle('Play travel').click()
     await p.getByTitle('Pause travel').waitFor()
     await wait(300)
     const item=await snap('Moving Horst layout')
     assert.equal(item.context.area,'Suspension')
     await p.getByTitle('Pause travel').click()
     assert.equal(memory.saved,undefined)
   }
   assert(!desk.calls.some(x=>['feedbackSend','feedbackPoll','feedbackInbox','feedbackRemote'].includes(x.cmd)))
   assert.deepEqual(ui.errors,[])
 } catch(e){
   await ui.shot('failure-'+scale)
   throw e
 } finally{await ui.close()}
}
