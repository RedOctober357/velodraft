import {PDFDocument,PDFPage,PDFFont,PDFName,PDFHexString,PDFString,rgb,degrees,pushGraphicsState,popGraphicsState,clip,rectangle,endPath,setLineJoin,LineJoinStyle,LineCapStyle} from 'pdf-lib'
import {sfnt} from './fonts'
import fontkit from '@pdf-lib/fontkit'
import plain from '@fontsource/inter/files/inter-latin-400-normal.woff'
import bold from '@fontsource/inter/files/inter-latin-700-normal.woff'
import mono from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff'
import {Sheet,Face,Item,Label,C} from './draft'
import {rad,fmt,cos,sin} from '../math'
import {Doc} from '../types'
const mm=72/25.4
const palette=new Map<string,ReturnType<typeof rgb>>()
const color=(hex:string)=>{
 let c=palette.get(hex)
 if(c)return c
 const n=parseInt(hex.replace('#',''),16)
 c=rgb(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255);palette.set(hex,c);return c
}
async function fonts(pdf:PDFDocument){
 pdf.registerFontkit(fontkit)
 async function load(bytes:Uint8Array){
  const font=await pdf.embedFont(sfnt(bytes),{subset:true,features:{liga:false,kern:false}})
  const supports=new Set(font.getCharacterSet())
  return {font,supports}
 }
 return {plain:await load(plain),bold:await load(bold),mono:await load(mono)}
}
type Assets=Awaited<ReturnType<typeof fonts>>
const symbols:Record<string,string>={'→':'->','←':'<-','↑':'UP','↓':'DOWN','↔':'to','⌀':'Ø','−':'-','×':'x','′':"'",'″':'"','≥':'>=','≤':'<=','°':' deg','•':'·','…':'...','–':'-','—':'-','’':"'",' ':' ',' ':' ','“':'"','”':'"','Δ':'Delta','≈':'~','₁':'1','₂':'2','µ':'u','±':'+/-','π':'pi'}
export const normalText=(str:string,set:Set<number>)=>Array.from(str).map(c=>set.has(c.codePointAt(0)!)?c:(symbols[c]??c.normalize('NFKD').replace(/[^ -~]/g,''))||'?').join('')
function draw(q:Sheet,page:PDFPage,fonts:Assets,ox=0,oy=0,k=1){
 const height=page.getHeight()
 const X=(x:number)=>(ox+x*k)*mm,Y=(y:number)=>height-(oy+y*k)*mm
 for(const t of q.items){
  if(t.type==='text'){
   if(!t.value)continue
   const {font,supports}=fonts[t.font]
   const value=normalText(t.value,supports)
   const base=font.widthOfTextAtSize(value,1)
   const size=(t.max>0&&base*t.size>t.max?t.max/base:t.size)*k*mm
   const shift=base*size*(t.align==='end'?1:t.align==='middle'?.5:0)
   page.drawText(value,{font,size,x:X(t.x)-shift*cos(t.angle),y:Y(t.y)+shift*sin(t.angle),color:color(t.col),rotate:degrees(-t.angle)})
  }else if(t.type==='path'){
    page.drawSvgPath(t.d,{x:X(0),y:Y(0),scale:mm*k,borderWidth:t.weight,borderColor:t.col?color(t.col):undefined,color:t.fill?color(t.fill):undefined,borderDashArray:t.dash,borderLineCap:LineCapStyle.Butt})
  }else{
    if(t.clip){
     const {x,y,w,h}=t.clip
     page.pushOperators(pushGraphicsState(),rectangle(X(x),Y(y+h),w*k*mm,h*k*mm),clip(),endPath())
    }
    draw(t.drawing,page,fonts,ox+t.x*k,oy+t.y*k,k*t.scale)
    if(t.clip)page.pushOperators(popGraphicsState())
  }
 }
}
export async function pdfFile(sheets:Sheet[],doc:Doc,title:string){
 if(!sheets.length)throw Error('No printable sheets were selected.')
 const pdf=await PDFDocument.create()
 const asset=await fonts(pdf)
 pdf.setTitle(doc.name+' · '+title+' · '+doc.revision)
 pdf.setCreator('Velodraft');pdf.setProducer('Velodraft')
 const viewer=pdf.catalog.getOrCreateViewerPreferences()
 viewer.setDisplayDocTitle(true)
 viewer.dict.set(PDFName.of('PrintScaling'),PDFName.of('None'))
 for(const sheet of sheets){
   if(Math.max(sheet.w,sheet.h)>5079)throw Error('This sheet exceeds the 5 m page limit. Use tiled pages.')
   const page=pdf.addPage([sheet.w*mm,sheet.h*mm])
   page.pushOperators(setLineJoin(LineJoinStyle.Round))
   draw(sheet,page,asset)
 }
 if(sheets.length>1){
   const c=pdf.context,root=c.nextRef(),refs=sheets.map(()=>c.nextRef())
   const pages=pdf.getPages()
   sheets.forEach((sheet,i)=>{
     for(const {rect:r,index,title} of sheet.links){
       if(!pages[index])continue
       const link=c.obj({Type:'Annot',Subtype:'Link',Border:[0,0,0],Contents:PDFHexString.fromText(title),
          Rect:[r.x*mm,(sheet.h-r.y-r.h)*mm,(r.x+r.w)*mm,(sheet.h-r.y)*mm],Dest:[pages[index].ref,'Fit']})
       pages[i].node.addAnnot(c.register(link))
     }
     const ref=c.obj({Title:PDFHexString.fromText((i+1)+' · '+sheet.name),Parent:root,Dest:[pages[i].ref,'Fit']})
     if(i>0)ref.set(PDFName.of('Prev'),refs[i-1])
     if(i+1<refs.length)ref.set(PDFName.of('Next'),refs[i+1])
     c.assign(refs[i],ref)
   })
   c.assign(root,c.obj({Type:'Outlines',First:refs[0],Last:refs.at(-1)!,Count:sheets.length}))
   pdf.catalog.set(PDFName.of('Outlines'),root)
 }
 return await pdf.save({useObjectStreams:true})
}

