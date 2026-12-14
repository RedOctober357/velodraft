import assert from 'node:assert/strict'
import {Doc,firstPrefs,StockStation} from '../ui/types'
import {Batch} from '../ui/print/book'
import {stockPages} from '../ui/print/stock'
import {setupOnly,makePacket} from '../ui/print/packet'
import {crossPoint,sectionAt,patternCross} from '../ui/sections'
import {match,newLot,validateLot} from '../ui/rack'
import {Shell,member} from '../ui/scene/model'
import {sawProjection} from '../ui/sawProjection'
import {develop} from '../ui/fullWrap'
import {toolCheck} from '../ui/tooling'
import {atEnd,outlineSize} from '../ui/endStock'

export function checkSections(call:(cmd:string,args:any)=>any){
 const bare={stock:900,loss:0,wall:.8,wa:.8,wb:.8,la:0,lb:0,ta:0,tb:0,taper:0,taperStart:0,rawButts:true}
 const build=(patch:any)=>{
   const doc:Doc=call('new',{bike:'trail',patch})
   const {design}=doc,shop=firstPrefs.shop
   const result:Batch={doc,s:call('solve',{design}),shop,print:firstPrefs.print,
     pats:call('patterns',{design}),runs:call('schedules',{design,options:shop.schedule})}
   return result
 }
 const near=(a:number,b:number,epsilon=1e-5)=>assert.ok(Math.abs(a-b)<epsilon,a+' vs '+b)
 const box=(at:number,h=26,w=20,radius=2):StockStation=>({at,h,w,shape:'box',radius})
 let count=0
 for(const r of [0,2,7]){
   const frame=build({g:{stFirst:false},tubes:{dt:{...bare,sections:[box(0,26,20,r),box(900,26,20,r)]}}})
   const {doc,s,pats}=frame
   const p=pats.find(p=>p.id==='dt'&&p.end==='A')!
   assert.equal(p.issue,null)
   const shape=patternCross(p)
   near(p.width,2*(26+20-4*r)+2*Math.PI*r)
   const spindle=sawProjection(p,p.setups[0])!
   for(const v of spindle.outline){
     near(v.d,p.points[v.index][1])
     const t=2*Math.PI*v.index/spindle.outline.length
     const [h,w]=crossPoint(shape,Math.cos(t),Math.sin(t))
     near(Math.hypot(Math.max(0,Math.abs(h)-13+r),Math.max(0,Math.abs(w)-10+r)),r)
     count++
   }
   assert.ok(outlineSize(atEnd(p,0),.25).endsWith('R'+(r+.25)))
   const full=develop({doc,s},pats,'dt')
   near(full.circ,p.width)
   assert.match(full.section,/Box/)
   const part=new Shell()
   member(part,frame,'dt',{patterns:pats.filter(p=>p.id==='dt')})
   assert.ok(part.parts().length>0&&part.parts().every(row=>row.data.every(Number.isFinite)))
 }
 const cs={...bare,stock:520,sections:[box(0,16,14,1),box(120,16,14,1),{shape:'oval',at:225,h:22,w:14},{shape:'round',at:320,h:20,w:20},{shape:'round',at:520,h:20,w:20}]}
 const frame=build({tubes:{cs}})
 const t=frame.doc.design.tubes.cs,m=frame.s.tubes.cs
 const lot=newLot(t)
 assert.equal(validateLot(lot),'')
 assert.ok(validateLot({...lot,length:510}))
 assert.ok(match(t,lot))
 assert.ok(!match({...t,sections:undefined},lot))
 assert.ok(!match({...t,sections:[box(0,16,14,2),...t.sections!.slice(1)]},lot))
 const row=frame.runs.cs.rows[0]
 const check=toolCheck({...frame.shop.dies[0],radius:row.radius,material:'Any'},t,row,m)
 assert.match(check,/rectangular/)
 near(sectionAt(m,225-m.stockOrigin!).w,14)
 const pack=makePacket(frame,{kind:'Pack',pack:{...setupOnly,stock:true,scope:'csPair'}} as any)
 assert.equal(pack.filter(s=>s.name.startsWith('Sections · ')).length,2)
 const sections=Array.from({length:32},(_,n)=>box(n*25))
 const big=build({tubes:{tt:{...bare,stock:775,sections,sectionRef:{name:'Shop sample',page:'3',source:'Calipers',from:'A',basis:'measured'}}}})
 let banks=0
 for(const paper of ['A3','A4','Letter','Tabloid','Roll'] as const)for(const margin of [7,22]){
    const reports=stockPages({...big,print:{...big.print,paper,margin}},'tt').slice(1)
    const labels=reports.flatMap(q=>q.items.filter(item=>item.type==='text'&&/^#\d+$/.test(item.value)))
    assert.equal(labels.length,32)
    for(const q of reports){
       const text=q.items.flatMap(item=>item.type==='text'?[item]:[])
       assert.ok(text.every(s=>s.y>=margin-1&&s.y<=q.h-margin+1),paper+' page bounds')
       assert.ok(text.find(q=>q.value==='Calipers')!.y<q.h-margin-7)
       banks++
    }
 }
 console.log('PASS Stock profiles · '+count+' rectangular cut samples, 3D, die controls, lot identity and '+banks+' section pages')
}
