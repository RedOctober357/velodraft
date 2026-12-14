import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {drawingUnits,dxfPick,parseDxf} from '../ui/hardwareDxf'
import {pt,polar,dist} from '../ui/math'
import type {V} from '../ui/types'

const near=(a:number,b:number)=>assert(Math.abs(a-b)<1e-7,a+' versus '+b)
const text=(geometry:(string|number)[],unit=0)=>[0,'SECTION',2,'HEADER',9,'$INSUNITS',70,unit,0,'ENDSEC',
   0,'SECTION',2,'ENTITIES',...geometry,0,'ENDSEC',0,'EOF'].join('\r\n')
export function checkDxf(){
 const sample=readFileSync('packaging/Round-hood-tracing.dxf','utf8')
 const {dxf:q}=parseDxf(sample)
 assert.equal(q.units,'4');assert.equal(q.lines,12);assert.equal(q.circles.length,1);assert.equal(q.curves.length,5)
 const outer=q.curves[1],axle=q.circles[0]
 near(outer.r,18);near(outer.sweep,90)
 near(outer.o.x-axle.o.x,43);near(outer.o.y-axle.o.y,10)
 assert.deepEqual(dxfPick(q,pt(outer.m.x+.03,outer.m.y),.5,'arc').picks,[outer.a,outer.m,outer.b])
 assert.deepEqual(dxfPick(q,pt(axle.o.x+.03,axle.o.y),.5,'point').point,axle.o)
 const onCircle=dxfPick(q,polar(axle.o,79,6.13),.25,'arc')
 near(dist(onCircle.point,axle.o),6);assert(!onCircle.picks)
 const cuts=[-310,-239,-180,-90,-22,3,22,90,162,180,230,342]
 let n=0
 for(const arc of cuts)for(const sign of [-1,1])for(const modern of [true,false]){
   const angle=-14+arc*.8,radius=17.4625,origin=pt(16.7,32.5)
   const a=polar(origin,angle,radius),b=polar(origin,angle+arc,radius),m=polar(origin,angle+arc/2,radius)
   const bend=Math.tan(arc*Math.PI/720)
   const edges=modern?
     [0,'LWPOLYLINE',230,sign,90,2,70,0,10,a.x,20,a.y,42,bend,10,b.x,20,b.y]:
     [0,'POLYLINE',230,sign,70,0,0,'VERTEX',10,a.x,20,a.y,42,bend,0,'VERTEX',10,b.x,20,b.y,0,'SEQEND']
   const d=parseDxf(text(edges,1)).dxf
   const c=d.curves[0]
   const world=(p:V)=>pt(sign*(p.x+d.origin.x),d.origin.y-p.y)
   near(dist(world(c.a),a),0);near(dist(world(c.b),b),0);near(dist(world(c.m),m),0)
   near(dist(world(c.o),origin),0);near(c.r,radius);near(c.sweep,arc*sign)
   assert.equal(drawingUnits[d.units][1],25.4)
   assert.equal(dxfPick(d,c.m,.01,'arc').picks?.length,3)
   n++
 }
 const source=text([0,'ARC',10,0,20,0,40,1,50,340,51,20,230,-1,
   0,'CIRCLE',10,1,20,1,40,1,67,1,0,'CIRCLE',10,-1,20,-1,40,1,60,1,
   0,'CIRCLE',10,2,20,2,40,3,210,1,230,1,0,'INSERT',2,'Logo',0,'TEXT',1,'<image href="file:///art"/>'])
 const art=parseDxf(source)
 assert(!JSON.stringify(art).includes('href'))
 assert.equal(art.dxf.units,'');assert.equal(art.dxf.circles.length,0)
 near(art.dxf.curves[0].sweep,-40)
 assert.match(art.dxf.notes.join(' '),/hidden or paper space.*tilted.*INSERT.*TEXT/)
 assert.equal(parseDxf(text([0,'LWPOLYLINE',90,3,70,1,10,0,20,0,10,2,20,3,10,2,20,0])).dxf.lines,3)
 for(const invalid of ['AutoCAD Binary DXF','0\nSECTION\n','text',text([0,'INSERT',2,'BODY']),
    text([0,'CIRCLE',10,1,20,'NaN',40,5]),text([0,'LINE',10,0,20,0,11,1,21,1,31,5]),
    text([0,'ARC',10,1,20,2,40,3,50,0]),text([0,'POLYLINE',70,0,0,'VERTEX',10,5,20,5]),
    text([0,'LWPOLYLINE',90,3,70,0,10,1,20,2]),text([0,'CIRCLE',10,1,20,2,40,0])])
    assert.throws(()=>parseDxf(invalid))
 console.log('PASS DXF side drawing, unit hints, off-plane and malformed input, '+n+' polyline arcs, negative Z and major sweeps')
}
