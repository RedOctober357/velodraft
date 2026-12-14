// Export the exact guide plan used by the retained sheets. Finish the ZIP
// in memory before opening the file dialog, so a failed part cannot leave
// a partial kit at the chosen path.
import {Zip,ZipDeflate,ZipPassThrough,strToU8} from 'fflate'
import {fromBase64} from './bytes'
import {Doc,GuideOptions,MeshFile,Pattern,shopName} from './types'
import {guideNote,receive} from './shop'
import type {Sheet} from './print/draft'
import {placement,checkArmGuide,MakeArmGuide} from './linkage/memberGuidePlan'
import {includedGuides} from './print/guides'

export async function guideArchive(doc:Doc,pages:Sheet[],pdf:Uint8Array,status:(value:string)=>void,
                                    make:(doc:Doc,p:Pattern,opt:GuideOptions)=>Promise<MeshFile[]>,makeArm?:MakeArmGuide){
 const selected=includedGuides(pages)
 if(!selected.length)throw Error('Select a sheet with an available tracing guide.')
 const chunks:Uint8Array[]=[]
 let error:Error|undefined,done=false
 const zip=new Zip((e,bytes,last)=>{if(e){error=e;return}chunks.push(bytes);done=last})
 const put=(key:string,bytes:Uint8Array,packed=false)=>{
    const f=packed?new ZipPassThrough(key):new ZipDeflate(key,{level:4})
    zip.add(f);f.push(bytes,true)
    if(error)throw error
 }
 const summary=[doc.name+'   /   Rev '+doc.revision,
    'Open Workshop.pdf for placement and orientation. Each folder matches its guide ID.',
    'Print in mm at 100%, flat back down. R = drive stay. L = non-drive stay.',
    'Base bands identify the ends. One is start and two is finish. Read raised letters from base to rim.',
    ...(pages.some(p=>p.armGuides)?['Arm folders use D for drive and N for non-drive. The last letter is the joint. Match both material stripes.']:[]),
    'Label short guides by hand. Verify on an offcut. Trace only. Remove before cutting.','']
 put('Workshop.pdf',pdf,true)
 const seen=new Set<string>()
 let index=0
 for(const [i,page] of pages.entries()){
    for(const g of page.armGuides??[]){
       const code=g.id.replace(' ','-'),key='Arm-'+code
       if(!/^[A-Z]{2}[DN]-[A-Z]$/.test(code)||seen.has(key))throw Error('Check the arm IDs in this packet.')
       seen.add(key)
       const name='Page '+(i+1)+'   /   '+key+'   /   '+g.position+'   /   '+g.query.side+(page.binderPage?'   /   Binder p. '+page.binderPage:'')
       if(g.hold){summary.push(name+'   /   HOLD · no STL · '+g.hold);continue}
       if(!makeArm)throw Error('Arm guide generator unavailable.')
       status('Guide '+(++index)+' of '+selected.length+' · '+g.id)
       const {files}=checkArmGuide(g,await makeArm(doc,g.query))
       const split=g.query.options.split
       summary.push(name+'   /   '+(split?'Split pair':'Sleeve')+(g.changes.length?'   /   '+g.changes.join(' · '):''))
       const dir='Guides/'+key+'/'
       put(dir+'Placement.txt',strToU8(placement(doc,g)))
       for(const [j,f] of files.entries()){
         const data=fromBase64(f.base64)
         if(data.length<134||data.length!==84+new DataView(data.buffer,data.byteOffset).getUint32(80,true)*50)throw Error('Check STL geometry for '+key)
         put(dir+key+(split?j?'-reverse':'-datum':'')+'.stl',data)
       }
    }
    for(const {p,opt,hold,changes,sc} of page.guides||[]){
       const key=p.guideId.replace(' ','-')
       if(!/^[A-Z]{2,3}-[AB]$/.test(key)||seen.has(key))throw Error('Check the tube IDs in this packet.')
       seen.add(key)
       const name='Page '+(i+1)+'   /   '+key+'   /   '+shopName(p.id)+' to '+receive(p.into)+(page.binderPage?'   /   Binder p. '+page.binderPage:'')
       if(hold){summary.push(name+'   /   HOLD · no STL · '+hold);continue}
       status('Guide '+(++index)+' of '+selected.length+' · '+p.guideId)
       const files=await make(doc,p,opt)
       if(files.length!==(opt.split?2:1))throw Error('Incomplete guide geometry for '+key)
       summary.push(name+'   /   '+(opt.split?'Split pair':'Sleeve')+(changes.length?'   /   '+changes.join(' · '):''))
       const root='Guides/'+key+'/'
       put(root+'Placement.txt',strToU8(guideNote(doc,p,opt,sc)))
       for(const [j,f] of files.entries()){
         const data=fromBase64(f.base64)
         if(data.length<134||data.length!==84+new DataView(data.buffer,data.byteOffset).getUint32(80,true)*50)throw Error('Check STL geometry for '+key)
         put(root+key+(opt.split?j?'-reverse':'-datum':'')+'.stl',data)
       }
    }
 }
 status('Packing files…')
 put('Contents.txt',strToU8(summary.join('\r\n')+'\r\n'))
 zip.end()
 if(error)throw error
 if(!done)throw Error('The guide archive is incomplete.')
 const out=new Uint8Array(chunks.reduce((n,b)=>n+b.length,0))
 let offset=0
 for(const b of chunks){out.set(b,offset);offset+=b.length}
 return out
}
