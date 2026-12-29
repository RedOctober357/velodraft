// Integration harness for the compiled UI with the real solver on stdio.
// Uses a disposable headless test instance. No HTTP server or user profile.
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
export async function renderer({kernel=false,width=1536,height=960,scale=1,dir='.test-output',launch,engine=process.env.VELODRAFT_TEST_ENGINE||'target/debug/engine.exe'}={}){
 await mkdir(dir,{recursive:true})
 const child=spawn(path.resolve(engine),[],{windowsHide:true,stdio:['pipe','pipe','inherit']})
 const lines=createInterface({input:child.stdout})
 const queue=[]
 lines.on('line',s=>{const r=JSON.parse(s),[ok,no]=queue.shift();if(r.error)no(Error(r.error));else ok(r.value)})
 const call=(cmd,args={})=>new Promise((ok,no)=>{queue.push([ok,no]);child.stdin.write(JSON.stringify({cmd,args})+'\n')})
 const locations=[process.env.BROWSER_PATH,'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe']
 const browser=await chromium.launch({headless:true,executablePath:locations.find(f=>f&&existsSync(f))})
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale})
 const errors=[]
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 page.on('console',m=>{if(['warning','error'].includes(m.type())){console.log(m.type(),m.text().slice(0,220));if(m.type()==='error')errors.push(m.text())}})
 const version=JSON.parse(await readFile('package.json','utf8')).version
 const memory={exports:[],launch,dir}
 await page.exposeFunction('testBridge',async(cmd,args)=>{
   if(cmd.startsWith('feedback')&&memory.onFeedback)return memory.onFeedback(cmd,args)
   if(cmd.startsWith('update')&&cmd!=='update'&&memory.onUpdate)return memory.onUpdate(cmd,args)
   if(cmd==='feedbackList')return {items:[]}
   if(cmd==='updateCheck')return {state:'current',bytes:0}
   if(cmd==='boot')return {version:memory.installedVersion??version,recover:memory.recover,mcpPath:memory.mcpPath,updated:memory.updated,recent:[],prefs:memory.prefs||{},hasExamples:!!memory.example,exercises:memory.example?[memory.example,memory.slider,...memory.exercises||[]].filter(Boolean).map(d=>d.name):[],hasGuide:!!memory.guide,launch:memory.launch,test:!memory.checkStartup,aiFolder:'AI projects'}
   if(cmd==='export'){
    const out=path.join(dir,args.name+'.'+args.ext)
    await writeFile(out,Buffer.from(args.base64,'base64'));memory.exports.push(out);return out
   }
   if(cmd==='title'||cmd==='draft'||cmd==='prefs'){memory[cmd]=args[cmd]||args;return true}
   if(cmd==='packetShare'){
     memory.packetTicket='feed-'+Date.now().toString(16).padStart(13,'0')
     memory.packetChecks=structuredClone(args.manifest)
     return {ticket:memory.packetTicket}
   }
   if(cmd==='packetRenew'){if(memory.packetTicket!==args.ticket)throw Error('No active packet');return true}
   if(cmd==='packetStop'){
     if(memory.packetTicket===args.ticket){memory.packetTicket=null;memory.packetChecks=null}
     return true
   }
   if(cmd==='share'){memory.shared=args.doc;memory.sharedShop=args.shop;return {token:'demo'}}
   if(cmd==='shareOff'){memory.shared=null;memory.sharedShop=null;return true}
   if(cmd==='poll')return memory.proposal||null
   if(cmd==='resolve'){memory.proposal=null;return true}
   if(cmd==='save'){
     if(memory.cancelSave)return null
     if(args.path&&memory.lastSave){
       memory.history??=[]
       memory.history.unshift({doc:memory.lastSave,id:'save'+memory.history.length,archivedAt:Date.now(),legacy:false})
     }
     memory.lastSave=structuredClone(args.doc)
     memory.saved=structuredClone(args.doc)
     return path.join(dir,'drawing.velo')
   }
   if(cmd==='previousList')return (memory.history??[]).map(({doc,...info})=>info)
   if(cmd==='previousRead'){
     const item=memory.history?.find(q=>q.id===args.id)
     if(!item?.doc)throw Error('That revision is unavailable.')
     return item.doc
   }
   if(cmd==='readWorkshop'){
     if(!memory.workshop)return null
     await call('check_workshop',memory.workshop)
     return memory.workshop
   }
   if(cmd==='restoreWorkshop'){
     await call('check_workshop',args.target)
     memory.previousShop={shop:args.prefs.shop,print:args.prefs.print}
     return 'Workshop backups/before.json'
   }
   if(cmd==='keepHardware'){
      memory.references??=new Map()
      const key='test-'+(memory.referenceId=(memory.referenceId||0)+1)
      memory.references.set(key,structuredClone(args.models))
      return {key,count:args.models.length}
   }
   if(cmd==='readHardware'){
      if(!memory.references?.has(args.key))throw Error('Saved model unavailable.')
      return structuredClone(memory.references.get(args.key))
   }
   if(cmd==='retireHardware'){memory.references?.delete(args.key);return null}
   if(cmd==='photo')return memory.photo||null
   if(cmd==='collection'){
     if(args.action==='clear')memory.cards=[]
     return {run:'test',offset:0,count:memory.cards?.length||0,busy:false,skipped:0,list:memory.cards||[],folder:memory.cards?.length?'Sample frames':''}
   }
   if(cmd==='collectionRead')return memory.projects?.[args.target]
   if(cmd==='guideBook'){memory.openedGuide=true;return true}
   if(cmd==='practice')return {doc:[memory.example,memory.slider,...memory.exercises||[]].find(d=>d?.name===args.exercise),source:'Example.velo',path:''}
   if(cmd==='open')return args.target&&memory.projects?.[args.target]?{doc:memory.projects[args.target],source:args.target,path:''}:memory.open||null
   if(cmd==='ready'){memory.ready=true;return true}
   if(['shareOff','openFolder','openReference','openReleases','openAISetup','quit','report'].includes(cmd))return true
   if(cmd==='solve'&&memory.solveDelay)await new Promise(done=>setTimeout(done,memory.solveDelay))
   return call(cmd,args)
 })
 page.setDefaultTimeout(12500)
 // Starting a new bundled editor can take longer than a single UI action
 // while Windows is linking the desktop build or a model is being exported.
 page.setDefaultNavigationTimeout(45000)
 const shot=async(name)=>{
   await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(140)
   const filepath=path.resolve(dir,name+'.png')
   await page.screenshot({path:filepath,animations:'disabled'})
   console.log(path.basename(filepath));return filepath
 }
 // A test-only origin serves exactly the same worker and module as
 // the local Windows protocol. Every request is intercepted in memory.
 if(kernel)await page.route('**/*',async route=>{
    const f=new URL(route.request().url()),name=f.pathname.slice(1)
    if(f.origin!=='https://velodraft.test'||!['app.js','index.html','app.css','step-worker.js','occt-wasm.wasm'].includes(name))return route.abort()
    const headers=name==='step-worker.js'?{'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-eval'; connect-src 'self'"}:{}
    await route.fulfill({path:path.resolve('dist',name),headers})
 })
 const load=async()=>{await page.goto(kernel?'https://velodraft.test/index.html':pathToFileURL(path.resolve('dist/index.html')).href);await page.locator('#design-svg').waitFor()}
 // A final render can still enqueue a solve during page teardown. Keep the
 // solver available until Playwright has stopped sending bridge calls.
 const close=async()=>{try{await browser.close()}finally{child.stdin.end()}}
 return {page,memory,call,shot,close,load,errors}
}
