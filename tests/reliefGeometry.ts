// Confirm the displayed arc uses the specified side of the circle and
// the original A/B edge. Cover tapered stays, both sides and paper sizes.
import {Scene,Relief,firstPrefs} from '../ui/types'
import {reliefArc,nearestEdge,edgeFor} from '../ui/relief'
import {dist,mid,mul,sub} from '../ui/math'
import {reliefSheets} from '../ui/print/reliefs'
import {reliefDxf} from '../ui/output/dxf'
import {papers} from '../ui/print/draft'
import assert from 'node:assert/strict'
export function checkReliefs(call:(name:string,args:Record<string,unknown>)=>any){
 const doc=call('new',{bike:'trail'}),design=doc.design
 let checked=0,refs=0
 for(const outside of [false,true])for(const fromB of [false,true]){
   design.reliefs=['cs','csL','ss','ssL'].map(tube=>({tube,outside,fromB,depth:2.75,size:78,widthMode:false,enabled:true,offset:118} satisfies Relief))
   const scene:Scene={doc,s:call('solve',{design})}
   assert.equal(scene.s.reliefs.length,4)
   scene.s.reliefs.forEach((r,i)=>{
     const m=r.mark,edges=scene.s.relief_edges[r.spec.tube]
     assert.ok(m&&!r.holds.length)
     const {arc,edge}=reliefArc(edges,r)
     assert.ok(arc.length>=12&&edge.length>=2)
     assert.ok(dist(edge[0],arc[0])<1e-6&&dist(edge.at(-1)!,arc.at(-1)!)<1e-6)
     const tip=sub(m.pin,mul(m.normal,r.spec.depth))
     assert.ok(nearestEdge(arc,tip).error<.00301)
     assert.ok(Math.abs(nearestEdge(edgeFor(edges,outside),m.pin).offset-m.edgeA)<1e-6)
     for(let k=1;k<arc.length;k++){
       assert.ok(Math.abs(dist(arc[k],m.center)-r.diameter/2)<1e-6)
       assert.ok(Math.abs(dist(mid(arc[k],arc[k-1]),m.center)-r.diameter/2)<.00301)
       checked++
     }
     if(i%2){
        const q=scene.s.reliefs[i-1].mark!
        assert.ok(Math.abs(m.pin.y+q.pin.y)<1e-6&&Math.abs(m.pin.x-q.pin.x)<1e-6)
     }
   })
   for(const paper of Object.keys(papers) as (keyof typeof papers)[]){
     const pages=reliefSheets({...scene,shop:firstPrefs.shop,print:{...firstPrefs.print,paper}})
     assert.equal(pages.filter(p=>!p.tile).length,4)
     assert.ok(pages.length>=8)
     assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(pages)))
     refs+=pages.length
   }
   const text=reliefDxf(scene).file()
   assert.ok(!/NaN|undefined|Infinity/.test(text))
 }
 console.log(checked,'relief segments and',refs,'sheet layouts')
}
