import assert from 'node:assert/strict'
import {add,sub,mul,xy,unit,perp,dist,cos,sin} from '../ui/math'
import {Doc,Pattern,Solution,series} from '../ui/types'
import {fittedSide,sideOrder} from '../ui/scene/side'
import {assembly,Show} from '../ui/scene/assembly'
import {cross} from '../ui/scene/model'

export function checkFittedSide(call:(cmd:string,args:any)=>any){
 let count=0,points=0,held=0,worst=0
 const options:Show={group:'frame',drive:false,tires:false,spokes:false,angle:0,active:'',labels:false,travel:0,crank:0}
 function check(doc:Doc,compare=false){
    const design=doc.design,s:Solution=call('solve',{design}),pats:Pattern[]=call('patterns',{design})
    const order=sideOrder(design.g)
    assert.ok(order.indexOf('tt')>order.indexOf('st')&&order.indexOf('tt')>order.indexOf('ht'))
    assert.equal(order.indexOf('st')<order.indexOf('dt'),design.g.stFirst)
    if(compare){
       const ready=assembly({doc,s},pats,options),cached=assembly({doc,s},[],options)
       assert.deepEqual(cached.parts,ready.parts,'same trimmed mesh with or without the detailed shop data')
    }
    for(const p of pats){
       const t=s.tubes[p.id],b=p.end==='B',rim=b?t.rimB:t.rimA
       if(p.issue){assert.ok(!rim);held++;continue}
       if(/^(cbr|sbr|fcL?)$/.test(p.id))continue
       assert.ok(rim)
       assert.equal(rim.depths.length,145)
       rim.depths.forEach((d,i)=>assert.equal(d,p.points[i*5][1]))
       const st=t.stations,o=b?t.b:t.a
       const axis=unit(b?sub(o,st.at(-2)!.p):sub(st[1].p,o)),n=unit(perp(axis)),w=cross(axis,n)
       for(const hand of [1,-1]){
         const side=fittedSide(t,hand),curve=b?side.b:side.a
         assert.equal(curve.length,73)
         assert.ok(side.outline.every(v=>Number.isFinite(v.x+v.y)))
         assert.deepEqual(curve[0],b?side.top.at(-1):side.top[0])
         curve.forEach((q,i)=>{
           const j=hand>0?i*5:720-i*5,run=p.points[j][1],angle=j/2
           const y=cos(angle)*(p.height/2+p.stock.heightRate*run),z=sin(angle)*(p.breadth/2+p.stock.widthRate*run)
           const v=add(o,add(mul(axis,b?-run:run),add(mul(n,y),mul(w,z))))
           const error=dist(q,xy(v))
           worst=Math.max(worst,error)
           assert.ok(error<1e-7,p.id+p.end+' '+error)
           if(p.into==='bb'&&!p.source[j]){
              const shell=s.tubes.bb
              assert.ok(Math.abs(dist(xy(v),xy(shell.a))-shell.stations[0].h/2)<1e-5)
           }
           points++
         })
       }
       count++
    }
    return s
 }
 for(const preset of series('bikes'))check(call('new',{bike:preset.id}))
 for(const stFirst of [true,false])check(call('new',{bike:'trail',patch:{g:{stFirst}}}),true)
 const invalid=check(call('new',{bike:'trail',patch:{tubes:{tt:{w:55,w2:20}}}}))
 assert.ok(held&&invalid.tubes.tt.rimB&&!invalid.tubes.tt.rimA,'one bad end leaves the other miter visible')
 console.log('PASS fitted outlines',count,'ends',points,'points',held,'held. Max projection error',worst)
}
