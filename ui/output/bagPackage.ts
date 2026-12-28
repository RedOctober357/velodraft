import {strToU8,zipSync} from 'fflate'
import {PDFDocument} from 'pdf-lib'
import type {Unit} from '../types'
import {pdfFile} from '../print/pdf'
import {type BagContext,type BagSheetOptions,type ProofFace,bagSheets,bagProofPage,bagRounding} from '../print/bags'
import {type BagShape,bagAxes,bagShape,placementName,sideOutline} from './bagShape'
import {bagDxf,bagSvg,zipperLayers} from './bagOutline'
import {bagStl} from './bagStl'
import {fromBase64} from '../bytes'
import {compact} from '../math'

export const bagFormats={
 maker:{label:'Maker PDF',file:'Maker specification.pdf',ext:'pdf',info:'Dimensions, curves, materials, zippers and attachment stations.'},
 template:{label:'1:1 template',file:'Fit template.pdf',ext:'pdf',info:'Print at actual size. Match the crosses and verify the 100 mm scale.'},
 dxf:{label:'DXF',file:'Finished outline.dxf',ext:'dxf',info:'Full-size panel with true arcs and cubic splines, in mm.'},
 svg:{label:'SVG',file:'Finished outline.svg',ext:'svg',info:'1:1 vector outline in mm for a drawing or pattern editor.'},
 step:{label:'STEP',file:'Bag envelope.step',ext:'step',info:'AP242 solid in mm. Reopened and checked before saving.'},
 stl:{label:'STL',file:'Bag envelope.stl',ext:'stl',info:'Closed triangle mesh for a size check. Import in mm.'},
 glb:{label:'GLB',file:'Bag appearance.glb',ext:'glb',info:'3D color model for visual review. glTF units are meters.'}
} as const
export type BagFormat=keyof typeof bagFormats
export const formats=Object.keys(bagFormats) as BagFormat[]
export type BagOptions=Omit<BagSheetOptions,'mode'>&{
 kind:BagFormat|'zip',contents:BagFormat[],art:boolean,attachments:boolean,onBike:boolean,zipperGuides?:boolean,projection?:'front'|'side'
}
export const defaults:BagOptions={kind:'zip',contents:['maker','template','dxf','step'],art:false,attachments:true,onBike:false,bike:false,details:false}
export type Writers={
 step:(shape:BagShape)=>Promise<string>,
 glb:(settings:{art:boolean,attachments:boolean,side?:BagOptions['side'],bike:boolean})=>Promise<Uint8Array>,
 proof:(face:ProofFace,side?:BagOptions['side'])=>Promise<string>,
 progress?:(message:string)=>void
}
export const selectedFormats=(o:BagOptions)=>o.kind==='zip'?formats.filter(k=>o.contents.includes(k)):[o.kind]
export function proofPages(scene:BagContext,i:number,o:BagOptions){
 const print=scene.s.bags[i].spec.finish?.print
 if(!o.art||!print)return []
 const faces:ProofFace[]=print.face==='all'?['outer','inner','edge']:print.face==='both'?['outer','inner']:[print.face]
 return faces.map(face=>bagProofPage(scene,i,o,face))
}
type Proof=ReturnType<typeof bagProofPage>
async function bagPdf(scene:BagContext,i:number,o:BagOptions,mode:'maker'|'template',proofs:{page:Proof,bytes:Uint8Array}[]){
 const pages=bagSheets(scene,i,{...o,details:mode==='maker'&&o.details,mode})
 const title=bagFormats[mode].label
 // pdfFile writes the supplied labels to document metadata. Do not let the
 // document title, shop details or client revision leak into the packet.
 const unit=mode==='maker'?o.unit??'mm':'mm'
 const raw=await pdfFile([...pages,...proofs.map(p=>p.page.sheet)],{name:'Velodraft',revision:unit},title)
 if(!proofs.length)return raw
 const pdf=await PDFDocument.load(raw,{updateMetadata:false}),scale=72/25.4
 for(const [n,{page,bytes}] of proofs.entries()){
   const target=pdf.getPage(pages.length+n),r=page.rect
   const image=await pdf.embedPng(bytes)
   const {width,height}=image.scaleToFit(scale*r.w,scale*r.h)
   target.drawImage(image,{x:(r.x+r.w/2)*scale-width/2,y:target.getHeight()-(r.y+r.h/2)*scale-height/2,width,height})
 }
 return pdf.save()
}
function readme(scene:BagContext,i:number,body:BagShape,files:string[],unit:Unit='mm',digits?:number){
 const q=scene.s.bags[i].spec,b=body.bounds
 const fileUnits=(file:string)=>{
   if(file===bagFormats.maker.file)return unit==='in'?'Lengths in inches (in)':'Lengths in millimeters (mm)'
   if(file===bagFormats.template.file)return '1:1 in millimeters (mm)'
   if(file===bagFormats.glb.file)return 'Meters (m)'
   if(file===bagFormats.stl.file)return 'Import in millimeters (mm)'
   if(file.endsWith('.png'))return 'Pixels (px), appearance only'
   return 'Millimeters (mm)'
 }
 return [
   'Velodraft   /   '+body.name+'   /   '+placementName(body.poses),'',
   (body.sideProfile?'Front projection   ':'Finished panel   ')+compact(b.w,3)+' x '+compact(b.h,3)+' mm',
   (body.sideProfile?'Nominal depth   ':'Extrusion   ')+compact(body.width,3)+' mm',
   (body.sideProfile?'Projected perimeter   ':'Perimeter   ')+compact(body.perimeter,3)+' mm',
   ...(body.sideProfile?[
     'Side profile   /   The front and side views are projections, not unfolded patterns.',
     'Measure forward from the rear datum, '+compact(q.gap,4)+' mm in front of the bar. Side-view Y uses the same bar center as the front.',
     'Join adjacent stations with straight lines. Add seam allowances after developing the panels.',
     'Envelope volume   '+compact(body.volume!/1e6,4)+' L'
   ]:[]),
   ...(q.finish?.piping?['Piping   '+compact(q.finish.piping.diameter,4)+' mm · '+q.finish.piping.color+' · weight excluded']:[]),
   'Quantity   '+body.poses.length,'',bagAxes(q),
   ...(files.includes(bagFormats.maker.file)?['Maker PDF   /   '+bagRounding(unit,digits)+'. Use DXF or SVG for the full-precision outline.']:[]),
   'Use the finished line. Allow for seams, binding, zips and construction separately.',
   ...(q.kind==='fork'?['The panel outline shows the right-side view. Mirror for a left bag and keep artwork upright.']:[]),
   'Check actual fit and fasteners. Bag drawings do not authorize drilling.',
   'STEP and STL use mm, X forward, Y left, Z up, with the bottom bracket as origin.',
   'The 3D solids are outer envelopes only. GLB is a visual model in meters.',
   'Print fit templates at 100% with scaling off. Confirm the 100 mm gauge with a ruler.',
   ...(files.some(name=>name.startsWith('Reference only/'))?[
     '', 'Zipper references   /   DO NOT CUT',
     'Keep these overlays off the cutter. They use the same origin and orientation as the finished outline.',
     'Overlay each face at 1:1. The circle marks the pull start (A) and the cross marks the end (B).',
     'The inner panel uses the same coordinates. Reverse the outline to see the other side from outside.',
     ...scene.s.bags[i].warnings.filter(s=>/^Zipper /.test(s)).map(s=>'Review  /  '+s)
   ]:[]),
   '','Files and units',...files.map(file=>file+'   /   '+fileUnits(file))
 ].join('\r\n')+'\r\n'
}
// Every branch uses one immutable, validated editor snapshot. Even the
// single-file path excludes sibling bags and private document labels.
export async function bagFile(scene:BagContext,i:number,o:BagOptions,write:Writers){
 const plan=scene.s.bags[i],body=bagShape(plan,o.side)
 const pick=selectedFormats(o),files:Record<string,Uint8Array>={}
 if(!pick.length)throw Error('Choose at least one file for this package.')
 const proof=pick.includes('maker')?proofPages(scene,i,o):[]
 const proofs:{page:Proof,bytes:Uint8Array}[]=[]
 for(const page of proof){
   write.progress?.('Rendering the fabric proof…')
   const uri=await write.proof(page.face,page.side)
   if(!uri.startsWith('data:image/png;base64,'))throw Error('Unable to render the selected artwork.')
   proofs.push({page,bytes:fromBase64(uri.split(',')[1])})
 }
 const label='Velodraft '+body.name+' '+(i+1)+(plan.spec.kind==='fork'?' - '+placementName(body.poses):'')
 for(const key of pick){
   const format=bagFormats[key]
   write.progress?.('Preparing '+format.label+'…')
   const side=!!body.sideProfile&&(key==='dxf'||key==='svg')&&o.kind!=='zip'&&o.projection==='side'
   const view=side?sideOutline(body):body
   const bytes=key==='maker'||key==='template'?await bagPdf(scene,i,o,key,key==='maker'?proofs:[]):
      key==='dxf'?strToU8(bagDxf(view).file()):key==='svg'?strToU8(bagSvg(view)):
      key==='stl'?bagStl(body):key==='step'?strToU8(await write.step(body)):
      await write.glb({art:o.art&&!!plan.spec.finish?.print,attachments:o.attachments,side:o.side,bike:o.onBike})
   if(!bytes.length)throw Error('No data for '+format.label+'. Review the selected bag.')
   if(o.kind!=='zip')return {name:label+(side?' - side profile':'')+' - '+format.label,ext:format.ext,bytes}
   files[format.file]=bytes
   if(body.sideProfile&&(key==='dxf'||key==='svg')){
     const side=sideOutline(body)
     files['Side profile.'+key]=strToU8(key==='dxf'?bagDxf(side).file():bagSvg(side))
   }
   if(o.zipperGuides&&(key==='dxf'||key==='svg')){
      for(const [name,overlay] of Object.entries(zipperLayers(body,plan,key)))files[name]=strToU8(overlay)
   }
 }
 for(const {page,bytes} of proofs)files['Artwork/'+page.face+' proof.png']=bytes
 if(body.sideProfile){
   const {bounds:b,width}=body
   const lines=['Height from bottom (mm),Bar center Y (mm),Rear inset (mm),Front reach (mm),Depth (mm),Rear from bar tangent (mm)']
   for(const {level,back,front} of body.sideProfile){
      const h=level*b.h
      lines.push([h,b.bottom+h,back*width,front*width,(front-back)*width,plan.spec.gap+back*width].map(n=>compact(n,7)).join(','))
   }
   files['Side profile.csv']=strToU8(lines.join('\r\n')+'\r\n')
 }
 write.progress?.('Packing selected files…')
 files['Read me.txt']=strToU8(readme(scene,i,body,Object.keys(files),o.unit,o.digits))
 return {name:label+' - maker package',ext:'zip',bytes:zipSync(files,{level:5})}
}

export function stepRequest(bag:BagShape,signal:AbortSignal):Promise<string>{
 return new Promise((resolve,reject)=>{
   signal.throwIfAborted()
   const worker=new Worker('./step-worker.js',{name:'Velodraft bag solid'})
   const cancel=()=>fail('Export cancelled.')
   const stop=()=>{worker.terminate();clearTimeout(timeout);signal.removeEventListener('abort',cancel)}
   const fail=(msg:string)=>{stop();reject(Error(msg))}
   const timeout=window.setTimeout(()=>fail('STEP timed out. Simplify the curves or try the outline format.'),120000)
   signal.addEventListener('abort',cancel,{once:true})
   worker.onmessage=({data})=>{
     if(!data.step)return fail(data.error||'Could not verify the bag solid.')
     stop();resolve(data.step)
   }
   worker.onerror=e=>{e.preventDefault();fail('Could not start the STEP writer. Check the Windows package.')}
   worker.onmessageerror=()=>fail('Could not read the STEP result.')
   try{worker.postMessage({bag})}catch{fail('Could not send the bag dimensions to the STEP writer.')}
 })
}
