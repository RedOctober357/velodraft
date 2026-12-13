// Reconstruct the cut-end datum and check all 721 samples at each end.
// Independent of the seam choice, unrolling cannot mirror either end.
import {Pattern,Scene,firstPrefs,Doc} from '../ui/types'
import {develop,Development} from '../ui/fullWrap'
import {fullDrawing,fullWrapPages} from '../ui/print/fullWrap'
import {papers} from '../ui/print/draft'
import {tilePlan} from '../ui/print/tile'
import {fullWrapDxf} from '../ui/output/dxf'
import assert from 'node:assert/strict'

const near=(x:number,y:number,t=1e-6)=>assert.ok(Math.abs(x-y)<t,[x,y].join(' vs '))
function checkEdges(d:Development,pats:Pattern[],length:number){
 const {start,finish,circ,offset,span}=d
 near(length-start.lo-finish.lo,span)
 for(const edge of [start,finish]){
   const p=pats.find(q=>q.id===d.id&&q.end===edge.end)
   near(edge.points[0].y,0)
   near(edge.points.at(-1)!.y,circ)
   near(edge.points[0].x,edge.points.at(-1)!.x)
   const phase=p?.points.findIndex(([s])=>Math.abs(s-offset)<1e-6)??0
   assert.ok(phase>=0)
   edge.points.forEach((v,i)=>{
     if(i)assert.ok(v.y>edge.points[i-1].y)
     assert.ok(v.x>=-1e-8&&v.x<=span+1e-8)
     if(!p){near(v.x,span);return}
     const j=(i+phase)%(p.points.length-1)
     const [y,x]=p.points[j]
     near(v.x+start.lo,edge.end==='A'?x:length-x)
     const c=v.y+offset-y
     near(c,circ*Math.round(c/circ))
   })
 }
 for(let k=0;k<4;k++)near((d.quarters[k]+offset+.00001)%circ,k*circ/4+.00001)
}
export function checkSleeve(scene:Scene,pats:Pattern[],id:string,range=false){
 const d=develop(scene,pats,id),t=scene.s.tubes[id]
 checkEdges(d,pats,t.length)
 const q=fullDrawing(d,scene.doc.name)
 const cad=fullWrapDxf(scene,pats,id)
 for(const edge of ['CUT_A','CUT_B'])assert.equal(cad.entities.filter(q=>q.layer===edge).length,1)
 let joins=0,trials=0
 for(const paper of Object.keys(papers) as (keyof typeof papers)[]){
   for(const [margin,overlap] of range?[[5,6],[10,10],[22,30]]:[[10,10]]){
     const ctx={...scene,shop:firstPrefs.shop,print:{...firstPrefs.print,paper,margin,overlap}}
     const plan=tilePlan(q,ctx)
     const all=fullWrapPages(ctx,pats,id),pages=all.filter(p=>p.tile)
     assert.equal(pages.length,plan.across*plan.down)
     if(paper==='Roll')assert.equal(pages.length,1)
     if(d.marks.length+d.omitted.length)assert.ok(all.length>pages.length)
     trials++
     for(const [k,page] of pages.entries()){
       const t=page.tile!,body=page.items.find(x=>x.type==='group')
       assert.ok(body?.type==='group'&&body.clip&&body.scale===1)
       near(body.clip.x-body.x,t.originX)
       near(body.clip.y-body.y,t.originY)
       for(const [idx,horizontal]of [[t.col?k-1:-1,true],[t.row?k-t.across:-1,false]] as const){
          if(idx<0)continue
          const prev=pages[idx].tile!
          const axis=horizontal?'originX':'originY',size=horizontal?body.clip.w:body.clip.h
          near(prev[axis]+size-overlap/2,t[axis]+overlap/2);joins++
       }
     }
     assert.ok(pages[0].tile!.originX<=1e-6&&pages[0].tile!.originY<=1e-6)
     const last=pages.at(-1)!.tile!
     assert.ok(last.originX+plan.box.w>q.w-1e-6&&last.originY+plan.box.h>q.h-1e-6)
   }
 }
 return {d,trials,joins}
}

export function checkRegistration(call:(cmd:string,args:object)=>any){
 const doc:Doc=call('new',{name:'Registration demo',bike:'trail'}),design=doc.design
 design.tubes.tt.w=design.tubes.tt.w2=22.2
 const source=call('update',{doc,patch:{routes:[
    {tube:'dt',offset:135,clock:133,kind:'port',length:24,width:8},
    {tube:'tt',offset:105,clock:53.3},{tube:'tt',offset:260,clock:281.75},
    {tube:'st',offset:55,clock:90,fromB:false},{tube:'tt',offset:1,clock:85}],
    mounts:[{tube:'dt',offset:225,pitch:64,count:3,enabled:true,below:false,fromB:false,cargo:false}]}})
 const scene={doc:source,s:call('solve',{design:source.design})}
 const pats=call('patterns',{design:source.design})
 const dt=checkSleeve(scene,pats,'dt',true).d
 assert.equal(dt.marks.length,4)
 near(dt.seam,270)
 for(const p of dt.marks){
    near(p.y,dt.circ*((p.cw+360-dt.seam)%360)/360)
    near(p.x,p.a-dt.start.lo)
 }
 near(dt.marks[1].x-dt.marks[0].x,64)
 const tt=checkSleeve(scene,pats,'tt',true).d
 assert.equal(tt.omitted.length,1)
 assert.equal(tt.marks.length,2)
 // Numerically measure the ellipse by chord summation in polar space.
 const x=design.tubes.tt.w/2,y=design.tubes.tt.h/2
 for(const p of tt.marks){
    const point=(a:number)=>{
       const c=Math.cos(a),s=Math.sin(a),r=1/Math.hypot(c/y,s/x)
       return [r*c,r*s]
    }
    let dist=0,prev=point(tt.seam*Math.PI/180)
    for(let i=1;i<=20000;i++){
       const loc=point((tt.seam+(p.cw+360-tt.seam)%360*i/20000)*Math.PI/180)
       dist+=Math.hypot(loc[0]-prev[0],loc[1]-prev[1]);prev=loc
    }
    near(dist,p.y,2e-6)
 }
 const st=checkSleeve(scene,pats,'st',true).d
 assert.ok(st.finish.points.every(p=>p.x===st.span))
 assert.throws(()=>develop(scene,pats,'cs'))
 assert.throws(()=>develop(scene,pats.map((p:Pattern)=>p.id==='dt'&&p.end==='B'?{...p,issue:'hold'}:p),'dt'))
 console.log('PASS both-end registration, moving seam, oval polar marks, held positions, seat tube and tiled joins')
}
