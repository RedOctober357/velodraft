import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'

// Disk, font embedding and IPC can finish well after a click on a busy host.
export async function waitForSave(done){
 const start=Date.now()
 while(!done()){
   assert(Date.now()-start<15000,'The expected export or save was not recorded.')
   await delay(30)
 }
}

// Hold just the recomputation preceding Save as new bike. The caller can
// change the highlighted policy or the measured blank before it resolves.
export async function deferCopy(page,cmd){
 await page.evaluate(cmd=>{
   const bridge=window.testBridge
   window.testBridge=async (key,args)=>{
     const result=await bridge(key,args)
     if(key===cmd&&args.copy){
       await new Promise(resolve=>{window.replyToCopy=resolve})
       window.testBridge=bridge
     }
     return result
   }
 },cmd)
 const button=page.getByRole('button',{name:'Save as new bike',exact:true})
 await button.click()
 await page.waitForFunction(()=>typeof window.replyToCopy==='function')
 return async ()=>{
   await page.evaluate(()=>{window.replyToCopy();delete window.replyToCopy})
   await page.waitForFunction(()=>!!Array.from(document.querySelectorAll('button')).find(b=>b.innerText==='Save as new bike'&&!b.disabled))
 }
}
