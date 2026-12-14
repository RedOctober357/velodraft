// Run from the repository root. No model files, online requests or local profile.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {PDFDocument} from 'pdf-lib'
import {resolve,dirname} from 'node:path'
import {pathToFileURL} from 'node:url'

const dir='research/pivots', out='.test-output/pivots'
await mkdir(out,{recursive:true})
const modulePath=resolve(out,'index.mjs')
await build({entryPoints:[dir+'/index.ts'],platform:'node',target:'node22',format:'esm',bundle:true,outfile:modulePath})
const {survey,sample,upper,dimensions,title,evidence,bearingByCode,kinds,zones,flatPresets,frequency}=await import(pathToFileURL(modulePath).href)
const {groups,bearings,references}=survey
const family=code=>bearingByCode.get(code)
const records=groups.flatMap(g=>g.frames)
const count=g=>g.uses.reduce((n,u)=>n+u.qty,0)
const group=key=>groups.find(g=>g.key===key)
const scope=g=>g.brand+' '+g.frames[0].model
const combined=g=>[...new Set(g.uses.map(u=>u.code))].map(code=>[code,g.uses.filter(v=>v.code===code).reduce((n,v)=>n+v.qty,0)]).sort()
assert.equal(new Set(records.map(f=>f.model)).size,29)
assert.equal(new Set(groups.map(g=>g.key)).size,16)
assert.equal(new Set(groups.map(g=>JSON.stringify(combined(g)))).size,15)
assert.equal(bearings.length,bearingByCode.size)
assert.equal(bearings.length,17)
assert.equal(flatPresets.length,13)
assert.ok(flatPresets.every(b=>Number.isFinite(b.gramsEach)&&b.gramsEach>0))
assert.deepEqual(bearings.filter(b=>b.gramsEach===null).map(b=>b.code),['608','6906'])
assert.equal(sample.brands,8)
assert.equal(groups.reduce((n,g)=>n+count(g)*g.frames.length,0),313)
assert.deepEqual(sample.rows.slice(0,3).map(({b,builds,lists,brands})=>[b.code,builds,lists,brands]),[['6902',15,8,6],['3802',13,5,3],['6900',11,6,4]])
assert.deepEqual([upper.builds,upper.lists,upper.rows[0].b.code,upper.rows[0].builds,upper.rows[0].lists],[25,12,'3802',11,4])
assert.equal(frequency(groups,'horst').rows[0].builds,3)
assert.deepEqual(combined(group('y-six')),[['11197',4],['3802',10],['6901',2]])
assert.equal(group('vpp').uses.filter(u=>u.code==='6902').length,2)
assert.deepEqual(flatPresets.filter(b=>b.od===24).map(b=>[b.code,b.id,b.width]),[['3802',15,7],['6901',12,6],['6802',15,5]])
const urls=new Set()
const sourced=url=>{assert.equal(new URL(url).protocol,'https:');urls.add(url)}
for(const b of bearings){
  assert.ok(b.id>0&&b.id<b.od&&b.width>0&&b.span>=b.width&&kinds[b.kind])
  assert.ok(sample.rows.some(r=>r.b===b))
  sourced(b.source)
  if(b.verify){sourced(b.verify);sourced(b.alternate)}
}
for(const url of Object.values(references))sourced(url)
for(const g of groups){
  assert.ok(g.frames.length && g.uses.length)
  for(const f of g.frames){assert.ok(evidence[f.evidence]);sourced(f.url);if(f.support)sourced(f.support)}
  for(const u of g.uses)assert.ok(family(u.code)&&zones[u.zone]&&u.qty>0&&Number.isInteger(u.qty))
}

const quote=s=>'"'+String(s).replaceAll('"','""')+'"'
const csv=[['List','Brand','Model','Section','Location','Code','As listed','Quantity','Bore mm','OD mm','Width mm','Overall width mm','Supplier evidence','Source','Locator','Additional evidence','Dimension reference','Reading note','Example bearing','Reference g each (example only)']]
for(const g of groups)for(const f of g.frames)for(const u of g.uses){
 const b=family(u.code)
 csv.push([g.key,g.brand,f.model,zones[u.zone],u.position,u.code,u.spec,u.qty,b.id,b.od,b.width,b.span,evidence[f.evidence],f.url,g.location,f.support||'',b.source,g.note,title(b),b.gramsEach??''])
}
const csvBody=csv.map(row=>row.map(quote).join(',')).join('\n')+'\n'
if(process.argv.includes('--write'))await writeFile(dir+'/survey.csv',csvBody)
else assert.equal((await readFile(dir+'/survey.csv','utf8')).replaceAll('\r',''),csvBody,'Rebuild the pivot inventory with --write')
console.log(`${sample.builds} configurations · ${sample.lists} distinct lists · ${csv.length-1} source rows · ${urls.size} cited links`)
if(process.argv.includes('--check'))process.exit(0)

const logo=await readFile('ui/brand.svg','utf8')
const font=(await readFile('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).toString('base64')
const css=await readFile(dir+'/study.css','utf8')
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const link=(url,label)=>`<a href="${url}">${escape(label)}</a>`
const digit=i=>String(i).padStart(2,'0')
const run=(values,draw)=>values.map(draw).join('')
const pages=[]
const page=(topic,heading,lead,body)=>{
 const i=pages.length+1
 pages.push(`<section id="p${i}">
 <header>${logo.replaceAll('id="b"',`id="b${i}"`).replace('#b)',`#b${i})`)}Velodraft <em>Framebuilder’s reference / ${topic}</em></header>
 <main><h1>${heading}</h1><div class="lead">${lead}</div>${body}</main>
 <footer>Pivot bearing study &nbsp; · &nbsp; 14 Dec 2026<b>${link('#p1','Overview')} &nbsp; / &nbsp; ${link('#p6','Dimensions')} &nbsp; &nbsp; ${digit(i)} <span> / 06</span></b></footer>
 </section>`)
}
const bar=(n,d,color='navy')=>`<div class="bar ${color}"><i style="width:${100*n/d}%"></i></div><b>${n}</b>`
function ring(b,x,y){
 const r=b.od*1.28,ri=b.id*1.28,t=b.width*3
 return `<g transform="translate(${x},${y})">
 <circle r="${r}" fill="#d5dfe8" stroke="#22374a" stroke-width="1.4"/>
 <circle r="${r-3.4}" fill="#536778"/>
 <circle r="${ri+3.6}" fill="#d5dfe8"/>
 <circle r="${ri}" fill="white" stroke="#22374a"/>
 <text text-anchor="middle" dy="4">${b.id}</text>
 <path d="M${46-t/2} -${r}h${t}v${r-ri}h-${t}zM${46-t/2} ${r}h${t}v-${r-ri}h-${t}z" fill="#f5d9c9" stroke="#ba491b"/>
 <text x="46" dy="4" text-anchor="middle" fill="#a5380d">${b.width}</text>
 <text x="13" y="52" class="code" text-anchor="middle">${b.code}</text></g>`
}

page('Findings','Which pivot bearings are common?',
 'A service-parts study of 29 mountain bike configurations from eight builders. Use these sizes to explore a new rocker layout before choosing the actual hardware.',
 `<div class="headline"><div><strong>6902</strong><b>15 of 29 builds</b><p>Most widespread anywhere in the frame. Six brands use this size.</p></div>
 <div><strong>3802</strong><b>11 of 25 upper assemblies</b><p>Most frequent in the upper-link sample. Ten of the eleven are from Yeti.</p></div></div>
 <h2>Presence in the frame <small>Five or more builds · each size counted once per build</small></h2>
 <table class="bars"><thead><tr><th>Family</th><th>Bore × OD × width</th><th>Builds / 29</th><th>Lists / 15</th><th>Brands / 8</th></tr></thead><tbody>
 ${run(sample.rows.filter(r=>r.builds>=5),({b,builds,lists,brands})=>`<tr><td>${link('#p6',b.code)}</td><td>${dimensions(b)}</td>
 <td><div>${bar(builds,sample.builds)}</div></td><td><div>${bar(lists,sample.lists,'teal')}</div></td><td>${brands}</td></tr>`)}
 </tbody></table>
 <p class="caption">One list combines bikes with identical size codes and quantities. This reduces the effect of shared platforms. Counts describe this sample only. See ${link('#p5','how it was counted')}.</p>
 <h2>One seat diameter, three different fits</h2>
 <div class="ring">
 <svg viewBox="0 0 354 103" role="img" aria-label="Three 24 mm bearings. Bore and width in millimetres.">
 ${run(['6901','6802','3802'],(key,i)=>ring(family(key),42+115*i,39))}</svg>
 <p>All three have a 24 mm OD. Check the bore at center and the width in orange. A 3802 needs 2 mm more depth than a 6802. With a bearing on each side, that changes the combined width by 4 mm.</p></div>
 <nav>${link('#p2','02   Rocker choices')}${link('#p3','03   Yeti & Santa Cruz')}${link('#p4','04   Other makers')}${link('#p6','06   Sizes')}</nav>`)

const mapRow=(zone,label,values)=>`<div class="row"><b>${label}</b>${run(values,c=>{
 const g=group(c)
 return `<div>${run(g.uses.filter(u=>u.zone===zone),u=>`<span class="part ${u.code==='6904'?'hot':''}">${u.qty} × ${u.code}</span>`)}</div>`
})}</div>`
page('Placement','Choose by joint',
 'The seatstay connection, frame pivot and shock attachment do different jobs. Size the bearing at each joint, then match that joint across the two side plates.',
 `<h2>What the upper link tables actually contain</h2>
 <div class="upper"><table><thead><tr><th>Size</th><th>Builds / ${upper.builds}</th><th>Lists / ${upper.lists}</th><th>Brands</th></tr></thead><tbody>
 ${run(upper.rows.slice(0,6),({b,builds,lists,brands})=>`<tr><td>${b.code}</td><td>${builds}</td><td>${lists}</td><td>${brands}</td></tr>`)}
 </tbody></table>
 <aside><p><b>Read “upper” as an assembly.</b> It can include more than one pivot, plus a shock or extender bearing. The four Transition entries have no assigned positions in this count.</p>
 <p><b>Named rocker pivots vary.</b> RAAW lists 6002, REEB 7903 and Deviate 6808. A frequent upper-link family alone cannot select the frame-side pivot.</p></aside></div>
 <h2>Same inventory, different locations <small>Forbidden · V2</small></h2>
 <div class="matrix"><div class="row"><b>Assembly</b><b>${link(group('forbidden').frames[0].url,'Druid')}</b><b>${link(group('dreadnought').frames[0].url,'Dreadnought')}</b></div>
 ${run([['main','Main pivot'],['upper','Rocker / linkage'],['horst','Horst pivot'],['shock','Trunnion']],([key,label])=>mapRow(key,label,['forbidden','dreadnought']))}</div>
 <p class="caption">Both list twelve bearings plus separate idler hardware. The pair of 6904s moves between categories in the manufacturer tables. Keep the assembly drawing with the parts list.</p>
 <h2>For two matching side plates</h2>
 <div class="steps"><div><b>01 &nbsp; Locate</b><p>Mark D at the frame pivot, C at the upper joint and F at the shock. Keep the triangle fixed.</p></div><div><b>02 &nbsp; Compare</b><p>Try 6902 at D and 3802 at C as a 15 mm bore study. Both are 7 mm wide. F can be a plain bolt hole.</p></div><div><b>03 &nbsp; Verify</b><p>Check shoulders, race support, gap, spacer faces and access on each side with measured parts.</p></div></div>
 <p class="caution">Illustrative only. No load, life, press fit, preload, retention or structural approval follows from the catalog dimensions.</p>`)

function entry(g){
 const names=g.frames.map(f=>link(f.url,f.model)+(f.support?' '+link(f.support,'[+]'):'')).join(' &nbsp;·&nbsp; ')
 const evidenceLabel=g.frames.every(f=>f.evidence===g.frames[0].evidence)?evidence[g.frames[0].evidence]:'Enduro in Patrol spec only'
 const places=[...new Set(g.uses.map(u=>u.position))]
 return `<article><div class="heading"><h3>${g.brand} <span>${count(g)} per build</span></h3><em>${evidenceLabel}</em></div><div class="models">${names}</div>
 <div class="placements">${run(places,pos=>`<div><b>${pos}</b> ${g.uses.filter(u=>u.position===pos).map(u=>`${u.qty} × ${u.spec.startsWith('DR ')?'DR ':''}${u.code}${u.spec&&g.brand!=='Transition'?' '+u.spec.replace(/^DR /,''):''}`).join(' + ')}</div>`)}</div>
 <p>${g.note} <span>${g.location}</span></p></article>`
}
const cards=keys=>`<div class="entries">${run(keys.split(' '),k=>entry(group(k)))}</div>`
page('Service records','Yeti & Santa Cruz',
 `Select a model for its source or browse ${link(references.manuals,"Yeti’s manuals")}. ${link(references.supplier,'Enduro lists both brands')} among MAX customers. The model records identify dimensions and variants without proving the supplier for every part.`,
 cards('sb y-six y-160 asr vpp vala'))
page('Service records','Forbidden, RAAW & REEB',
 'Open each model for its bearing list. A [+] links to a second manufacturer source. A kit can identify a specific service part even when suppliers change over a production run.',
 cards('forbidden dreadnought druid-e raaw steezl sst'))
page('Service records','Deviate, Atherton & Transition',
 'The reference groups like inventories for counting and preserves the original assembly labels for review. Use [+] for a second source.',
 cards('deviate atherton alloy carbon')+`<div class="methods">
 <h2>How to read the study</h2>
 <div><p><b>Sample.</b> Public manufacturer manuals, technical sheets and service kits for modern trail, enduro, XC and electric frames with available lists. Models span multiple years and include early MY27 manuals. Alloy and carbon count separately where they differ. Related models are overrepresented.</p>
 <p><b>Scope.</b> Includes specified link, pivot, trunnion and extender bearings. Excludes idlers, shock eyelet upgrades, bushings, sliders and wheel bearings. The total for each build is the listed inventory. An unavailable location is left unassigned.</p>
 <p><b>Counting.</b> “Builds” counts configurations, “lists” counts distinct sets of size codes and quantities, “brands” counts makers. Each size appears once per unit. Page 2 repeats the calculation for reported upper assemblies. A suffix or location difference can survive within a shared size list.</p>
 <p><b>Evidence.</b> Three configurations name Enduro in parts lists and four more have a model statement. Seventeen have maker-level evidence only. Five have no supplier attributed here. ${link(references.upgrade,'Knolly’s upgrade kit')} illustrates why service options alone cannot identify factory supply.</p></div>
 </div>`)

const notes={
 '6900':'10 mm bore. Compare 608 below.',
 '6901':'Same OD as 6802 and 3802.',
 '6902':'Check suffix and seals at each joint.',
 '6903':'Same envelope as 7903.',
 '6904':'Check the material around the seat.',
 '6800':'Small link example on Yeti ASR.',
 '6802':'2 mm narrower than 3802.',
 '3802':'Double-row angular contact example.',
 '6002':'RAAW rocker pivot size.',
 '7903':'Confirm contact direction and preload.',
 '6808':'Deviate rocker pivot example.',
 '608':'Verify the 8 mm bore. See note below.',
 'MR17287':'Black oxide. Same OD as 6902.',
 '11197':'Timing link example on Yeti.',
 '6906':'Main pivot size from RAAW.',
 '398':'Extended race. Check which side.',
 '10177':'Trunnion. Confirm shoulder faces.'
}
const s608=family('608')
page('Catalog','Bearing dimensions',
 'Select a bearing for its source. Millimetres and grams refer to the linked example only. Weigh the actual variant. The 6906 size comes from RAAW’s frame specification.',
 `<table class="catalog"><thead><tr><th>Reference</th><th>ID × OD × width</th><th>g each</th><th>Type</th><th>Check</th></tr></thead><tbody>
 ${run([...bearings].sort((a,b)=>a.id-b.id||a.od-b.od||a.width-b.width),b=>`<tr><td>${link(b.source,title(b))}</td><td>${dimensions(b)}</td><td>${b.gramsEach??'—'}</td><td>${kinds[b.kind]}</td><td>${notes[b.code]}</td></tr>`)}
 </tbody></table>
 <h2>Before specifying the part</h2>
 <div class="notes"><p><b>Same numbers, different details.</b> The ${link(references.variants,'Pivot Switchblade Gen 3')} includes standard and extended 6902s. The ${link(references.grease,'single-seal Enduro example')} is for grease injection. Its 1ZS designation does not establish equivalence to Santa Cruz 1ZR.</p>
 <p><b>Check the axial faces.</b> A slash preserves two published widths. Check the exact part drawing for race projections. The ${link(s608.source,'608 page')} has a bore discrepancy. ${link(s608.verify,'SKF’s envelope')} and the ${link(s608.alternate,'distributor listing')} support 8 mm. Confirm the actual bearing.</p></div>
 <p class="caution">Use the bearing OD for layout only. Confirm the supplier drawing, fits, loads and tolerances before making any parts.</p>`)
assert.equal(pages.length,6)
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Velodraft | Pivot bearings in 29 full-suspension builds</title>
 <style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font});font-weight:100 900}${css}</style></head><body>${pages.join('')}</body></html>`
const browser=await chromium.launch({headless:true,executablePath:[process.env.BROWSER_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f=>f&&existsSync(f))})
try{
 const p=await browser.newPage({viewport:{width:816,height:1056}})
 await p.setContent(html)
 await p.evaluate(()=>document.fonts.ready)
 const stats=await p.evaluate(()=>Array.from(document.querySelectorAll('section')).map(s=>{
   const body=s.querySelector('main'),footer=s.querySelector('footer')
   return [Math.floor(footer.getBoundingClientRect().top-body.getBoundingClientRect().bottom),s.scrollWidth-s.clientWidth]
 }))
 console.log('Page margins and overflow',JSON.stringify(stats))
 const pdf=await p.pdf({preferCSSPageSize:true,printBackground:true,tagged:true,outline:true})
 await writeFile(out+'/study.pdf',pdf)
 assert.ok(stats.every(([room,overflow])=>room>=6&&overflow===0),'Page overflow')
 const doc=await PDFDocument.load(pdf)
 assert.equal(doc.getPageCount(),pages.length)
 for(const sheet of doc.getPages()){
   assert.ok(Math.abs(sheet.getWidth()-612)<.05&&Math.abs(sheet.getHeight()-792)<.05)
   assert.ok(sheet.node.Annots()?.size()>=3)
 }
 const dest=process.argv.find(v=>v.toLowerCase().endsWith('.pdf'))||'dist/Pivot bearings.pdf'
 await mkdir(dirname(dest),{recursive:true})
 await writeFile(dest,pdf)
 console.log('Wrote',dest,pdf.length,'bytes')
}finally{await browser.close()}
