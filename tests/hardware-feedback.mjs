import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {renderer} from './renderer.mjs'
import {feedbackDesk,drag} from './feedback-desk.mjs'
const options=JSON.parse(await readFile('src/feedback-options.json','utf8'))
const ui=await renderer({width:1270,height:825,scale:1.25,dir:'.test-output/hardware-feedback'})
const {page:p,memory}=ui
const desk=feedbackDesk(ui),modal=p.locator('dialog.fbModal')
const click=(name,area=p)=>area.getByRole('button',{name,exact:true}).click()
const backend=memory.onFeedback
memory.onFeedback=async(cmd,args)=>{
  if(cmd==='feedbackSave'&&args.payload.context){
    const c=args.payload.context
    if(!options.areas.includes(c.area)||!options.tools.includes(c.tool)||!['mm','in'].includes(c.units)||!['A','B',''].includes(c.end)||c.scale<25||c.scale>1000)throw Error('Invalid screen details')
  }
  return backend(cmd,args)
}
try{
 await ui.load()
 await click('Frame',p.locator('.rail'))
 for(const side of ['Dropout','Yoke']){
   await click(side+'s')
   await click(side+' model')
   const list=p.locator('.hnFlyout')
   await list.waitFor()
   await p.keyboard.press('Home')
   await p.keyboard.press('ArrowDown')
   const box=await list.boundingBox()
   assert.ok(box.x+box.width<=1270&&box.y+box.height<=825)
   const verify=await list.locator('.hnList').evaluate(l=>{
     const rect=n=>n.getBoundingClientRect()
     const visible=l.querySelector('button.hot')
     const heading=visible.closest('[role="group"]').querySelector('.hnHead')
     return {indent:rect(visible.querySelector('span')).left-rect(heading.querySelector('strong')).left,
       safe:rect(visible).top>=rect(heading).bottom-.5,wide:l.scrollWidth-l.clientWidth}
   })
   assert.ok(verify.indent>=15&&verify.wide<=1&&verify.safe,JSON.stringify(verify))
   await ui.shot(side.toLowerCase()+'-groups')
   await p.keyboard.press('Control+Shift+k')
   await modal.locator('.fbSnip canvas').waitFor()
   await drag(p,'.fbSnip canvas',[box.x/1270,box.y/825],[(box.x+box.width)/1270,(box.y+box.height)/825])
   await modal.locator('textarea[maxlength="2000"]').fill('Review the '+side+' list')
   await click('Confusing',modal)
   await click('Review & send privately',modal)
   const details=modal.getByLabel(/Include screen details/)
   assert.ok(await details.isChecked())
   assert.match(await modal.innerText(),/Design · Hardware · mm · 125% display/)
   const photo=modal.getByAltText('Final marked screenshot')
   const before=await photo.getAttribute('src')
   assert.ok(before.length>4000)
   await details.uncheck()
   assert.equal(await photo.getAttribute('src'),before)
   await click('Back',modal)
   assert.equal(await details.isChecked(),false)
   await click('Review & send privately',modal)
   await details.check()
   await ui.shot(side.toLowerCase()+'-review')
   await click('Send privately · AI allowed',modal)
   await modal.locator('.fbReceipt').waitFor()
   const last=[...desk.inbox.values()].at(-1).payload
   assert.equal(last.note,'Review the '+side+' list')
   assert.ok(last.image&&last.kind==='Confusing')
   assert.deepEqual(last.context,{area:'Design',tool:'Hardware',units:'mm',end:'',scale:125})
   await p.keyboard.press('Escape')
   await modal.waitFor({state:'detached'})
 }
 assert.deepEqual(ui.errors,[])
 console.log('Manufacturer groups and model indentation · keyboard selection · both private reports accepted with context and screenshot in test inbox')
}finally{await ui.close()}
