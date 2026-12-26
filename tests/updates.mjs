import assert from 'node:assert/strict'
import {renderer} from './renderer.mjs'
import path from 'node:path'

const ui=await renderer({width:1264,height:832,dir:'.test-output/updates'})
const {page:p,memory,shot}=ui
const dialog=p.getByRole('dialog')
const button=(name,where=dialog)=>where.getByRole('button',{name,exact:true})
const click=(name,where)=>button(name,where).click()
const key=key=>p.keyboard.press(key)
const phase=s=>dialog.locator('[data-phase="'+s+'"]').waitFor()
const copied=()=>p.evaluate(()=>window.exampleClipboard)
const open=async()=>{await key('Control+,');await click('App updates');await dialog.locator('.updateNotice').waitFor()}
const fits=async()=>assert(await dialog.evaluate(d=>[d,...d.querySelectorAll('.modalBody,.modalFoot')].every(n=>n.clientWidth+1>=n.scrollWidth)))
const choose=async v=>dialog.getByLabel('AI app').selectOption(v)

let state='idle',fail=false
const calls=[]
const testVersion='1.0.2'
memory.installedVersion='1.0.1'
const notes=['Compare local and saved stems on the same drawing.', 'Opening a recovered drawing keeps its original fit.', 'Review the updated fabrication notes before you print.']
memory.onUpdate=(cmd,args)=>{
 calls.push({cmd,args})
 if(cmd==='updateCheck')state='checking'
 if(cmd==='updateDownload')state='downloading'
 if(cmd==='updateCancel')state='idle'
 if(cmd==='updateLocal')state='verifying'
 if(cmd==='updateInstall'){
    if(fail){state='error';throw Error('A package file changed. Your bike is safe.')}
    return true
 }
 return {state,channel:'Stable',changes:notes,message:state==='error'?'GitHub could not be reached.':null,
   ...(['available','downloading','verifying','testing','ready'].includes(state)?{version:testVersion,size:39496242,bytes:15111320,files:14}:{bytes:0})}
}
try{
 // The test never changes the Windows clipboard or registers a real server.
 await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
   writeText:async text=>{if(window.denyClipboard)throw Error('manual');window.exampleClipboard=text}
 }}))
 memory.mcpPath=String.raw`C:\Bike projects\Builder's shop\Velodraft\velodraft-mcp.exe`
 await ui.load()
 await click('AI access off',p)
 await click('Connect your AI')
 await click('Copy path')
 assert.equal(await copied(),memory.mcpPath)
 await fits()
 await shot('connect')
 await click('Copy setup link')
 assert.equal(await copied(),'https://github.com/RedOctober357/velodraft/blob/main/docs/connect-ai.md')
 await choose('claude')
 await click('Copy JSON')
 assert.deepEqual(JSON.parse(await copied()),{mcpServers:{velodraft:{command:memory.mcpPath,args:[]}}})
 await shot('claude')
 await choose('cli')
 await click('Copy command')
 assert.equal(await copied(),"codex mcp add velodraft -- '"+memory.mcpPath.replaceAll("'","''")+"'")
 await choose('vscode')
 await click('Copy command')
 assert.equal(await copied(),'"'+memory.mcpPath+'"')
 await choose('other')
 await click('Copy prompt')
 assert.match(await copied(),/list_standards/)
 assert(!memory.shared)
 await p.evaluate(()=>window.denyClipboard=true)
 await click('Copy path')
 const manual=dialog.getByLabel('Copy manually')
 await manual.waitFor()
 assert.equal(await manual.inputValue(),memory.mcpPath)
 await p.waitForTimeout(80)
 assert(await manual.evaluate(e=>e.selectionStart===0&&e.selectionEnd===e.value.length))
 await click('AI access')
 await dialog.getByRole('switch',{name:/Share this design/}).click()
 await p.waitForTimeout(100)
 assert(memory.shared)
 await key('Escape')
 memory.mcpPath=undefined
 await ui.load()
 await key('Control+k')
 await p.getByLabel('Search tools and instructions').fill('connect your ai')
 await click('Connect your AI')
 await dialog.getByText(/Couldn’t find velodraft-mcp.exe/).waitFor()
 assert.equal(await button('Copy path').count(),0)
 await key('Escape')
 assert.deepEqual(calls,[])
 console.log('PASS client setup, paths, offline help, no auto-share, manual copy, missing server')
 await open()
 await phase('idle')
 assert(calls.every(c=>c.cmd==='updateStatus'))
 await shot('idle')
 await click('Check for updates')
 await phase('checking')
 state='current'
 await phase('current')
 await click('Check for updates')
 await phase('checking')
 state='error'
 await phase('error')
 await dialog.getByText(/GitHub could not/).waitFor()
 await click('Try again')
 await phase('checking')
 state='available'
 await phase('available')
 await shot('available')
 await click('Download & verify')
 await phase('downloading')
 assert(await dialog.getByRole('progressbar').isVisible())
 await click('Cancel')
 await phase('idle')
 await click('Install from ZIP…')
 await phase('verifying')
 state='testing'
 await phase('testing')
 await key('Escape')
 state='ready'
 await open()
 await phase('ready')
 await click('Discard download')
 await phase('idle')
 await key('Escape')
 console.log('PASS no network in diagnostic mode, manual consent, current, retry, download, cancel, local ZIP and reopen')
 const reach=p.getByLabel('Reach',{exact:true}).first()
 await reach.fill('467');await reach.press('Enter')
 await p.waitForTimeout(250)
 assert(memory.title.dirty)
 state='ready'
 await p.setViewportSize({width:970,height:640})
 await key('Control+k')
 await p.getByLabel('Search tools and instructions').fill('check for updates')
 await click('App updates')
 await phase('ready')
 await fits()
 await shot('save-first')
 assert.equal(await button('Install & restart').count(),0)
 memory.cancelSave=true
 await click('Save bike')
 await p.waitForTimeout(130)
 assert(await button('Save bike').isVisible())
 assert(!calls.some(c=>c.cmd==='updateInstall'))
 memory.cancelSave=false
 await click('Save bike')
 await button('Install & restart').waitFor()
 assert.equal(memory.saved.design.g.reach,467)
 assert(!calls.some(c=>c.cmd==='updateInstall'))
 await fits()
 await p.setViewportSize({width:1264,height:832})
 await shot('ready')
 fail=true
 await click('Install & restart')
 await phase('error')
 await dialog.getByText(/package file changed/).waitFor()
 assert.equal(memory.saved.design.g.reach,467)
 await key('Escape')
 fail=false;state='ready'
 await open()
 await click('Install & restart')
 await dialog.getByText(/Backing up and restarting/).waitFor()
 await key('Escape')
 assert(await dialog.isVisible())
 const installs=calls.filter(c=>c.cmd==='updateInstall')
 assert.equal(installs.length,2)
 for(const {args} of installs)assert.deepEqual(args,{version:testVersion,path:path.join(memory.dir,'drawing.velo')})
 memory.updated=true
 memory.launch={doc:memory.saved,path:installs[0].args.path}
 await ui.load()
 await p.getByText(/Updated to Velodraft/).waitFor()
 assert.equal(await reach.inputValue(),'467')
 assert.deepEqual(ui.errors,[])
 console.log('PASS compact layout, unsaved guard, canceled save, separate restart, rollback message, reopen')
 const checks=()=>calls.filter(c=>c.cmd==='updateCheck').length
 const untilCheck=async()=>{
   for(let i=0;i<50&&!checks();i++)await p.waitForTimeout(60)
   assert.equal(checks(),1)
 }
 calls.length=0
 memory.checkStartup=true
 await ui.load()
 await p.waitForTimeout(1250)
 assert.equal(checks(),0,'skip first launch after restart')
 memory.updated=false
 state='idle'
 await ui.load()
 await untilCheck()
 state='available'
 await phase('available')
 assert.equal(await dialog.getByRole('heading',{name:'What’s new in '+testVersion}).count(),1)
 assert.deepEqual(await dialog.locator('.updateChanges li').allTextContents(),notes)
 await fits()
 assert.equal(await dialog.getAttribute('aria-label'),'Velodraft update available')
 assert.match(await dialog.locator('.updateNotice').innerText(),/Velodraft 1\.0\.2\s+Installed 1\.0\.1 · 37\.7 MB download/)
 assert.equal(await button('App backups').count(),0)
 assert.equal(await button('Install & restart').count(),0)
 assert(await button('Later').evaluate(e=>document.activeElement===e))
 assert.deepEqual(calls.map(c=>c.cmd),['updateCheck','updateStatus'],'show the checked offer without a second request')
 await shot('startup')
 await key('Tab')
 assert(await button('Download & verify').evaluate(e=>document.activeElement===e))
 await key('Tab')
 assert(await button('Close').evaluate(e=>document.activeElement===e))
 await key('Shift+Tab')
 assert(await button('Download & verify').evaluate(e=>document.activeElement===e))
 assert(!calls.some(c=>['updateInstall','updateDownload'].includes(c.cmd)))
 await click('Later')
 await p.waitForTimeout(1200)
 assert.equal(await dialog.count(),0)
 assert.equal(checks(),1)
 await open()
 await phase('available')
 assert.equal(await dialog.getAttribute('aria-label'),'App updates','manual controls restored after Later')
 assert.equal(await button('App backups').count(),1)
 const toggle=dialog.getByRole('switch',{name:/Check for updates at startup/})
 assert.equal(await toggle.getAttribute('aria-checked'),'true')
 await toggle.click()
 await p.waitForTimeout(600)
 assert.equal(memory.prefs.checkUpdates,false)
 state='idle';calls.length=0
 await ui.load()
 await p.waitForTimeout(1350)
 assert.deepEqual(calls,[])
 await open()
 await phase('idle')
 await click('Check for updates')
 await phase('checking')
 state='current'
 await phase('current')
 await toggle.click()
 await p.waitForTimeout(600)
 assert.equal(memory.prefs.checkUpdates,true)
 console.log('PASS startup highlights, Later, opt out persists, manual check still works')
 for(const outcome of ['current','error']){
    calls.length=0
    await ui.load()
    await untilCheck()
    state=outcome
    await p.waitForTimeout(1300)
    assert.equal(await dialog.count(),0)
    assert.equal(checks(),1)
    assert.deepEqual(calls.map(c=>c.cmd),['updateCheck','updateStatus'])
 }
 // An offline request failed. When the OS reconnects, retry once and
 // offer the new release. A hidden menu must not block the popup.
 const reconnect=()=>p.evaluate(()=>window.dispatchEvent(new Event('online')))
 await p.evaluate(()=>{
   const menu=document.createElement('div')
   menu.setAttribute('role','menu')
   menu.hidden=true
   document.body.append(menu)
 })
 const shortNotes=[...notes]
 notes.push(...Array.from({length:5},()=>notes[0].repeat(5)))
 await reconnect()
 await reconnect()
 for(let i=0;i<50&&checks()<2;i++)await p.waitForTimeout(60)
 assert.equal(checks(),2)
 state='available'
 await phase('available')
 await p.setViewportSize({width:970,height:580})
 const longNotes=await dialog.evaluate(d=>{
    const body=d.querySelector('.modalBody'),list=d.querySelector('.updateChanges ul')
    return body.scrollHeight>body.clientHeight&&list.scrollHeight<=list.clientHeight+1&&
      d.querySelector('.modalFoot').getBoundingClientRect().bottom<=window.innerHeight
 })
 assert(longNotes,'long notes have one scroll area with the actions always visible')
 await fits()
 assert(!calls.some(c=>['updateInstall','updateDownload'].includes(c.cmd)))
 await click('Download & verify')
 await phase('downloading')
 assert.equal(await dialog.getAttribute('aria-label'),'App updates')
 assert.equal(calls.filter(c=>c.cmd==='updateDownload').length,1)
 assert(!calls.some(c=>c.cmd==='updateInstall'))
 await click('Cancel')
 await phase('idle')
 await key('Escape')
 await reconnect()
 await p.waitForTimeout(900)
 assert.equal(checks(),2)
 await p.setViewportSize({width:1264,height:832})
 notes.splice(0,notes.length,...shortNotes)
 console.log('PASS offline reconnect, hidden menus, compact prompt, long notes and explicit download')
 calls.length=0
 await ui.load()
 await untilCheck()
 await reach.focus()
 state='available'
 await p.waitForTimeout(1100)
 assert.equal(await dialog.count(),0,'do not steal focus')
 await reach.blur()
 await key('Control+,')
 await button('App updates').waitFor()
 await p.waitForTimeout(1150)
 assert.equal(await dialog.locator('.updateNotice').count(),0,'keep Settings open')
 await key('Escape')
 await p.locator('main').evaluate(()=>document.activeElement.blur())
 await phase('available')
 assert.equal(checks(),1)
 await key('Escape')
 // Starting a manual check takes over. Closing it during a check must
 // not leave a second modal waiting in the background.
 calls.length=0
 await ui.load()
 await untilCheck()
 await open()
 await phase('checking')
 await key('Escape')
 state='available'
 await reconnect()
 await p.waitForTimeout(1250)
 assert.equal(await dialog.count(),0)
 assert.equal(checks(),1)
 memory.recover=[memory.launch];memory.launch=undefined
 calls.length=0
 await ui.load()
 await untilCheck()
 state='available'
 await p.waitForTimeout(1250)
 assert.equal(await dialog.count(),1)
 assert.equal(await dialog.locator('.updateNotice').count(),0,'do not interrupt recovery')
 assert(!calls.some(c=>['updateInstall','updateDownload'].includes(c.cmd)))
 assert.deepEqual(ui.errors,[])
 console.log('PASS silent current/offline startup, active input, settings and recovery take priority')
}finally{await ui.close()}
