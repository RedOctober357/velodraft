import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import assert from 'node:assert/strict'
import {Doc,firstPrefs,Scene,series} from '../ui/types'
import {Bike} from '../ui/Bike'
import {add,dist,mid,mul,pt,xy} from '../ui/math'
import {allowed,buildRuns,empty,pathData} from '../ui/cables/paths'
import {axis,caliper,fittingCenter,hoseEnds,locate,nearest,pin,resolvePin,targets} from '../ui/cables/anchors'
import {cheeks,elevation,rim} from '../ui/linkage/shapes'
import {layoutList,motionScene} from '../ui/linkage/model'
import {assembly} from '../ui/scene/assembly'

export function checkDrawing(call:(command:string,params:Record<string,unknown>)=>any){
 const bike=(patch={},layout?:string,id='trail'):Scene=>{
    const doc:Doc=call('new',{bike:id,layout,patch})
    return {doc,s:call('solve',{design:doc.design})}
 }
 const enabled={...firstPrefs.layers,cables:true}
 let drawings=0
 function render(scene:Scene,mode:'bike'|'print'|'frame',layers=enabled,front=scene.s.p.front){
    const svg=renderToStaticMarkup(React.createElement('svg',null,React.createElement(Bike,{scene,mode,layers,front})))
    assert.doesNotMatch(svg,/NaN|undefined|Infinity/)
    const ids=Array.from(svg.matchAll(/\sid="([^"]+)"/g),v=>v[1]),refs=Array.from(svg.matchAll(/url\(#([^)]+)\)/g),v=>v[1])
    const idSet=new Set(ids)
    assert.equal(idSet.size,ids.length,'duplicate SVG ids')
    for(const id of refs)assert.ok(idSet.has(id),'unresolved paint '+id)
    if(mode!=='bike'||!layers.cables)assert.doesNotMatch(svg,/data-cable=|data-run=/)
    if(mode==='print')assert.doesNotMatch(svg,/Gradient|<image|<pattern|data-caliper=|data-finish=/)
    drawings++
    return svg
 }
 for(const preset of series('bikes')){
    const a=bike({},undefined,preset.id),g=a.doc.design.g
    const normal=render(a,'bike',firstPrefs.layers)
    const on=render(a,'bike'),runs=buildRuns(a,a.s.p.front)
    render(a,'print')
    render(a,'frame')
    for(const r of runs){
       assert.equal(on.includes('data-run="'+r.key+'"'),!r.reason&&r.outside>0)
       assert.ok(!normal.includes('data-run='))
       assert.ok(r.outside>=0&&r.length>=r.outside&&Number.isFinite(r.length))
       for(const q of r.spans)assert.doesNotMatch(pathData(q),/NaN|undefined|Infinity/)
       if(!r.reason&&r.key!=='power'){
         assert.ok(r.spans.length)
         assert.deepEqual(r.warnings,[],preset.id+' '+r.key+' automated route')
         assert.ok(r.spans.every((q,i)=>i===0||dist(q.a,r.spans[i-1].d)<1e-6))
       }
    }
    for(const [end,rotor] of [['front',g.frontRotor],['rear',g.rearRotor]] as const){
       const fitted=g.brakes==='rim'||g.brakes==='disc'&&rotor>0
       assert.equal(normal.split('data-caliper="'+end+'"').length-1,fitted?1:0,preset.id+' '+end+' caliper')
       if(!fitted)assert.ok(!on.includes('data-run="'+(end==='front'?'frontBrake':'brake')+'"'))
    }
    assert.equal(on.includes('data-run="shift"'),g.drive==='derailleur'&&['wired','mechanical'].includes(g.shiftControl))
    assert.equal(on.includes('data-run="dropper"'),g.postType==='dropper')
 }
 const close=(p:number,q:number,t=1e-6)=>assert.ok(Math.abs(p-q)<t,'expected '+p+' close to '+q)
 // The visible chassis does not change the endpoints. Brake points track
 // the moving carrier and fork through all supported linkage topologies.
 let motions=0
 for(const [layout] of layoutList){
   const a=bike({g:{fenders:true,frontRack:true,shiftControl:'mechanical'}},layout)
   const frontPaths=new Set<string>()
   for(const pose of ['unloaded','sagged','bottomOut'] as const){
     const scene=motionScene(a,pose),frame=scene.s.pose!,front=scene.s.p[pose+'Axle']
     const svg=render(scene,'bike',enabled,front)
     const line=render(scene,'print',enabled,front)
     const faces=cheeks(frame,a.doc.design.linkage!.hardware)
     const number=layout==='six'?2:layout==='direct'?0:1
     assert.equal(faces.filter(t=>!t.ear).length,number*2)
     assert.equal((svg.match(/data-rocker=/g)||[]).length,number)
     assert.equal((line.match(/data-rocker=/g)||[]).length,number)
     assert.equal(elevation(frame).filter(x=>['plate','ear'].includes(x.class)).length,0)
     assert.equal((svg.match(/data-member="(?:AB|AR)"/g)||[]).length,1)
     const extras=svg.match(/<g [^>]*data-extra="front"[^>]*>/)?.[0]
     assert.ok(extras?.includes('translate('+front.x+' '+front.y+')'))
     for(const side of faces){
        const edge=rim(side.centers,side.radius)
        assert.ok(edge.length>=40&&edge.every(p=>Number.isFinite(p.x+p.y+p.z)))
        for(const p of edge)close(Math.min(...side.centers.map(q=>dist(xy(p),xy(q)))),side.radius)
     }
     const lines=buildRuns(scene,front)
     for(const key of ['brake','frontBrake']){
       const r=lines.find(t=>t.key===key)!
       const c=caliper(scene,front,key==='frontBrake')
       close(dist(r.spans.at(-1)!.d,c.p),0)
       assert.ok(r.spans.some(e=>!e.inside))
       if(key==='frontBrake')frontPaths.add(pathData(r.spans.at(-1)!))
       else assert.ok(r.spans.filter(e=>!e.inside).length>=3,'exterior loop at joint')
     }
     const shell=assembly(scene,[],{group:'frame',tires:false,drive:false,spokes:false,travel:0,angle:0,crank:0,active:'',labels:false})
     assert.ok(shell.parts.length>1&&shell.parts.every(c=>c.data.every(Number.isFinite)))
     motions++
   }
   if(a.s.p.bottomOutAxle.y!==a.s.p.unloadedAxle.y)assert.ok(frontPaths.size>1)
 }
 for(const pts of [[pt(2,3),pt(2,3)],[pt(-5,1),pt(15,1),pt(22,1)],[pt(3,8),pt(0,1),pt(-2,-1)]]){
   const ring=rim(pts,5)
   assert.ok(ring.length>=40)
   const area=ring.reduce((n,a,i)=>{const b=ring[(i+1)%ring.length];return n+a.x*b.y-a.y*b.x},0)
   assert.ok(area>0)
 }
 const guided=bike({choices:{gearing:'eagle90'},routes:[
    {service:'brake',offset:90,clock:135},{service:'shift',offset:200,clock:220},
    {service:'shift',enabled:false,offset:50},{kind:'boss',length:9,width:9,service:'shift',offset:300},
    {service:'shift',offset:2000}
 ]})
 const routes=buildRuns(guided,guided.s.p.front)
 for(const [row,key] of [[0,'brake'],[1,'shift']] as const){
   const r=routes.find(t=>t.key===key)!,p=fittingCenter(guided.s.routes[row])!
   assert.equal(r.stops.filter(s=>s.row!=null&&!s.problem).length,1)
   assert.ok(r.spans.some(q=>dist(q.d,p)<1e-6))
   assert.ok(r.nodes.length>4,'suggested turn near BB')
 }
 assert.ok(!allowed('shift',{...enabled,drive:false},false))
 assert.doesNotMatch(render(guided,'bike',{...enabled,drive:false}),/data-run="shift"/)
 assert.match(render(guided,'bike',{...enabled,extras:false}),/data-run="shift"/)
 assert.doesNotMatch(render(guided,'bike',{...enabled,cockpit:false}),/data-run=/)
 const tests=bike({g:{shiftControl:'wired'},linkage:{layout:'horst',hardware:{hose:true}}})
 for(const pose of ['unloaded','bottomOut'] as const){
   const scene=motionScene(tests,pose),front=scene.s.p[pose+'Axle']
   const routes=buildRuns(scene,front),rail=targets(scene,front)
   const brake=routes.find(q=>q.key==='brake')!
   assert.ok(hoseEnds(scene).every(p=>brake.nodes.some(q=>dist(p,q.p)<1e-6)))
   assert.ok(routes.find(q=>q.key==='shift')!.spans[0].inside)
   for(const id of ['dt','fork','AB','BC']){
     const r=rail[id]
     const point=locate(r,.35,3)
     const hit=nearest(rail,point,'brake',false,id)!
     close(hit.at,.35,.001);close(hit.offset,3,.01)
     const anchor=resolvePin(rail,pin(id,.35,3))
     close(dist(point,anchor!),0)
     assert.ok(Number.isFinite(axis(r,.5).x))
   }
 }
 console.log('PASS',drawings,'SVG views,',motions,'rear poses, moving hose endpoints, station snapping and held guides')
}
