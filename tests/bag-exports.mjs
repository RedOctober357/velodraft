// Compare the Rust perimeter and placed volume with the actual saved bytes.
// Renderer coverage for the picker, image proof and GLB lives alongside this test.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {build} from 'esbuild'
import {OcctKernel} from 'occt-wasm'
import {PDFDocument,PDFName} from 'pdf-lib'
import {unzipSync} from 'fflate'
import {Resvg} from '@resvg/resvg-js'

const dir='.test-output/bag-exports'
await mkdir(dir,{recursive:true})
const outfile=dir+'/modules.mjs'
await build({stdin:{contents:[
 'export {firstPrefs} from "./ui/types"',
 'export * from "./ui/output/bagShape"',
 'export * from "./ui/output/bagOutline"',
 'export * from "./ui/output/bagStep"',
 'export * from "./ui/output/bagStl"',
 'export * from "./ui/output/bagPackage"',
 'export * from "./ui/print/bags"',
 'export {sheetSvg} from "./ui/print/svg"'
].join('\n'),resolveDir:process.cwd(),loader:'ts'},outfile,bundle:true,format:'esm',target:'node22',platform:'node',
loader:{'.woff':'binary'},banner:{js:'import {createRequire as mk} from "node:module";const require=mk(import.meta.url)'}})
const {firstPrefs,bagShape,bagStep,bagStl,verifyBagStl,bagDxf,bagSvg,bagFile,bagSheets,bagProofPage,defaults,sheetSvg}=await import(pathToFileURL(resolve(outfile)))
function call(cmd,args){
 const engine=resolve(process.env.VELODRAFT_TEST_ENGINE||'target/debug/engine.exe')
 const {value,error}=JSON.parse(execFileSync(engine,[],{input:JSON.stringify({cmd,args})+'\n',windowsHide:true,maxBuffer:64*1024*1024}))
 if(error)throw Error(error)
 return value
}
const base=call('new',{bike:'trail'})
function solve(bags){
 const design={...base.design,bags}
 const s=call('solve',{design,choices:base.hardware.choices})
 return {s,doc:{...base,name:'PRIVATE BIKE',revision:'PRIVATE REV',notes:'PRIVATE CUSTOMER',design},print:{...firstPrefs.print,paper:'Letter',stamp:'PRIVATE SHOP'}}
}
const finish={
 face:{name:'Ripstop nylon',gsm:110,color:'#365C6B'},edge:{name:'Cordura 500D',gsm:230,color:'#314656'},
 reinforcement:{name:'Laminated patch',gsm:320,color:'#FB7185'},patchArea:43.8,trim:'#F8A978',zip:'#FEEBCC',
 print:{asset:'cloth-'+'a'.repeat(32),size:75,rotation:15,x:12,y:-25,mode:'repeat',face:'all'}
}
const points=[
 {x:0,y:300,r:13},{x:180,y:300,r:15},{x:180,y:365,r:12},{x:260,y:365,r:11},
 {x:365,y:473,curve:[-81,-15,86,49]},{x:-24,y:421}
]
const fork=[{x:-48,y:92,r:21},{x:42,y:92,r:13},{x:30,y:310,r:22},{x:-64,y:300,r:12}]
const bars=[{x:-200,y:-80},{x:-150,y:40},{x:160,y:50},{x:200,y:-70}]
const attachments=[{kind:'webbing',tube:'tt',width:20,at:50,count:3,pitch:85,color:'#101537'}]
const zippers=[
 {face:'outer',a:[92,330],b:[30,330],width:9,color:'#FC782E'},
 {face:'inner',a:[20,399],b:[150,406],width:6,color:'#225599'},
 {face:'outer',a:[135,360],b:[75,366],width:5,color:'#322674'}
]
const ctx=solve([
 {kind:'custom',points,finish,name:'PRIVATE BAG',notes:'PRIVATE NOTES\nReinforce both side panels.',attachments,zippers},
 {kind:'fork',points:fork,side:'both',angle:25,grams:285,finish,name:'PRIVATE SIBLING'},
 {kind:'handlebar',points:bars,attachments:[],zippers:[]},{kind:'bar'}
])
const presets=solve(['partial','top','full','saddle'].map(kind=>({kind})))
const [custom,pair,front,roll]=ctx.s.bags
const body=bagShape(custom)
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,a+' does not equal '+b+' ± '+tol)
const coords=p=>[p.x,p.y]
const text=file=>new TextDecoder().decode(file)
const pdf=bytes=>PDFDocument.load(bytes,{updateMetadata:false})
const put=(name,body)=>writeFile(dir+'/'+name,body)
const k=await OcctKernel.init({wasm:await readFile('node_modules/occt-wasm/dist/occt-wasm.wasm')})

// Reopen every solid with a fresh reader, count connected components, and
// compare each with Rust's exact area multiplied by its extrusion depth.
function checkStep(source,p,poses){
 assert.match(source,/AP242_MANAGED_MODEL/)
 assert.doesNotMatch(source,/PRIVATE|cloth-/)
 const reopened=k.importStep(source)
 assert.ok(k.isValid(reopened))
 const solids=k.getSubShapes(reopened,'solid')
 assert.equal(solids.length,poses.length)
 const origins=poses.slice()
 for(const shape of solids){
   assert.ok(k.isValid(shape))
   near(k.getVolume(shape),p.area*p.spec.width,.03)
   near(k.getSurfaceArea(shape),2*p.area+p.perimeter*p.spec.width,.03)
   const {x,y,z}=k.getCenterOfMass(shape)
   const i=origins.findIndex(({origin:o,n})=>Math.abs((x-o.x)*n.x+(z-o.y)*n.y+(-y-o.z)*n.z)<.001)
   assert.ok(i>=0,'Solid centroid lies outside the installed mid-plane')
   origins.splice(i,1)
 }
}
// Independent check of triangle orientation, manifold edges and thickness
// in each physical basis, including left-handed fork placements.
function checkMesh(bytes,p,poses){
 const file=Buffer.from(bytes),count=file.readUInt32LE(80)
 assert.equal(file.length,84+50*count)
 const shells=count/poses.length
 const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 const sub=(a,b)=>a.map((x,i)=>x-b[i])
 const pt=j=>[file.readFloatLE(j),file.readFloatLE(j+4),file.readFloatLE(j+8)]
 for(const [index,pose] of poses.entries()){
   const n=[pose.n.x,-pose.n.z,pose.n.y],origin=[pose.origin.x,-pose.origin.z,pose.origin.y]
   let volume=0,top=0,bottom=0
   const edges=new Map()
   for(let i=0;i<shells;i++){
     const a=84+(index*shells+i)*50
     const [normal,u,v,w]=[0,12,24,36].map(j=>pt(a+j))
     const actual=cross(sub(v,u),sub(w,u))
     assert.ok(dot(normal,actual)>0)
     near(Math.hypot(...normal),1,1e-5)
     volume+=dot(sub(u,origin),actual)/6
     for(const [x,y] of [[u,v],[v,w],[w,u]]){
       const d=dot(sub(x,origin),n)
       near(Math.abs(d),p.spec.width/2,.00015)
       if(d>0)top++;else bottom++
       const key=[x.join(','),y.join(',')].sort().join('|')
       edges.set(key,(edges.get(key)||0)+1)
     }
   }
   assert.ok(top&&bottom)
   assert.ok([...edges.values()].every(count=>count===2))
   near(volume/(p.area*p.spec.width),1,.001)
 }
}
for(const [p,side] of [[custom],[front],[roll],[pair,'both'],[pair,'left'],[pair,'right'],...presets.s.bags.map(p=>[p])]){
 const shape=bagShape(p,side)
 const poses=p.poses.filter(pose=>!side||side==='both'||pose.side===side)
 assert.deepEqual(shape.poses,poses)
 near(shape.area,p.area)
 near(shape.perimeter,p.perimeter)
 near(shape.area*shape.width*p.poses.length/1e6,p.liters)
 for(const [axis,dim] of [['x','w'],['y','h']]){
   const v=p.profile.map(p=>p[axis])
   near(Math.max(...v)-Math.min(...v),shape.bounds[dim])
 }
 const stl=bagStl(shape),step=bagStep(k,shape)
 checkStep(step,p,poses)
 checkMesh(stl,p,poses)
 if(p===pair&&side==='left')assert.doesNotMatch(step,/Fork bag - Right/)
 if(p===pair&&side==='right')assert.doesNotMatch(step,/Fork bag - Left/)
 if(p===pair&&side==='both'){
   assert.match(step,/Fork bag - Right/)
   assert.match(step,/Fork bag - Left/)
   await put('pair.step',step);await put('pair.stl',stl)
 }
}
near(roll.area,Math.PI*77.5**2)
near(roll.perimeter,Math.PI*155)
near(roll.liters,Math.PI*77.5**2*410/1e6)
// PDF has native cubics but no circular arc operator. Measure points on
// the actual, unscaled tile paths between the knots as well as at them.
const [paperCircle]=bagSheets({...ctx,print:{...ctx.print,paper:'Roll'}},3,{mode:'template'})
const curvePath=paperCircle.items.find(e=>e.type==='group').drawing.items[0].d
const curveCommands=curvePath.slice(0,-1).match(/[MC][^MC]*/g)
let before=curveCommands.shift().slice(1).trim().split(' ').map(Number)
assert.ok(curveCommands.length>=16)
for(const command of curveCommands){
 const [x,y,u,v,a,b]=command.slice(1).trim().split(' ').map(Number)
 for(let i=0;i<=40;i++){
   const t=i/40,r=1-t
   const at=(p,q,s,z)=>p*r**3+3*q*r*r*t+3*s*r*t*t+z*t**3
   near(Math.hypot(at(before[0],x,u,a)-81.5,at(before[1],y,v,b)-81.5),77.5,.0001)
 }
 before=[a,b]
}
near(front.area,42550)
assert.equal(custom.path.filter(e=>e.kind==='arc').length,4)
assert.ok(custom.path.some(e=>e.sweep<0))
assert.ok(custom.path.some(e=>e.sweep>0))
assert.equal(front.poses[0].u.z,-1)
assert.equal(front.poses[0].n.x,1)
assert.equal(pair.poses.length,2)
assert.equal(pair.totalGrams,570)
assert.throws(()=>bagShape({...custom,spec:{...custom.spec,enabled:false}}),/Enable/)
assert.throws(()=>bagShape({...custom,path:custom.path.slice(1)}),/open edge/)
assert.throws(()=>bagShape({...pair,poses:pair.poses.slice(0,1)},'both'),/bag side/)
assert.throws(()=>bagShape({...pair,poses:[pair.poses[0],pair.poses[0]]},'both'),/bag side/)
assert.throws(()=>bagStep(k,{...body,area:1}),/could not verify/)
assert.throws(()=>bagStep(k,{...body,perimeter:1}),/could not verify/)
const damaged=bagStl(body).slice()
damaged[96]^=64
assert.throws(()=>verifyBagStl(damaged,body),/close/)

// Parse the exported coordinate records independently. A bulge means
// tan(signed arc sweep / 4). The spline control points are not fit points.
function readDxf(raw){
 const pairs=raw.trimEnd().split(/\r?\n/)
 const from=pairs.indexOf('ENTITIES')+1
 assert.ok(from>0)
 assert.equal(pairs[pairs.indexOf('$INSUNITS')+2],'4')
 const entities=[]
 for(let j=from;j<pairs.length;j+=2){
   const key=+pairs[j],val=pairs[j+1]
   if(key===0&&val==='ENDSEC')break
   if(key===0)entities.push({type:val})
   else(entities.at(-1)[key]??=[]).push(val)
 }
 assert.ok(entities.every(e=>e[8][0]==='FINISHED_OUTLINE'))
 return entities
}
const dxf=readDxf(bagDxf(body).file())
assert.equal(dxf.length,body.path.length)
for(const [i,s] of custom.path.entries()){
 const e=dxf[i]
 assert.equal(e.type,s.kind==='arc'?'LWPOLYLINE':s.kind==='curve'?'SPLINE':'LINE')
 const pts=s.kind==='curve'?[s.a,s.c1,s.c2,s.b]:[s.a,s.b]
 for(const [j,p] of pts.entries()){
   for(const [k,value] of coords(p).entries()){
     const channel=k===0?10:20
     near(+(s.kind==='line'?e[channel+j][0]:e[channel][j]),value)
   }
 }
 if(s.kind==='arc'){
   near(4*Math.atan(+e[42][0]),s.sweep,1e-10)
   assert.equal(e[70][0],'0')
 }
 if(s.kind==='curve'){
   assert.equal(e[71][0],'3')
   assert.deepEqual(e[40].map(Number),[0,0,0,0,1,1,1,1])
 }
}
const [circle]=readDxf(bagDxf(bagShape(roll)).file())
assert.equal(circle[70][0],'1')
assert.equal(circle[90][0],'4')
for(const bulge of circle[42])near(4*Math.atan(+bulge),Math.PI/2)
const svg=bagSvg(body)
assert.doesNotMatch(svg,/PRIVATE|cloth-|href=/)
near(+svg.match(/width="(.*?)mm"/)[1],body.bounds.w)
near(+svg.match(/height="(.*?)mm"/)[1],body.bounds.h)
const path=svg.match(/ d="([^"]+)"/)[1].match(/[MLCAZ][^MLCAZ]*/g)
assert.equal(path.length,custom.path.length+2)
assert.equal(path.at(-1),'Z')
for(const [i,s] of custom.path.entries()){
 const cmd=path[i+1],args=cmd.slice(1).trim().split(' ').map(Number)
 assert.equal(cmd[0],s.kind==='curve'?'C':s.kind==='arc'?'A':'L')
 near(args.at(-2),s.b.x);near(args.at(-1),-s.b.y)
 if(s.kind==='arc'){
   near(args[0],s.radius);near(args[1],s.radius)
   assert.equal(args[4],s.sweep>0?0:1)
 }
 if(s.kind==='curve'){
   near(args[0],s.c1.x);near(args[1],-s.c1.y)
   near(args[2],s.c2.x);near(args[3],-s.c2.y)
 }
}

// Stress repeated stations without depending on any one preset's strap count.
const example={...ctx,s:{...ctx.s,bags:[{...custom,ties:Array.from({length:17},(_,i)=>({
 ...custom.ties[0],spec:{...attachments[0],count:17,pitch:20},side:'center',at:{x:322-i*20,y:460-i*2,z:27.5},skin:{x:322-i*20,y:485-i*2,z:0},station:50+i*20,
 row:1,number:i+1,status:i===16?'Verify the last strap by hand.':''
}))}]}}
const print=(paper='Letter',margin=10)=>({...example,print:{...ctx.print,paper,margin}})
const pageText=p=>p.items.filter(e=>e.type==='text').map(e=>e.value).join(' ')
const pages=bagSheets(print(),0,{mode:'both',bike:true})
assert.ok(pages.filter(p=>p.name.startsWith('Attachments')).length>=2)
const labels=pages.map(pageText).join(' ')
assert.doesNotMatch(labels,/PRIVATE|cloth-/)
assert.match(labels,/Verify the last strap by hand/)
assert.match(labels,/Reinforcement|Patches/)
assert.match(labels,/Handles 1/)
assert.match(labels,/Installed position/)
assert.match(labels,/Ripstop nylon/)
assert.match(labels,/17 Webbing/)
assert.match(labels,/100 mm/)
assert.deepEqual(custom.zippers,zippers)
const runs=pages.filter(s=>s.name.startsWith('Zippers')).map(pageText)
assert.equal(runs.length,2)
assert.match(runs[0],/Drive side.*Positive X runs right/)
assert.match(runs[0],/92.00 330.00 30.00 330.00 62.00 9.00 #FC782E/)
assert.match(runs[0],/#322674/)
assert.doesNotMatch(runs[0],/#225599/)
assert.match(runs[1],/Non-drive.*Positive X runs left/)
assert.match(runs[1],/20.00 399.00 150.00 406.00 130.19 6.00 #225599/)
assert.ok(pages.filter(s=>s.tile).every(s=>!sheetSvg(s).includes('ZIPPER_REFERENCE')))
assert.ok(bagSheets(ctx,2).every(s=>!s.name.startsWith('Zippers')))
assert.ok(presets.s.bags.some(p=>p.zippers.length))
assert.ok(bagSheets(presets,presets.s.bags.findIndex(p=>p.zippers.length)).some(s=>s.name.startsWith('Zippers')))
// Multiple pages retain the design's numbering. Bad positions stay
// visible for review without affecting the dimensional template.
const many=Array.from({length:16},(_,i)=>({
 face:i<11?'outer':'inner',a:[-26,106+12*i],b:[26,106+12*i],width:4,color:'#8161AB'
}))
many[3].b=many[3].a
const crowded=solve([{kind:'fork',points:fork,side:'both',zippers:many,notes:'Row by row\n'+
  Array.from({length:90},(_,i)=>'Custom note '+String(i+1).padStart(2,'0')).join('\n')}])
const opened=bagSheets(crowded,0,{side:'left',details:true})
const sections=opened.filter(p=>p.name.startsWith('Zippers'))
assert.equal(sections.length,3)
assert.match(pageText(sections[0]),/Positive X runs left/)
assert.match(pageText(sections[0]),/Check highlighted rows/)
assert.match(pageText(sections[2]),/Positive X runs right/)
assert.match(pageText(sections[2]),/16 -26.00 286.00 26.00 286.00 52.00 4.00/)
const contents=opened.map(pageText).join(' ')
assert.match(contents,/Zipper 4 has no length/)
assert.match(contents,/Custom note 01.*Custom note 42.*Custom note 90/)
assert.doesNotMatch(contents,/Attachment \d+ · right ·/)
const named=bagSheets(print(),0,{details:true}).map(pageText).join(' ')
assert.match(named,/PRIVATE BAG/)
assert.match(named,/PRIVATE NOTES/)
assert.doesNotMatch(named,/PRIVATE (SIBLING|BIKE|REV|SHOP|CUSTOMER)/)
const left=bagSheets(ctx,1,{side:'left',bike:true}).map(pageText).join(' ')
assert.match(left,/Left/)
assert.doesNotMatch(left,/Right +\/|Right   \/   Attachments/)
assert.doesNotMatch(left,/Attachment \d+ · right ·/)
assert.match(left,/Left +\/ +Attachments/)
assert.ok(pair.ties.filter(a=>a.side==='left').every(a=>left.includes(a.station.toFixed(2))))
assert.match(left,/285.0 g entered/)
const both=bagSheets(ctx,1,{side:'both'}).map(pageText).join(' ')
assert.match(both,/Left \+ right/)
assert.match(both,/Mirror the panel for the left side. Double the materials/)
assert.match(both,/Right +\/ +Attachments/)
const actual=bagSheets(ctx,0).map(pageText).join(' ')
assert.match(actual,/Underside|Top · from seat joint/)
assert.equal(custom.ties.length,3)
for(const item of custom.ties){
 assert.ok(actual.includes(item.station.toFixed(2)))
 assert.ok(actual.includes(item.at.x.toFixed(2)))
}
assert.doesNotMatch(bagSheets(ctx,2).map(pageText).join(' '),/Attachments/)
// Only the maker's length labels change. Preserve angles, volume, fabric
// properties, unit vectors and the finished 1:1 outlines in the same kit.
const inches=n=>(n/25.4).toFixed(2)
const inchPages=bagSheets(ctx,0,{unit:'in',bike:true})
assert.ok(inchPages.every(p=>p.scaleLabel.endsWith('/   in')&&pageText(p).includes(p.scaleLabel)&&pageText(p).includes('Length labels rounded to 0.01 in')))
const spec=pageText(inchPages[0])
for(const value of [body.bounds.w,body.bounds.h,body.width,body.perimeter])assert.ok(spec.includes(inches(value)+' in'))
assert.ok(spec.includes(custom.liters.toFixed(2)+' L'))
assert.match(spec,/110 g\/m².*43\.8 cm²/)
const perimeterText=inchPages.filter(p=>p.name.startsWith('Finished perimeter')).map(pageText).join(' ')
for(const edge of body.path){
 assert.ok(perimeterText.includes([...coords(edge.a),...coords(edge.b),edge.length].map(inches).join(' ')))
 if(edge.kind==='curve')assert.ok(perimeterText.includes([...coords(edge.c1),...coords(edge.c2)].map(inches).join(' ')))
 if(edge.kind==='arc')assert.ok(perimeterText.includes('R '+inches(edge.radius)+' · '))
}
assert.match(perimeterText,/Rounded coordinates can coincide.*DXF or SVG/)
const allInches=inchPages.map(pageText).join(' ')
assert.ok(allInches.includes([92,330,30,330,62,9].map(inches).join(' ')+' #FC782E'))
assert.ok(allInches.includes(inches(85)+' in pitch'))
for(const item of custom.ties)assert.ok(allInches.includes([item.station,item.spec.width,item.at.x,item.at.y,item.at.z].map(inches).join(' ')))
const forkInches=bagSheets(ctx,1,{unit:'in',bike:true,side:'left'}).map(pageText).join(' ')
const leftPose=pair.poses.find(p=>p.side==='left')
assert.ok(forkInches.includes([...coords(leftPose.origin),leftPose.origin.z].map(inches).join(' ')))
assert.ok(forkInches.includes('Blade gap '+inches(pair.spec.gap)+' in.'))
assert.match(forkInches,/Face 25° forward/)
assert.ok(pageText(bagSheets(ctx,2,{unit:'in'})[0]).includes('Bar gap '+inches(front.spec.gap)+' in.'))
const artPage=bagProofPage(ctx,0,{unit:'in'},'outer').sheet
assert.ok(pageText(artPage).includes([75,12,-25].map(n=>inches(n)+' in').join(' ')+' 15.00°'))
assert.ok(artPage.scaleLabel.endsWith('/   in'))
const linework=sheet=>sheet.items.filter(e=>e.type==='path')
for(const unit of ['mm','in'])for(const digits of [0,1,2,3,4]){
 const value=n=>(n/(unit==='in'?25.4:1)).toFixed(digits)
 const settings={unit,digits,bike:true}
 const drawings=bagSheets(ctx,0,settings)
 const expected='Length labels rounded to '+(10**-digits).toFixed(digits)+' '+unit
 assert.ok(drawings.every(p=>pageText(p).includes(expected)))
 if(unit==='in'&&digits<2)assert.ok(drawings.every(p=>pageText(p).includes('Small values may round to zero')))
 assert.ok(pageText(drawings[0]).includes(value(body.bounds.w)+' '+unit))
 assert.deepEqual(linework(drawings[0]),linework(inchPages[0]))
 const zipperPage=drawings.find(p=>p.name.startsWith('Zippers'))
 assert.ok(pageText(zipperPage).includes([92,330,30,330,62,9].map(value).join(' ')+' #FC782E'))
 assert.deepEqual(linework(zipperPage),linework(inchPages.find(p=>p.name===zipperPage.name)))
 const proofText=pageText(bagProofPage(ctx,0,settings,'outer').sheet)
 assert.ok(proofText.includes(expected))
 assert.ok(proofText.includes([75,12,-25].map(n=>value(n)+' '+unit).join(' ')+' 15.00°'))
}
for(const digits of [-1,1.5,5,NaN]){
 assert.deepEqual(bagSheets(ctx,0,{unit:'in',bike:true,digits}),inchPages)
}
for(const paper of ['Letter','A4','A3','Tabloid','Roll']){
 const all=bagSheets(print(paper,22),0,{mode:'both',bike:true})
 const tiles=all.filter(p=>p.tile)
 const combined=bagSheets(print(paper,22),0,{mode:'both',bike:true,unit:'in',digits:0})
 assert.deepEqual(combined.filter(p=>p.tile),tiles)
 assert.ok(combined.filter(p=>!p.tile).every(p=>p.scaleLabel.endsWith('/   in')))
 assert.ok(paper==='Roll'?tiles.length===1:tiles.length>1)
 const {across,down}=tiles[0].tile
 assert.equal(tiles.length,across*down)
 for(const p of all){
   assert.doesNotMatch(sheetSvg(p),/NaN|Infinity|undefined|PRIVATE/)
   if(p.tile){
     const group=p.items.find(item=>item.type==='group')
     assert.equal(group.scale,1)
     near(group.drawing.w,body.bounds.w+8)
     near(group.drawing.h,body.bounds.h+8)
     assert.match(pageText(p),/100%/)
   }
 }
}
const stop=()=>assert.fail('An unselected writer ran')
const writers={step:async s=>bagStep(k,s),proof:stop,glb:stop}
const zip=await bagFile(print(),0,defaults,writers)
assert.equal(zip.ext,'zip')
assert.doesNotMatch(zip.name,/PRIVATE/)
const files=unzipSync(zip.bytes)
assert.deepEqual(Object.keys(files).sort(),['Bag envelope.step','Finished outline.dxf','Fit template.pdf','Maker specification.pdf','Read me.txt'])
assert.doesNotMatch(text(files['Read me.txt']),/PRIVATE/)
assert.match(text(files['Read me.txt']),/Maker specification\.pdf +\/ +Lengths in millimeters \(mm\)/)
checkStep(text(files['Bag envelope.step']),custom,custom.poses)
for(const [file,mode] of [['Maker specification.pdf','maker'],['Fit template.pdf','template']]){
 const doc=await pdf(files[file])
 assert.doesNotMatch(doc.getTitle(),/PRIVATE/)
 assert.equal(doc.getPageCount(),bagSheets(print(),0,{mode}).length)
 assert.equal(doc.catalog.getOrCreateViewerPreferences().dict.get(PDFName.of('PrintScaling')).toString(),'/None')
 for(const [j,page] of doc.getPages().entries()){
   const s=bagSheets(print(),0,{mode})[j]
   near(page.getWidth()*25.4/72,s.w);near(page.getHeight()*25.4/72,s.h)
 }
 await put(file,files[file])
}
const empty={...defaults,contents:[]}
await assert.rejects(()=>bagFile(print(),0,empty,writers),/at least one/)
await assert.rejects(()=>bagFile(print(),0,{...defaults,art:true},{...writers,proof:()=>''}),/artwork/)
const outline=await bagFile(print(),0,{...empty,contents:['dxf','svg']},{...writers,step:stop})
assert.deepEqual(Object.keys(unzipSync(outline.bytes)).sort(),['Finished outline.dxf','Finished outline.svg','Read me.txt'])
const guides=unzipSync((await bagFile(print(),0,{...empty,zipperGuides:true,contents:['dxf','svg']},{...writers,step:stop})).bytes)
for(const ext of ['dxf','svg']){
  const perimeter='Finished outline.'+ext
  assert.deepEqual(guides[perimeter],unzipSync(outline.bytes)[perimeter])
  assert.doesNotMatch(text(guides[perimeter]),/ZIPPER|_ZIP_|REFERENCE_NO_CUT/)
  for(const face of ['Inner','Outer']){
    const source=text(guides['Reference only/'+face+' zippers - do not cut.'+ext])
    assert.match(source,/REFERENCE_NO_CUT/)
    assert.doesNotMatch(source,/FINISHED_OUTLINE|PRIVATE/)
    if(ext==='svg')assert.equal(source.match(/viewBox="[^"]+"/)[0],svg.match(/viewBox="[^"]+"/)[0])
  }
}
assert.match(text(guides['Reference only/Outer zippers - do not cut.svg']),/M92 -330 L30 -330/)
assert.match(text(guides['Reference only/Inner zippers - do not cut.dxf']),/REFERENCE_NO_CUT_INNER_ZIP_2_PULL/)
assert.match(text(guides['Read me.txt']),/DO NOT CUT/)
const illustration=new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="128"><rect width="300" height="128" rx="10" fill="#365C6B"/><path d="M40 128L150 0L260 128Z" fill="#BAD4A3"/></svg>').render().asPng()
const proof=()=>Promise.resolve('data:image/png;base64,'+Buffer.from(illustration).toString('base64'))
const proofOptions={...defaults,contents:['maker','stl'],art:true,details:true,bike:true}
const visual=unzipSync((await bagFile(print(),0,proofOptions,{...writers,proof})).bytes)
for(const face of ['outer','inner','edge'])assert.deepEqual(Buffer.from(visual['Artwork/'+face+' proof.png']),Buffer.from(illustration))
const maker=await pdf(visual['Maker specification.pdf'])
assert.equal(maker.getPageCount(),bagSheets(print(),0,proofOptions).length+3)
const inchKit=unzipSync((await bagFile(print(),0,{...proofOptions,unit:'in',digits:0,zipperGuides:true,
 contents:['maker','template','dxf','svg','stl','step','glb']},{...writers,proof,glb:async settings=>{
   assert.deepEqual(settings,{art:true,attachments:true,side:undefined,bike:false})
   return Uint8Array.of(1)
 }})).bytes)
const manifest=text(inchKit['Read me.txt'])
assert.match(manifest,/Length labels rounded to 1 in.*full-precision outline/)
for(const [file,data] of Object.entries(inchKit)){
 if(file==='Read me.txt')continue
 const units=manifest.split('\r\n').find(s=>s.startsWith(file+'   /   '))
 assert.ok(units?.endsWith(file==='Maker specification.pdf'?'(in)':file.endsWith('.glb')?'(m)':file.endsWith('.png')?'(px), appearance only':'(mm)'),file)
 if(file.endsWith('.svg')||file.endsWith('.dxf'))assert.deepEqual(data,guides[file])
}
assert.deepEqual(inchKit['Bag envelope.stl'],visual['Bag envelope.stl'])
checkStep(text(inchKit['Bag envelope.step']),custom,custom.poses)
assert.match((await pdf(inchKit['Maker specification.pdf'])).getTitle(),/ · in$/)
assert.match((await pdf(inchKit['Fit template.pdf'])).getTitle(),/ · mm$/)
await put('Proof.pdf',visual['Maker specification.pdf'])
await put('maker.zip',zip.bytes)
for(const key of ['template','svg','dxf','step','stl','maker']){
 const single=await bagFile(print(),0,{...defaults,kind:key},{...writers,proof:stop})
 assert.equal(single.ext,key==='template'||key==='maker'?'pdf':key)
 assert.ok(single.bytes.length>120)
}
console.log('Bag exports passed across eight styles, both fork sides, 16 zippers, mixed arcs and cubic curves, reopened STEP, watertight STL, full-size DXF/SVG, separate placement overlays, private ZIP and five paper sizes.')
// A non-roll bag needs both views to reconstruct it. Compare actual 3D
// bytes with the independent swept volume in the solver, including folds
// crossing triangulation diagonals, concavities and sloped rear surfaces.
{
 const profile=[{level:0,back:.1,front:.55},{level:.42,back:.04,front:1},{level:.7,back:0,front:.87},{level:1,back:0,front:.55}]
 const box=[{x:-150,y:-100},{x:150,y:-100},{x:150,y:100},{x:-150,y:100}]
 const presets=[
   [box,[{level:0,back:0,front:.5},{level:1,back:0,front:1}]],
   [bars,profile],
   [box.map(v=>({...v,r:12})),profile],
   [points,profile],
   [box,Array.from({length:12},(_,i)=>({level:i/11,front:i%2?.95:1,back:i%3?.20:0}))],
   // Rounded outlines can differ measurably from the display tessellation.
   ...[[30,30,14],[42,33,16],[100,100,49],[80,80,39],[75,55,25]].map(([w,h,r])=>[
      [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>({x:x*w/2,y:y*h/2,r})),
      [{level:0,back:.14,front:.76},{level:1,back:0,front:1}]])
 ]
 for(const [j,[panel,sideProfile]] of presets.entries()){
   const bike=solve([{kind:'handlebar',width:100,points:panel,sideProfile,
       finish:{...finish,print:undefined,piping:{diameter:4,color:'#771122'}}}])
   const p=bike.s.bags[0],b=bagShape(p)
   assert.equal(b.sideProfile.length,sideProfile.length)
   const mesh=bagStl(b),cad=bagStep(k,b)
   verifyBagStl(mesh,b)
   const loaded=k.importStep(cad)
   const solids=k.getSubShapes(loaded,'solid')
   assert.equal(solids.length,1)
   assert.ok(k.isValid(solids[0]))
   const vol=k.getVolume(solids[0])
   assert.ok(Math.abs(vol/p.liters/1e6-1)<.0005)
   if(!j){
      near(vol,4500000,.03)
      assert.throws(()=>verifyBagStl(mesh,{...b,volume:6000000}))
      assert.throws(()=>bagStep(k,{...b,volume:6000000}))
      const files=unzipSync((await bagFile(bike,0,{...defaults,contents:['dxf','svg','stl','step']},writers)).bytes)
      assert.deepEqual(files['Bag envelope.stl'],mesh)
      for(const ext of ['svg','dxf']){
        const side=await bagFile(bike,0,{...defaults,kind:ext,projection:'side'},writers)
        assert.deepEqual(files['Side profile.'+ext],side.bytes)
        assert.notDeepEqual(files['Finished outline.'+ext],side.bytes)
        assert.match(side.name,/side profile/)
      }
      const csv=text(files['Side profile.csv']).trim().split(/\r?\n/)
      assert.deepEqual(csv[1].split(',').map(Number),[0,-100,0,50,50,40])
      assert.deepEqual(csv[2].split(',').map(Number),[200,100,0,100,100,40])
      assert.match(text(files['Read me.txt']),/are projections/)
      assert.match(text(files['Read me.txt']),/Piping.*4 mm/)
      assert.doesNotMatch(text(files['Read me.txt']),/PRIVATE/)
   }
   console.log('PASS verified shaped envelope',j+1,'of',presets.length)
 }
}
