// Synthetic maker packets only. Keep all intermediate files in memory.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {PDFDocument} from 'pdf-lib'
import {Resvg} from '@resvg/resvg-js'

const out=await build({stdin:{contents:[
  'export {firstPrefs} from "./ui/types"',
  'export {bagSheets,bagProofPage} from "./ui/print/bags"',
  'export {sheetSvg} from "./ui/print/svg"',
  'export {pdfFile} from "./ui/print/pdf"'
].join('\n'),resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',target:'node22',
loader:{'.woff':'binary'},banner:{js:'import {createRequire as requireFrom} from "node:module"; const require=requireFrom('+JSON.stringify(import.meta.url)+');'}})
const {bagSheets,bagProofPage,firstPrefs,sheetSvg,pdfFile}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))
const pt=(x,y,z=0)=>({x,y,z})
const profile=[pt(-164,-140),pt(164,-140),pt(164,62),pt(-164,62)]
const path=profile.map((a,i)=>{
  const b=profile[(i+1)%profile.length]
  return {a,b,i,kind:'line',length:Math.hypot(a.x-b.x,a.y-b.y)}
})
const poses=[{side:'center',origin:pt(700,310),u:pt(0,0,-1),v:pt(0,1),n:pt(1,0)}]
const sideProfile=[0,.01,.02,.17,.3,.44,.56,.67,.78,.86,.95,1].map(level=>({
  level,back:.08+.06*Math.sin(level*6),front:.68+level*.26
}))
const piping={color:'#e36619',diameter:6.35}
const finish={
  face:{name:'Ripstop nylon',gsm:110,color:'#446965'},edge:{name:'Cordura 500D',gsm:220,color:'#344354'},
  trim:'#263443',zip:'#ffb420',patchArea:15,piping,
  print:{asset:'SENSITIVE ART',mode:'repeat',size:20,x:0,y:0,rotation:0,face:'both'}
}
const spec={kind:'handlebar',name:'SENSITIVE NAME',notes:'SENSITIVE COMMENT',enabled:true,width:120,gap:28,sideProfile,finish}
const zippers=['outer','inner'].map(face=>({a:[-120,-60],b:[120,10],face,color:'#ef5800',width:7}))
const plan={spec,profile,outline:profile,path,poses,anchors:[],panelArea:141770,gussetArea:98540,
  warnings:[],liters:5.89,fabricGrams:391.2,zippers}
const ctx=(paper='Letter',p=plan)=>({doc:{name:'SENSITIVE BIKE',revision:'SENSITIVE REV',design:{}},
  s:{bags:[p]},print:{...firstPrefs.print,paper,margin:22,stamp:'SENSITIVE SHOP'}})
const text=q=>q.items.filter(i=>i.type==='text').map(i=>i.value).join(' ')
const size=(n,u,d)=>{
  const v=u==='in'?n/25.4:n
  return (Math.abs(v)<.5*10**-d?0:v).toFixed(d)+' '+u
}
const stationTitle='Handlebar side profile'

for(const paper of ['Letter','A4','A3','Tabloid','Roll']){
  let templates
  for(const [unit,digits] of [['mm',2],['in',4],['in',0]]){
    const pages=bagSheets(ctx(paper),0,{mode:'both',unit,digits})
    const tiles=pages.filter(page=>page.tile)
    assert.ok(tiles.length)
    if(templates)assert.deepEqual(tiles,templates)
    templates=tiles
    for(const tile of tiles){
      assert.match(text(tile),/Front projection.*328.00 mm × 202.00 mm.*Develop flat patterns/)
      assert.match(text(tile),/Piping Ø 6.35 mm #e36619/)
      assert.equal(tile.items.find(i=>i.type==='group').scale,1)
    }
    const sheet=pages.find(p=>p.name===stationTitle)
    const pageText=text(sheet)
    const markers=sheet.items.filter(i=>i.type==='text'&&i.align==='middle'&&/^\d+$/.test(i.value))
    assert.deepEqual(markers.map(m=>+m.value),Array.from({length:12},(_,i)=>i+1))
    assert.ok(markers.slice(1).every((m,i)=>markers[i].y-m.y>4.7))
    assert.match(pageText,/Height Panel Y Rear inset Front reach Depth Bar gap/)
    assert.match(pageText,/Bar gap runs horizontally/)
    const v=n=>size(n,unit,digits).split(' ')[0]
    for(const [i,s] of sideProfile.entries()){
      const row=[i+1,...[202*s.level,-140+202*s.level,s.back*120,s.front*120,(s.front-s.back)*120,28+s.back*120].map(v)].join(' ')
      assert.ok(pageText.includes(row),row)
    }
    const cover=text(pages[0])
    assert.match(cover,/Projected width.*Projected height.*Nominal depth.*5.89 L/)
    assert.match(cover,/1417.7 cm².*985.4 cm².*391.2 g/)
    assert.ok(cover.includes('Finished diameter '+size(6.35,unit,digits)))
    assert.ok(pages[0].items.some(i=>i.type==='path'&&i.fill===piping.color))
    assert.ok(pages.filter(q=>q.name.startsWith('Zippers')).every(q=>text(q).includes('projected length')))
    for(const page of pages){
      assert.doesNotMatch(sheetSvg(page),/NaN|Infinity|undefined|SENSITIVE/)
      for(const i of page.items.filter(i=>i.type==='text')){
        assert.ok(i.x>=0&&i.x<=page.w&&i.y>=0&&i.y<=page.h)
      }
    }
    if(paper==='Letter'&&unit==='mm'){
      const bytes=await pdfFile(pages,{name:'Velodraft',revision:'mm'},'Bag maker')
      assert.equal((await PDFDocument.load(bytes)).getPageCount(),pages.length)
      for(const page of pages.slice(0,2)){
        const raster=new Resvg(sheetSvg(page),{fitTo:{mode:'width',value:820}}).render()
        assert.equal(raster.width,820)
        if(process.argv.includes('--preview'))console.log(Buffer.from(raster.asPng()).toString('base64'))
      }
    }
  }
}
for(let count=2;count<=12;count++){
  const stations=Array.from({length:count},(_,i)=>({level:i/(count-1),front:1,back:.05}))
  const p={...plan,spec:{...spec,sideProfile:stations}}
  const page=bagSheets(ctx('Letter',p),0).find(p=>p.name===stationTitle)
  assert.ok(page&&text(page).includes(count+' 202.00 62.00 6.00 120.00 114.00 34.00'))
}
const proof=bagProofPage(ctx(),0,{},'outer')
assert.match(text(proof.sheet),/projected dimensions/)
for(const kind of ['custom','full','top','partial','saddle','handlebar','fork']){
  const item={...plan,spec:{...spec,kind,sideProfile:undefined},poses:kind==='fork'?[{...poses[0],side:'right'}]:poses}
  const pages=bagSheets(ctx('A4',item),0)
  assert.ok(!pages.some(p=>p.name===stationTitle))
  assert.match(text(pages[0]),/Sewn piping.*#e36619.*6.35 mm/)
  const plain=bagSheets(ctx('A4',{...item,spec:{...item.spec,finish:{...finish,piping:undefined}}}),0)
  assert.doesNotMatch(plain.map(text).join(' '),/Sewn piping|Projected width|Projected front perimeter/)
}
console.log('Bag maker profile passed for 2–12 stations, 5 paper sizes, mm/in, 1:1 templates, material areas, piping and PDF output.')
