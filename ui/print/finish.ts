import {PDFDocument,clip,endPath,popGraphicsState,pushGraphicsState,rectangle} from 'pdf-lib'
import {strToU8,zipSync} from 'fflate'
import type {Graphic} from '../FinishArt'
import {colorEnd,finishRows,paintLayers,maskKinds,type FinishRow} from '../paintPlan'
import {compact} from '../math'
import {csv} from '../output/csv'
import {toBase64} from '../bytes'
import {pdfFile} from './pdf'
import {Sheet,C,head,foot,newSheet,sheetSize,pageMargin,note,table,type PrintCtx,type Drawing} from './draft'
import {tile,plan} from './tile'

const station=(n?:number)=>n==null?'—':compact(n,2)
const label=(r:FinishRow)=>r.n+' · '+r.name
const guide=(r:FinishRow)=>r.check||'1:1 wrap'
export function finishCsv(rows:FinishRow[],art:Graphic[]){
 return csv({
    title:'Paint stations',
    columns:['Layer','Tube','Type','Hex','Color toward','From','Center or break (mm)','From A (mm)','From B (mm)','Width (mm)','Height (mm)','Wrap length (mm)','Face','Rotation (deg)','Review'],
    rows:[
      ...rows.map(r=>[r.n,r.name,maskKinds[r.m.kind],r.m.color,r.m.kind==='band'?'':colorEnd(r.m),r.m.from+' · '+r.ends[Number(r.m.from==='B')],r.m.at,r.at,r.at!=null&&r.t?r.t.length-r.at:undefined,r.m.kind==='split'?undefined:r.m.width,'',r.around,'Wrap','',guide(r)]),
      ...art.map(r=>['Art',r.name,r.kind,'','',r.id==='ht'?'B · '+r.ends[1]:'A · '+r.ends[0],r.id==='ht'?r.fromB:r.at,r.at,r.fromB,r.w,r.h,'',r.face,r.angle,r.check||'Flat art'])
    ]
 },3)
}
function swatches(q:Sheet,ctx:PrintCtx,rows:FinishRow[],top:number){
 const x=pageMargin(ctx),w=q.w-2*x
 const tubes=rows.filter((r,i)=>r.t&&rows.findIndex(m=>m.m.tube===r.m.tube)===i)
 if(!tubes.length||top+11+16*tubes.length>q.h-x-42)return
 q.text(x,top+5,'Developed color layout',3.7,C.ink,'bold')
 q.text(q.w-x,top+5,'Each strip shows one tube from A to B',2.9,C.muted,'plain','end',w*.52)
 tubes.forEach((r,i)=>{
    const t=r.t!,y=top+10+i*16
    const colors=paintLayers(t,ctx.doc.style,true)
    q.text(x,y+3,r.name,3.1,C.ink,'bold','start',w*.48)
    q.text(q.w-x,y+3,'A · '+r.ends[0]+'    /    '+station(t.length)+' mm    /    B · '+r.ends[1],2.9,C.muted,'plain','end',w*.5)
    for(const [j,d] of colors.stations.entries()){
       if(!j)continue
       const before=colors.stations[j-1]
       q.fill(x+w*before/t.length,y+5,w*(d-before)/t.length,6,colors.at((d+before)*.5))
    }
    q.box(x,y+5,w,6,.14,C.line)
 })
}
function schedule(ctx:PrintCtx,rows:FinishRow[],art:Graphic[]){
 const m=pageMargin(ctx),pages:Sheet[]=[]
 const count=Math.max(1,Math.floor((sheetSize(ctx.print).h-2*m-89-(art.length?7.4*(1+art.length):0))/13))
 const total=Math.ceil(rows.length/count)||1
 for(let i=0;i<total;i++){
    const q=newSheet(ctx,'Mask stations'),w=q.w-2*m
    const y=head(q,ctx,'Paint & graphics','Developed millimeters along the tube from the joint datum. A and B match the notching sheets.','Stations   /   '+(i+1)+' of '+total)
    const chunk=rows.slice(i*count,(i+1)*count)
    if(chunk.length){
      table(q,m,y,w,[['Layer',-27],['Type / width',-17],['From A',12],['From B',12],['Color',-15],['Template',-17]],
        chunk.map(r=>[label(r),maskKinds[r.m.kind]+(r.m.kind==='split'?'':' '+station(r.m.width)),station(r.at),station(r.at==null||!r.t?undefined:r.t.length-r.at),r.m.color,guide(r)]),
        {h:13,size:3.15,warn:chunk.flatMap((r,i)=>r.check?[i]:[])})
      chunk.forEach((r,j)=>{
        const yy=y+13*(j+1)+12
        q.text(m+2,yy,'A · '+r.ends[0]+'    /    B · '+r.ends[1]+(r.m.kind==='band'?'':'    /    Color toward '+colorEnd(r.m)),2.57,C.muted,'plain','start',w*.67)
        q.box(m+w*.68+2,yy-1.7,w*.15-4,1.8,.1,C.line,r.m.color)
      })
    }
    const y2=chunk.length?y+13*(chunk.length+1)+5:y
    let mapAt=y2
    if(i===total-1&&art.length){
      mapAt=table(q,m,y2,w,[['Artwork',-18],['Face',-14],['From A',12],['From B',12],['Flat W × H',21],['Angle',10],['Review',-22]],
       art.map(r=>[r.name,r.face,station(r.at),station(r.fromB),r.held?'—':station(r.w)+' × '+station(r.h),compact(r.angle)+'°',r.check||'Flat art']),{warn:art.flatMap((r,i)=>r.check?[i]:[])})
    }
    swatches(q,ctx,chunk,mapAt+4)
    note(q,{x:m,y:q.h-m-39,w,h:28},'Use the center mark for a band or fade and the paint edge for a split.',[
      'Higher layer numbers cover lower ones. S1 and S2 are the seat stripes. Apply graphics last.',
      'Only straight, constant sections receive flat wraps. Check the tube, welds, bosses and fittings by hand.',
      art.length?'Artwork prints flat. Verify size, face and clipping on the frame before making a transfer.':'Graphics are off. All distances refer to joint axes or end faces, never the miter tips.'
    ])
    foot(q,ctx,'Placement reference   /   mm')
    pages.push(q)
 }
 return pages
}

// The rectangle is the measured perimeter plus a separate 6 mm lap.
// Keep coordinates unrounded. Only printed dimension labels are rounded.
export function wrap(r:FinishRow){
 if(r.check||r.around==null||r.start==null||r.stop==null||r.at==null||!r.t)throw Error('No rectangular wrap for this station.')
 const h=r.stop-r.start,lap=6,w=r.around
 const page=new Sheet(Math.max(121,w+lap+26),h+47,'Mask '+r.n)
 const x=(page.w-w-lap)*.5,y=23,c=x+w*.5
 const split=r.m.kind==='split',to=colorEnd(r.m)
 const yes=(end:string)=>split&&end===to?'  ·  PAINT EDGE':''
 page.text(3,5,label(r)+'    /    '+maskKinds[r.m.kind]+'   '+r.m.color,3.2,C.ink,'bold','start',page.w-6)
 page.text(3,10,(split?'Break':'Center')+'    '+station(r.at)+' from A    /    '+station(r.t.length-r.at)+' from B',2.9,C.muted,'mono','start',page.w-6)
 page.text(c,y-7,'A  ·  '+r.ends[0]+yes('A'),3.2,C.blue,'bold','middle',page.w-18)
 page.text(c,y-2.2,station(r.start)+' from A',2.88,C.ink,'mono','middle',page.w-18)
 page.fill(x+w,y,lap,h,C.sheet)
 page.box(x,y,w+lap,h,.22,C.black)
 page.line(x+w,y,x+w,y+h,.18,C.ink,[1.1,.8])
 if(!split){
   page.line(x-4,y+h*.5,x+w+lap+4,y+h*.5,.16,C.blue,[2,1])
   if(r.m.kind==='fade')page.text(x+w/2,y+h*.5-1,'Color toward '+to,2.8,C.blue,'bold','middle',w-2)
 }
 const edge=to==='B'?y+h:y
 if(split)page.line(x-4,edge,x+w+lap+4,edge,.26,C.blue)
 page.text(c,y+h+4.5,station(r.stop)+' from A',2.88,C.ink,'mono','middle',page.w-18)
 page.text(c,y+h+9.5,'B  ·  '+r.ends[1]+yes('B'),3.2,C.blue,'bold','middle',page.w-18)
 page.text(c,y+h+16,station(w)+' around   +   6 mm lap    /    '+station(h)+' wide',2.98,C.muted,'mono','middle',page.w-18)
 page.text(c,y+h+21,split?'Register the blue edge at the break.':r.m.kind==='fade'?'Fade zone only. Match the center dashes.':'Cut the solid outline. Align blue center dashes.',2.8,C.ink,'plain','middle',page.w-18)
 return page
}
function wrapPages(ctx:PrintCtx,rows:FinishRow[]){
 const pieces=rows.filter(r=>!r.check).map(wrap)
 const pages:Sheet[]=[]
 while(pieces.length){
   const first=pieces.shift()!,stack=[first]
   const {box}=plan(first,ctx,false)
   let w=first.w,h=first.h
   while(pieces.length&&h+pieces[0].h<=box.h&&w<=box.w&&pieces[0].w<=box.w){
     const next=pieces.shift()!
     stack.push(next);h+=next.h;w=Math.max(w,next.w)
   }
   const raw=new Sheet(w,h,'Wraps')
   let y=0
   for(const strip of stack){raw.place(strip,(w-strip.w)/2,y,1);y+=strip.h}
   pages.push(...tile(raw,ctx,'Masking wraps','Match A and B to the frame. Wrap with printing outside. Align left edge to dashed seam. Check the 100 mm gauge.'))
 }
 return pages
}

type Picture={r:Graphic,node:SVGSVGElement}
type Layer={page:number,item:Drawing}
function proofPages(ctx:PrintCtx,picture:Picture,start:number,black:boolean){
 const {r}=picture
 const raw=new Sheet(r.w+14,r.h+14,r.name)
 for(const x of [7,7+r.w])for(const y of [7,7+r.h]){
   const dx=x===7?-1:1,dy=y===7?-1:1
   raw.line(x+dx*1.5,y,x+dx*5,y,.16,C.muted)
   raw.line(x,y+dy*1.5,x,y+dy*5,.16,C.muted)
 }
 const info=[r.face,station(r.at)+' from A · '+r.ends[0],station(r.fromB)+' from B · '+r.ends[1],station(r.w)+' × '+station(r.h)+' mm',compact(r.angle)+'°',black?'Black proof':'Original colors',r.check||'Check fit'].join('   /   ')
 const pages=tile(raw,ctx,r.name+' · Flat artwork',info)
 const layers=pages.map((page,i)=>({page:i+start,item:page.items.find((p):p is Drawing=>p.type==='group'&&p.drawing===raw)!}))
 return {pages,layers}
}
const xml=(node:SVGSVGElement)=>new XMLSerializer().serializeToString(node)
async function raster(picture:Picture,black:boolean){
 const {node,r}=picture
 const scale=Math.min(300/25.4,4608/Math.max(r.w,r.h),Math.sqrt(9e6/(r.w*r.h)))
 const w=Math.max(1,Math.round(scale*r.w)),h=Math.max(1,Math.round(scale*r.h))
 const graphic=node.cloneNode(true) as SVGSVGElement
 graphic.setAttribute('width',String(w));graphic.setAttribute('height',String(h))
 graphic.setAttribute('preserveAspectRatio','none')
 const image=new Image()
 image.src='data:image/svg+xml;base64,'+toBase64(strToU8(xml(graphic)))
 await image.decode()
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const g=canvas.getContext('2d')
 if(!g)throw Error('Could not prepare the decal proof.')
 g.drawImage(image,0,0,w,h)
 if(black){
   g.globalCompositeOperation='source-in'
   g.fillStyle='#000000';g.fillRect(0,0,w,h)
 }
 const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/png'))
 if(!blob)throw Error('Could not prepare the decal proof.')
 return new Uint8Array(await blob.arrayBuffer())
}
async function insertProof(pdf:PDFDocument,picture:Picture,layers:Layer[],black:boolean){
 const png=await pdf.embedPng(await raster(picture,black))
 const mm=72/25.4
 for(const {page,item} of layers){
    const sheet=pdf.getPage(page),c=item.clip!
    const left=(item.x+7)*mm,bottom=sheet.getHeight()-(item.y+7+picture.r.h)*mm
    sheet.pushOperators(pushGraphicsState(),rectangle(c.x*mm,sheet.getHeight()-(c.y+c.h)*mm,c.w*mm,c.h*mm),clip(),endPath())
    sheet.drawImage(png,{x:left,y:bottom,width:picture.r.w*mm,height:picture.r.h*mm})
    sheet.pushOperators(popGraphicsState())
 }
}
export async function finishFile(ctx:PrintCtx,art:Graphic[],nodes:SVGSVGElement[],zip:boolean,blackProof:boolean){
 const rows=finishRows(ctx)
 const sheets=[...schedule(ctx,rows,art),...wrapPages(ctx,rows)]
 const pictures=art.filter(r=>!r.held).map(r=>{
   const node=nodes.find(n=>n.dataset.transfer===r.id)
   if(!node)throw Error('The drawing changed. Reopen the finish plan.')
   const picture={r,node}
   const black=blackProof&&(!!r.letters||(r.id==='ht'?ctx.doc.style.badgeMode:ctx.doc.style.decalMode)==='ink')
   const {pages,layers}=proofPages(ctx,picture,sheets.length,black)
   sheets.push(...pages)
   return {picture,black,layers}
 })
 const bytes=await pdfFile(sheets,ctx.doc,'Paint and graphics')
 const pdf=await PDFDocument.load(bytes)
 for(const {picture,layers,black} of pictures)await insertProof(pdf,picture,layers,black)
 const file=await pdf.save()
 if(!zip)return file
 const kit:Record<string,Uint8Array>={'Finish plan.pdf':file,'Stations.csv':strToU8(finishCsv(rows,art))}
 for(const {picture:{node,r}} of pictures)kit[r.name+'.svg']=strToU8(xml(node))
 return zipSync(kit,{level:4})
}
