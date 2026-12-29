// Local display settings must never enter a project or change its drawing.
// This uses the disposable renderer and a synthetic bike, including a custom bag.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {renderer} from './renderer.mjs'

const ui=await renderer({kernel:true,width:1440,height:940,dir:'.test-output/appearance'})
const {page:p,memory,call}=ui
const rail=p.locator('.rail'),settings=p.getByRole('dialog',{name:'Settings',exact:true})
const choice=settings.getByRole('group',{name:'Appearance',exact:true})
const button=(name,root=p)=>root.getByRole('button',{name,exact:true})
const click=(name,root=p)=>button(name,root).click()
const go=name=>click(name,rail)
const key=k=>p.keyboard.press(k)
const theme=mode=>p.locator('.workspace[data-theme="'+mode+'"]').waitFor()
const selected=async name=>assert.equal(await button(name,choice).getAttribute('aria-pressed'),'true')
const select=async(name,mode)=>{await click(name,choice);await theme(mode);await selected(name)}
const fits=async root=>assert.ok(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'overflow in '+root)
const drawing=()=>p.locator('#design-svg [data-drawing-main]').evaluate(el=>el.outerHTML)
const exportSvg=async()=>{
 const count=memory.exports.length
 await click('Export')
 await click('Image',p.getByRole('group',{name:'Export category'}))
 await click('SVG')
 await click('Save SVG')
 for(let i=0;i<400&&memory.exports.length===count;i++)await p.waitForTimeout(50)
 assert.equal(memory.exports.length,count+1)
 const svg=await readFile(memory.exports.at(-1),'utf8')
 assert.match(svg,/<svg/)
 await key('Escape')
 // React assigns a fresh ID to the bag clip path every time the preview
 // mounts. Keep the reference paired with its definition for comparison.
 const clip=svg.match(/<clipPath id="([^"]+-bag-cut)"/)?.[1]
 return clip?svg.replaceAll(clip,'bag-clip'):svg
}
const savedDesign=async()=>{
 memory.saved=null
 await key('Control+s')
 for(let i=0;i<100&&!memory.saved;i++)await p.waitForTimeout(40)
 assert.ok(memory.saved,'Save failed')
 return memory.saved.design
}
const persisted=async value=>{
 for(let i=0;i<100&&memory.prefs?.theme!==value;i++)await p.waitForTimeout(40)
 assert.equal(memory.prefs?.theme,value)
}
// Sample actual opaque CSS surfaces, including the portaled popup. Canvas
// resolves both legacy RGB and color-mix() in the browser's sRGB space.
const sample=async target=>target.evaluate(el=>{
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 const rgba=value=>{
  ctx.clearRect(0,0,1,1)
  ctx.fillStyle=value
  ctx.fillRect(0,0,1,1)
  return [...ctx.getImageData(0,0,1,1).data]
 }
 const luminance=([r,g,b])=>[r,g,b].map(v=>v/255)
  .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0)
 const text=luminance(rgba(getComputedStyle(el).color))
 for(let node=el;node;node=node.parentElement){
  const color=rgba(getComputedStyle(node).backgroundColor)
  if(color[3]===255){
   const bg=luminance(color)
   return {bg,ratio:(Math.max(text,bg)+.05)/(Math.min(text,bg)+.05)}
  }
 }
 throw Error('No solid background')
})
const readable=async target=>{
 const {bg,ratio}=await sample(target)
 assert.ok(bg<.24&&ratio>=4.5,target+' has background '+bg+' and contrast '+ratio)
}
const paper=async target=>assert.ok((await sample(target)).bg>.86,'Expected light drawing at '+target)
try{
 const bag={kind:'custom',width:65,points:[[20,321],[263,437],[178,335],[31,269]].map(([x,y])=>({x,y}))}
 memory.launch={doc:await call('new',{name:'Trail sample',bike:'trail',patch:{bags:[bag]}}),path:''}
 await p.emulateMedia({colorScheme:'dark'})
 await ui.load()
 await theme('light') // existing profiles keep their current light default
 const initial=await savedDesign()
 const original=await drawing(),lightSvg=await exportSvg()
 await key('Control+,')
 await selected('Light')
 await select('Dark','dark')
 await p.emulateMedia({colorScheme:'light'})
 await theme('dark')
 await readable(button('Dark',choice))
 await readable(settings.getByLabel('Decimal places',{exact:true}))
 await fits(choice)
 await p.locator('.toast').first().waitFor({state:'detached'})
 await ui.shot('settings-dark')
 await select('Windows','light')
 await p.emulateMedia({colorScheme:'dark'})
 await theme('dark')
 await selected('Windows')
 await persisted('system')
 await click('Done',settings)
 assert.ok(original===await drawing(),'Changing appearance modified the bike drawing')
 assert.deepEqual(await savedDesign(),initial)
 assert.ok(lightSvg===await exportSvg(),'The exported SVG changed with the workspace color')
 await ui.load()
 await theme('dark')
 await p.emulateMedia({colorScheme:'light'})
 await theme('light')
 await go('Settings')
 await selected('Windows')
 await select('Dark','dark')
 await click('Done',settings)
 await persisted('dark')
 await ui.load()
 await theme('dark')
 await paper(p.locator('#design-svg'))
 await readable(p.getByLabel('Reach',{exact:true}).first())
 await p.setViewportSize({width:970,height:640})
 await go('Settings')
 await click('Keyboard shortcuts',settings)
 const shortcuts=p.getByRole('dialog',{name:'Keyboard shortcuts',exact:true})
 const cap=shortcuts.locator('.wk-cap').first()
 await cap.click()
 await readable(cap)
 await key('Escape')
 await click('Done',shortcuts)
 await click('Frame family')
 await p.locator('.sr-plot').waitFor({timeout:20000})
 await paper(p.locator('.sr-plot'))
 await ui.shot('family-dark')
 await go('Geometry')
 await p.getByTitle('Inspect frame in 3D').click()
 const camera=p.getByRole('group',{name:'Frame view',exact:true})
 await fits(camera)
 for(const side of ['Drive','Non-drive'])await fits(button(side,camera))
 await click('2D drawing')
 await p.setViewportSize({width:1440,height:940})
 await go('Components')
 await p.getByLabel('Component group',{exact:true}).selectOption('Drivetrain')
 await readable(p.getByLabel('Component group',{exact:true}))
 await ui.shot('components-dark')
 await go('Frame')
 await click('Tube lengths',p.locator('.inspector'))
 await paper(p.locator('.lengthDiagram'))
 await key('Escape')

 await p.setViewportSize({width:1100,height:710})
 await click('Dropouts',p.locator('.inspector'))
 await click('Dropout model')
 const popup=p.locator('body>.hnFlyout')
 const search=popup.getByRole('combobox')
 await search.fill('strato dso22')
 await readable(search)
 await readable(popup.getByRole('option').first())
 await key('Enter')
 await click('Insert pair')
 await readable(popup.locator('[aria-selected=true]').first())
 await fits(popup)
 await ui.shot('insert-picker-dark')
 await key('Escape')
 await go('Frame Bags')
 await p.locator('.bagDrawing[aria-busy=false]').waitFor()
 await paper(p.locator('.bagDrawing'))
 await readable(p.getByRole('tab',{name:'Shape',exact:true}))
 await fits(p.locator('.bagDialog'))
 await ui.shot('frame-bags-dark')
 await go('Notching')
 await paper(p.locator('.millview').first())
 for(const el of await p.locator('.stocktube span').all())await readable(el)
 await ui.shot('notching-dark')
 await go('Print packet')
 await p.locator('.bookleaf svg').first().waitFor()
 await paper(p.locator('.bookleaf').first())
 await ui.shot('packet-dark')
 await key('Escape')
 await go('Cable routing')
 await readable(p.locator('.cableTools [data-action][aria-pressed=true]').first())
 await go('Suspension')
 await click('Use this layout')
 await paper(p.locator('.motionDiagram>svg').first())
 await click('Curves')
 await p.locator('.motionPlot .plotName strong').first().waitFor()
 for(const value of await p.locator('.motionPlot .plotName strong').all())await readable(value)
 await ui.shot('curves-dark')
 await click('Rockers',p.locator('.motion'))
 await readable(p.locator('.rpHoleList [aria-pressed=true] small').first())
 await paper(p.locator('.rpCross svg').first())
 await click('Pivot board',p.locator('.motion'))
 await readable(p.locator('.pbStops [aria-pressed=true] small').first())
 await go('Settings')
 await selected('Dark')
 await fits(settings)
 await select('Light','light')
 await persisted('light')
 await p.emulateMedia({colorScheme:'dark'})
 await theme('light')
 assert.deepEqual(ui.errors,[])
 console.log('PASS Appearance, Windows changes, persistence, drawings, SVG export, workshop sheets, hardware picker and narrow layout')
}finally{await ui.close()}
