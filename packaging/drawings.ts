// Use the same PDF, DXF and mesh routines as the editor.
import {execFileSync} from 'node:child_process'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import path from 'node:path'
import {pdfFile} from '../ui/print/pdf'
import {firstPrefs} from '../ui/types'
import {produce} from '../ui/print/book'
import {swapSheet} from '../ui/print/swap'
import {packDefault} from '../ui/print/packet'
import {frameDxf,patternDxf,stayDxf} from '../ui/output/dxf'
import {guideNote} from '../ui/shop'
import {zipSync,strToU8} from 'fflate'
function call(cmd,args){
 const r=JSON.parse(execFileSync('target/release/engine.exe',[],{windowsHide:true,input:JSON.stringify({cmd,args})+'\n',maxBuffer:32e6}))
 if(r.error)throw Error(r.error)
 return r.value
}
async function build(){
 const root=process.argv[2]||'dist/Example designs',out=process.argv[3]||'dist/Samples'
 await mkdir(out,{recursive:true})
 const doc=call('read',{name:'Pine Ridge 29.velo',text:await readFile(path.join(root,'Pine Ridge 29.velo'),'utf8')})
 if(doc.name!=='Pine Ridge 29')throw Error('Use the clean practice file')
 const design=doc.design,s=call('solve',{design}),shop=firstPrefs.shop
 const pats=call('patterns',{design}),runs=call('schedules',{design,options:shop.schedule})
 const ctx={doc,s,shop,prefs:firstPrefs,pats,runs,print:firstPrefs.print}
 const save=(name,data)=>writeFile(path.join(out,name),data)
 const pages=(kind,id='all',options={})=>produce(ctx,{kind,id,mode:'both',end:'A',record:true,both:true,onlyRecord:false,notch:false,...options})
 const pdf=async(name,list)=>{
   console.log(name,list.length)
   await save(name+'-Letter.pdf',await pdfFile(list,doc,name))
 }
 await pdf('Chainstay',pages('Stays','cs'))
 await pdf('Seatstay',pages('Stays','ss'))
 await pdf('Marking-strips',pages('Strips','cs'))
 await pdf('Mill-and-wraps',[...pages('Notching','tt',{notch:true}),...pages('Notching','dt',{notch:true})])
 await pdf('Workshop',pages('Pack','all',{pack:{...packDefault,stock:true}}))
 await pdf('Design',[...pages('Design'),...pages('Spec'),...pages('Wheels'),...pages('Clearance')])
 const trial=call('frame_swap',{design,choices:{fork:'lyrik150',rear:'mx25',front:'trail25'}})
 await pdf('Fork-and-wheel-trial',[swapSheet(ctx,trial,'Lyrik E1 · 29″ × 150 · 44 offset')])
 await pdf('Check-print-scale',pages('Scale'))
 for(const [name,data] of [
  ['Side',frameDxf(ctx,{wheels:true,contacts:true,centers:true,triangle:false})],
  ['Chainstay',stayDxf(ctx,'cs')],['Seatstay',stayDxf(ctx,'ss')],
  ['Top-tube',patternDxf(ctx,pats,'tt','both')]
 ])await save(name+'.dxf',data.file())
 const p=pats.find(x=>x.id==='dt'&&x.end==='A')
 const options={...shop.guide,split:true,ring:false}
 const files=call('guide',{design,id:p.id,end:p.end,options})
 const zip={'Placement.txt':strToU8(guideNote(doc,p,options))}
 for(const f of files)zip[f.name+'.stl']=Buffer.from(f.base64,'base64')
 if(files.length!==2)throw Error('Missing guide half')
 await save('Down-tube-guide.zip',zipSync(zip,{level:4}))
 const rings=call('guide',{design,id:p.id,end:p.end,options:{...options,ring:true,split:false}})
 await save('Down-tube-fit-ring.stl',Buffer.from(rings[0].base64,'base64'))
 await save('Read first.txt',[
   'Pine Ridge 29   /   Sample workshop drawings',
   '',
   'These files match Pine Ridge 29.velo in Example designs. All dimensions are in millimeters.',
   'The geometry and setup values are for practice. Use your own verified stock and tooling.',
   '',
   'Begin with Check-print-scale-Letter.pdf. Print on US Letter at Actual size (100%).',
   'Measure the horizontal AND vertical scales before using the tiled drawings.',
   'Use the marks to register the overlap. Never align the cut edges of the paper alone.',
   'The mill sheets and tracing sleeves are for layout. Confirm the stripes at both ends.',
   'The fit ring checks bore clearance only. For the split guide read Placement.txt in the ZIP.',
   'Load DXF in millimeters. A centerline or profile is not a machine toolpath.',
   'Use separate copies for revisions. Re-export from the actual design after making changes.'
 ].join('\r\n'))
}
build().catch(e=>{console.error(e);process.exitCode=1})