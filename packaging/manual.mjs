// Produce a self-contained, searchable, bookmarked Letter guide using only the practice data.
import {chromium} from 'playwright-core'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import path from 'node:path'
const chapters=JSON.parse(await readFile('ui/lessons.json','utf8'))
const {version}=JSON.parse(await readFile('package.json','utf8'))
import {PDFDocument} from 'pdf-lib'
const tmp='.test-output/manual',dest=process.argv[2]||'dist/Quick start.pdf'
const browser=await chromium.launch({headless:true,executablePath:[process.env.BROWSER_PATH,'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(f=>f&&existsSync(f))})
try{
 const p=await browser.newPage({viewport:{width:1056,height:816}})
 const pic=async k=>'<figure><img alt="'+k+'" src="data:image/png;base64,'+(await readFile(path.join(tmp,k+'.png'))).toString('base64')+'"></figure>'
 const style=await readFile('packaging/guide.css','utf8')
 const logo=(await readFile('ui/brand.svg','utf8')).replaceAll('id="b"','id="vb"').replace('#b)','#vb)')
 // Static faces keep the text searchable and avoid inverted Type 3 font
 // boxes emitted by some Chromium builds when flattening variable fonts.
 const fonts=(await Promise.all([400,500,600,700].map(async weight=>{
    const file=await readFile('node_modules/@fontsource/inter/files/inter-latin-'+weight+'-normal.woff2')
    return '@font-face{font-family:Guide;src:url(data:font/woff2;base64,'+file.toString('base64')+') format("woff2");font-weight:'+weight+'}'
 }))).join('')
 const head=(label,k)=>'<header><a href="#home" class="logo">'+logo.replaceAll('vb','vb'+k)+'Velodraft</a><div class="tag">'+label+'</div></header>'
 const num=n=>String(n).padStart(2,'0')
 const count=2+chapters.reduce((n,[,rows])=>n+rows.length,0)
 const foot=(page,to='toc')=>'<footer><span>Velodraft &nbsp; / &nbsp; Framebuilder’s guide</span><div><a href="#'+to+'">'+(to==='toc'?'Contents':'Start')+'</a><b>'+num(page)+'&nbsp; / &nbsp;'+num(count)+'</b></div></footer>'
 const label=([k,title],page)=>'<a href="#'+k+'"><span>'+title+'</span><b>'+num(page)+'</b></a>'
 let page=2,toc=[],topics=''
 for(let [c,rows] of chapters){
  const links=[]
  for(let row of rows){
   const [k,title,route,lead,a,b,d,note]=row
   const bench=[2,3,4,5,6,7].includes(toc.length)
   links.push(label(row,++page))
   const steps=[a,b,d].map(([h,desc],i)=>'<div><h3><b>'+(i+1)+'</b>'+h+'</h3><p>'+desc+'</p></div>').join('')
   topics+='<section id="'+k+'">'+head(c,page)+'<div class="path">'+route+'</div><h1>'+title+'</h1><p class="lead">'+lead+'</p>'+
    '<div class="pair">'+await pic(k)+'<div class="numbers">'+steps+'</div></div>'+
    '<div class="note '+(bench?'bench':'')+'"><span class="head">'+(bench?'Bench check':'Remember')+'</span><p>'+note+'</p></div>'+foot(page)+'</section>'
  }
  toc.push({title:c,links})
 }
 // Keep the guide's page numbers and type size stable as chapters grow.
 // Prefer intact chapters. A long chapter may continue in the next column
 // if at least three links stay together on each side of the break.
 const rows=toc.flatMap(({title,links})=>links.map((link,i)=>({title,link,i,n:links.length})))
 const starts=[0]
 for(let j=1;j<rows.length;j++)if(!rows[j].i||rows[j].i>=3&&rows[j].n-rows[j].i>=3)starts.push(j)
 const nCols=rows.length>125?4:3
 // Balance contiguous chapter runs without shrinking text or moving lesson
 // page numbers. Account for wrapping on the narrower four-column index.
 const weight=col=>col.reduce((n,{link,title,i},index)=>{
   const letters=link.replace(/<b>.*?<\/b>|<[^>]*>/g,'').length
   const lines=nCols===4&&letters>32?2:1
   return n+lines+(!index||!i?1.65+(nCols===4&&title.length+(i?12:0)>26?1:0):0)
 },0)
 const plans=new Map()
 function split(begin,n){
   const id=begin+'-'+n
   if(plans.has(id))return plans.get(id)
   if(n===1)return {peak:weight(rows.slice(begin)),cuts:0,cols:[rows.slice(begin)]}
   let best
   for(const end of starts){
     if(end<=begin||rows.length-end<n-1)continue
     const tail=split(end,n-1)
     if(!tail)continue
     const col=rows.slice(begin,end),peak=Math.max(weight(col),tail.peak),cuts=tail.cuts+Number(!!rows[end].i)
     if(!best||peak+cuts*.6<best.peak+best.cuts*.6)best={peak,cuts,cols:[col,...tail.cols]}
   }
   plans.set(id,best)
   return best
 }
 const columns=split(0,nCols).cols.map(col=>{
   const result=[]
   for(const {title,i,link} of col){
     if(!result.length||!i)result.push('<article><h2>'+title+(i?' · continued':'')+'</h2>')
     result[result.length-1]+=link
   }
   return result.map(s=>s+'</article>')
 })
 const contents='<section class="toc" id="toc">'+head('Quick start  /  Windows',2)+'<div class="toc-heading"><h1>Find a workflow</h1><p>Choose a topic. Use Contents at the foot of any page to return here.</p></div><div class="index cols'+nCols+'">'+columns.map(column=>'<div>'+column.join('')+'</div>').join('')+'</div>'+foot(2,'home')+'</section>'
 const cover='<section class="hero" id="home">'+head('Windows  /  Version '+version,1)+'<div class="opening"><div><div class="intro">Quick start</div><h1>Framebuilder’s<br>guide</h1><p>Design a frame, compare a suspension layout and bring the right setup sheets to the bench.</p><a href="#toc" class="go">Browse the guide &nbsp; ›</a></div>'+
  await pic('home')+'</div><div class="steps"><div><b>01 &nbsp; Open Velodraft</b><p>Extract the entire zip. Open the Velodraft folder and double-click Velodraft.exe. Your AI app starts the MCP file.</p></div><div><b>02 &nbsp; Start with the example</b><p>Press Ctrl+O. In Example designs choose Pine Ridge 29.velo. Press Ctrl+Shift+S to save your own copy.</p></div><div><b>03 &nbsp; Check the setup</b><p>Use the Samples folder for practice. Verify dimensions, scale, materials, fit and tooling before committing stock.</p></div></div>'+foot(1)+'</section>'
 await p.setContent('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Velodraft · Framebuilder’s guide</title> <style>'+fonts+style+'</style></head><body>'+cover+contents+topics+'</body></html>')
 await p.emulateMedia({media:'print'})
 const metrics=await p.evaluate(async()=>{
  await document.fonts.ready
  await Promise.all([...document.images].map(i=>i.decode()))
  const result=[]
  for(const el of document.querySelectorAll('section')){
   const footer=el.querySelector('footer')
   const slack=el.getBoundingClientRect().bottom-footer.getBoundingClientRect().bottom-parseFloat(getComputedStyle(el).paddingBottom)
   const first=el.querySelector('h1'),lines=first.offsetHeight/parseFloat(getComputedStyle(first).lineHeight)
   if(slack<-.5||el.scrollWidth>el.clientWidth+1||lines>(el.id==='home'?2.1:1.1))result.push([el.id,slack,lines])
  }
  return result
 })
 console.log('Page overflow',JSON.stringify(metrics))
 const pdf=await PDFDocument.load(await p.pdf({printBackground:true,preferCSSPageSize:true,tagged:true,outline:true}))
 console.log('Pages',pdf.getPageCount(),'expected',count)
 if(metrics.length||pdf.getPageCount()!==count)throw Error('Check layout')
 pdf.setTitle('Velodraft · Framebuilder’s guide')
 pdf.setAuthor('Velodraft')
 pdf.setSubject('Design, layout, bend and notch references for a practice bicycle')
 pdf.setProducer('Velodraft');pdf.setCreator('Velodraft')
 await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest,await pdf.save())
 console.log(dest)
}finally{await browser.close()}