import {Print} from '../types'
import {Sheet,C,papers} from './draft'
import {publicQuote,cash} from '../cost'
import {pdfFile} from './pdf'

export async function customerPdf(q:ReturnType<typeof publicQuote>,paper:Print['paper']){
 // No project, private rate fields or shop settings enter this renderer.
 const [w,h]=papers[paper]||papers.Letter
 const sheet=new Sheet(w,h,'Quotation')
 const x=18,width=w-2*x,right=w-x
 sheet.fill(x,20,1.5,16,C.blue)
 sheet.text(x+5,25,q.brand||'Bicycle workshop',4.7,C.navy,'bold','start',width*.56)
 sheet.text(x+5,35,'Quotation',8,C.ink,'bold')
 sheet.text(right,25,q.id,4.3,C.navy,'bold','end',width*.39)
 sheet.text(right,34,q.date,3.7,C.muted,'plain','end')
 sheet.line(x,43,right,43,.3,C.grid)
 sheet.text(x,54,'PREPARED FOR',3.1,C.muted,'bold')
 sheet.text(x,63,q.client||'Customer',5,C.ink,'bold','start',width*.68)
 sheet.text(right,63,'Rev '+q.revision,3.6,C.muted,'plain','end',width*.29)
 sheet.fill(x,76,width,10,C.dark)
 sheet.text(x+4,82.6,'Description',3.5,C.paper,'bold')
 sheet.text(right-4,82.6,'Quantity',3.5,C.paper,'bold','end')
 sheet.text(x+4,98,q.title,4.6,C.ink,'bold','start',width-25)
 sheet.text(right-4,98,'1',4.2,C.ink,'bold','end')
 sheet.text(x+4,106,q.scope==='frame'?'Frame only':'Complete bicycle',3.8,C.muted)
 sheet.fill(x,118,width,23,C.sheet)
 sheet.text(x+4,132,'Quoted price',4.3,C.navy,'bold')
 sheet.text(right-4,132,cash(q.price,q.money),7.2,C.ink,'bold','end',width*.63)
 if(q.terms.trim()){
    sheet.text(x,157,'Scope and terms',4,C.ink,'bold')
    let y=166,line=''
    const flush=()=>{sheet.text(x,y,line,3.7,C.muted,'plain','start',width);y+=6.1;line=''}
    for(const word of q.terms.trim().split(/\s+/)){
       if(line.length+word.length>width/2.02&&line)flush()
       line+=(line?' ':'')+word
    }
    if(line)flush()
 }
 sheet.line(x,h-26,right,h-26,.25,C.grid)
 sheet.text(x,h-19,q.brand||'Bicycle workshop',3.2,C.muted,'plain','start',width*.54)
 sheet.text(right,h-19,'Quotation   /   '+q.id,3.2,C.muted,'plain','end',width*.44)
 return pdfFile([sheet],{name:q.id,revision:q.revision},'Quotation')
}
