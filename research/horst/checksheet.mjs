// Build the RC12 desktop comparison card. Run from the repository root.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright-core'
import {PDFDocument,StandardFonts,TextAlignment,rgb} from 'pdf-lib'

const dir=resolve(process.argv[3]||'dist')
const name='Velodraft-Horst-check-RC12'
if(!process.argv[2])throw Error('Pass the original RC12 Samples/Horst-curves.csv and an output directory.')
const src=await readFile(process.argv[2])
if(createHash('sha256').update(src).digest('hex')!=='9fbb3acf98b9dd86f49c02c3463455b7d382fc52816b99f8a4e55307ea2a3b12'){
  throw Error('Use the unmodified Horst-curves.csv in the RC12 release. Other bikes have different positions.')
}
const [head,...rows]=src.toString('utf8').trim().split('\r\n').map(line=>line.replaceAll('"','').split(','))
const read=(i,key)=>Number(rows[i][head.indexOf(key)])
const fixed=(i,key,digits=3)=>read(i,key).toFixed(digits)
const ids=['A','B','C','D','E','F','R']
const pivots=Object.fromEntries(ids.map(id=>[id,['x','y'].map(axis=>read(0,id==='R'?'axle_'+axis+' [mm]':'pivot_'+id+'_'+axis+'_mm'))]))
const toSvg=([x,y])=>[252+x*.47,200-y*.47]
const xy=id=>toSvg(pivots[id]).join(' ')
const points=ids.map(id=>`<tr><td>${id}</td><td>${pivots[id][0].toFixed(3)}</td><td>${pivots[id][1].toFixed(3)}</td></tr>`).join('')
const offsets=[[-2,-12],[-1,22],[-8,-10],[-9,18],[0,21],[-13,-1],[-9,-10]]
const diagram=`<svg viewBox="0 0 335 235" role="img" aria-label="Extended mechanism with A, D and E fixed and the axle on the BC carrier">
<path d="M12 200H325 M252 13V221" stroke="#afc2da" stroke-dasharray="4 4" fill="none"/>
<path d="M${xy('A')}L${xy('B')}" stroke="#da5c21" stroke-width="9"/>
<path d="M${xy('B')}L${xy('R')}L${xy('C')}Z" fill="#168880" stroke="#168880" stroke-width="5" stroke-linejoin="round"/>
<path d="M${xy('C')}L${xy('D')}L${xy('F')}Z" fill="#34578a" stroke="#34578a" stroke-width="5" stroke-linejoin="round"/>
<path d="M${xy('F')}L${xy('E')}" stroke="#64778c" stroke-width="10" stroke-linecap="round"/>
<g font-weight="700" font-size="14" text-anchor="middle" fill="#152e52">
<circle cx="252" cy="200" r="7" stroke="#6e89a7" stroke-width="2" fill="white"/><text x="276" y="215">BB</text>
${ids.map((id,i)=>{
  const [x,y]=toSvg(pivots[id]),[dx,dy]=offsets[i]
  return `<circle cx="${x}" cy="${y}" r="4.8" fill="white" stroke="#152e52" stroke-width="2"/><text x="${x+dx}" y="${y+dy}" stroke="#f6f9fd" stroke-width="3" paint-order="stroke">${id}</text>`
}).join('')}</g></svg>`
const positions=[0,100,120,148,200,300,400]
const tab=positions.map(i=>`<tr class="${i===120?'sag':''}">${[read(i,'shockPercent')+'%',fixed(i,'shock [mm]',2),fixed(i,'travel [mm]'),fixed(i,'lr'),fixed(i,'squat [%]',2),fixed(i,'rise [%]',2),fixed(i,'dx [mm]')].map(t=>'<td>'+t+'</td>').join('')}</tr>`).join('')
// Round the bottom-out probe inward so the desktop solver stays inside its stroke.
const at={shock:positions.map(i=>fixed(i,'shock [mm]',2)),travel:positions.map(i=>i===400?'139.86497':fixed(i,'travel [mm]'))}
const font='node_modules/@fontsource-variable/inter'
const source=async f=>(await readFile(f,'utf8')).replaceAll('\r\n','\n')
const html=(await source('research/horst/desktop-check.html'))
 .replace('FONT_DATA',(await readFile(font+'/files/inter-latin-wght-normal.woff2')).toString('base64'))
 .replace('<!--LICENSE-->','<!-- '+(await source(font+'/LICENSE')).replaceAll('--','—')+' -->')
 .replace('<!--LOGO-->',await source('ui/brand.svg'))
 .replace('<!--SCHEMATIC-->',diagram).replace('<!--PIVOTS-->',points)
 .replace('<!--PREDICTIONS-->',tab).replace('/*POSITIONS*/',JSON.stringify(at))
await mkdir(dir,{recursive:true})
await writeFile(join(dir,name+'.html'),html)
const executablePath=[process.env.BROWSER_PATH,'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(f=>f&&existsSync(f))
const browser=await chromium.launch({headless:true,executablePath})
try{
 for(const [paper,w,h] of [['Letter',612,792],['A4',210*72/25.4,297*72/25.4]]){
   const page=await browser.newPage({viewport:{width:Math.round(w*4/3),height:Math.round(h*4/3)}})
   await page.emulateMedia({media:'print'})
   await page.setContent(html)
   await page.evaluate(()=>document.fonts.ready)
   const layout=await page.evaluate(()=>{
     const fields=Array.from(document.querySelectorAll('table:not([hidden]) input')).filter(el=>!el.value).map(el=>{
       const {x,y,width,height}=el.getBoundingClientRect()
       return {key:el.id,name:el.getAttribute('aria-label'),x,y,width,height}
     })
     const truncated=[...document.querySelectorAll('th,td,footer')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.innerText)
     return {fields,truncated,bottom:document.querySelector('footer').getBoundingClientRect().bottom}
   })
   console.log(paper,layout.fields.length,'fields',Math.round(h-layout.bottom*.75),'pt bottom margin',layout.truncated)
   if(layout.bottom*.75>h-20||layout.fields.length!==35||layout.truncated.length)throw Error('Review layout before printing')
   const doc=await PDFDocument.load(await page.pdf({width:(w/72)+'in',height:(h/72)+'in',printBackground:true,tagged:true}))
   if(doc.getPageCount()!==1)throw Error('Check page count')
   const sheet=doc.getPage(0)
   const form=doc.getForm()
   const type=await doc.embedFont(StandardFonts.Helvetica)
   for(const cell of layout.fields){
     const input=form.createTextField(cell.key)
     input.setAlignment(TextAlignment.Right)
     input.setMaxLength(12)
     input.addToPage(sheet,{x:cell.x*.75+1,y:sheet.getHeight()-(cell.y+cell.height)*.75+1,width:cell.width*.75-2,height:cell.height*.75-2,
       font:type,borderWidth:0,backgroundColor:rgb(1,1,1),textColor:rgb(.09,.17,.29)})
     input.setFontSize(10)
   }
   form.updateFieldAppearances(type)
   sheet.setSize(w,h)
   doc.setTitle('Velodraft RC12 · Horst practice · X3 check sheet')
   doc.setAuthor('Velodraft')
   doc.setCreator('Velodraft')
   doc.setProducer('Velodraft')
   const out=join(dir,name+'-'+paper+'.pdf')
   await writeFile(out,await doc.save())
   await page.close()
 }
}finally{await browser.close()}
