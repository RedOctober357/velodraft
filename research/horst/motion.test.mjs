import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geometry,sweep,distance} from './motion.mjs'
import {study,construction} from './analysis.mjs'
import {sample,curveCSV,compare,format,restore} from './bench.mjs'

const {parts,settings}=sample()
const m=study(parts,settings)
const fixed=study(parts,{...settings,reference:'fixed'})
const near=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol, x+' differs from '+y+' by '+Math.abs(x-y))
const dot=([x,y],[a,b])=>x*a+y*b
const sub=([x,y],[a,b])=>[x-a,y-b]
const mul=([x,y],s)=>[x*s,y*s]
const ref=readFileSync(new URL('./reference/motion.csv',import.meta.url),'utf8')
test('published numerical benchmark at every recorded shock length',()=>{
 const rows=ref.trim().split(/\r?\n/).slice(1).map(r=>r.split(',').map(Number))
 assert.equal(rows.length,201)
 const errors=rows.map(([y,s,lr,as,x,ay,change,ix,iy])=>{
  const p=fixed.at(s)
  return [p.travel-y,p.lr-lr,p.squat-as,p.R[0]-x,p.R[1]-ay,p.lengthChange-change,p.ic[0]-ix,p.ic[1]-iy]
 })
 const limits=[.002,.0006,.002,.0007,.002,.0008,.055,.055]
 const peaks=limits.map((max,i)=>Math.max(...errors.map(t=>Math.abs(t[i]))))
 peaks.forEach((e,i)=>assert.ok(e<limits[i]))
 console.log('Max errors for vertical, LR, AS, X, Y, BB change, ICX, ICY',peaks.map(v=>v.toPrecision(4)).join(' / '))
 // Rounded attachment coordinates measure just under 210 mm at top-out.
 near(m.eye,209.9936189506719)
 assert.ok(rows.at(-1)[1]<m.stroke)
 near(m.total,139.2890791,1e-6)
})
test('links and axle triangle remain rigid, including the last stroke increment',()=>{
 for(const p of m.rows){
  for(const [a,b] of ['AB','BC','CD','DF','CF','BR','CR','AD','DE'])
   near(distance(p[a],p[b]),distance(parts[a],parts[b]),1e-9)
  near(distance(p.F,p.E),m.eye-p.s,1e-9)
  near(m.byTravel(p.travel).s,p.s,1e-9)
 }
 near(m.bottom.s,m.stroke)
 near(m.bottom.eye,m.eye-m.stroke)
})
test('leverage and the instant center agree with an independent point displacement',()=>{
 for(let s=.5;s<m.stroke;s+=.75){
  const h=.0001,p=m.at(s),a=m.at(s-h),b=m.at(s+h)
  const v=mul(sub(b.R,a.R),1/(2*h))
  near(v[1],p.lr,1e-7)
  near(v[0],p.slope,1e-7)
  for(const k of ['B','C','R']){
   const delta=sub(p[k],p.ic)
   near(dot(delta,sub(b[k],a[k]))/Math.hypot(...delta)/(2*h),0,1e-7)
  }
 }
})
test('coincident rear axle and Horst pivot yield a single-pivot axle path',()=>{
 const n=sweep({...parts,R:parts.B})
 for(const p of n.rows)near(distance(p.A,p.R),distance(p.A,parts.B))
})
test('pure translation has an infinite IC and finite curves',()=>{
 const n=study({...parts,C:[-489,214]},settings)
 for(const p of n.rows){
  assert.equal(p.ic,null)
  assert.ok(Number.isFinite(p.rise)&&Number.isFinite(p.squat))
 }
})
test('rear brake result agrees with finite motion of a point locked to the axle carrier',()=>{
 for(const model of [m,fixed,study(parts,{...settings,rearRadius:351})]){
  for(let s=.1;s<m.stroke;s+=.5){
   const p=model.at(s),g=construction(p,model.top,model.config)
   const axis=t=>Math.atan2(t.C[1]-t.B[1],t.C[0]-t.B[0])
   const frozenContact=q=>{
    const [x,y]=sub(g.backPatch,p.R),angle=axis(q)-axis(p)
    return [q.R[0]+x*Math.cos(angle)-y*Math.sin(angle),q.R[1]+x*Math.sin(angle)+y*Math.cos(angle)]
   }
   const h=.0001
   const step=sub(frozenContact(model.at(s+h)),frozenContact(model.at(s-h)))
   const grade=-dot(g.u,step)/dot(g.v,step)
   near((g.span*grade-g.offset)*100/model.config.height,p.rise,1e-6)
  }
 }
})
test('mixed wheels meet the same ground and the upper chain touches both sprockets',()=>{
 for(const n of [m,study(parts,{...settings,rearRadius:355}),study(parts,{...settings,frontRadius:340})]){
  for(const p of n.rows){
   const g=construction(p,n.top,n.config)
   near(g.offset,0)
   near(distance(p.R,g.backPatch),n.config.rearRadius)
   near(distance(g.front,g.frontPatch),n.config.frontRadius)
   const dc=sub(g.frontTangent,g.rearTangent)
   near(dot(dc,g.frontTangent),0)
   near(dot(dc,sub(g.rearTangent,p.R)),0)
   assert.ok(g.frontTangent[1]>0&&g.rearTangent[1]>p.R[1])
   const driveLine=sub(g.drivePoint,g.backPatch)
   const measured=dot(driveLine,g.v)/dot(driveLine,g.u)*g.span
   near(measured*100/n.config.height,p.squat)
  }
 }
})
test('gear changes only pedaling, CG height scales both curves and both sag definitions are explicit',()=>{
 const other=study(parts,{...settings,cog:52})
 const lower=study(parts,{...settings,height:settings.height/2})
 assert.ok(Math.abs(m.at(10).squat-other.at(10).squat)>5)
 near(m.at(10).rise,other.at(10).rise)
 near(m.at(10).lr,other.at(10).lr)
 near(m.at(10).rise*2,lower.at(10).rise)
 near(m.at(10).squat*2,lower.at(10).squat)
 near(m.at(.3*m.stroke).squat,103.690,.001)
 near(m.byTravel(.3*m.total).squat,105.732,.001)
 near(m.top.squat,fixed.top.squat)
 assert.ok(Math.abs(m.bottom.squat-fixed.bottom.squat)>.3)
})
test('reject missing, impossible, reversed or singular assemblies and readings',()=>{
 for(const patch of [{A:[0,null]},{E:parts.D},{B:[-130,181.5]},{B:[-111,157]},{stroke:165},{stroke:0},{C:[2,NaN]}])
  assert.throws(()=>sweep({...parts,...patch}),RangeError)
 for(const patch of [{cog:0},{ring:30.2},{rearRadius:0},{height:'1000'},{reference:'unknown'},{wheelbase:705}])
  assert.throws(()=>study(parts,{...settings,...patch}),RangeError)
 assert.throws(()=>geometry(parts).at(-1))
 assert.throws(()=>m.at(m.stroke+.001))
 assert.throws(()=>m.byTravel(141))
})
test('pedaling projection agrees with virtual work from driving force and upper-span tension',()=>{
 for(const cog of [10,21,42,52]){
  for(const reference of ['level','fixed']){
   const trial=study(parts,{...settings,cog,reference,frontRadius:375,rearRadius:352})
   for(let s=.5;s<trial.stroke;s+=1){
    const p=trial.at(s),g=construction(p,trial.top,trial.config)
    const force=sub(g.frontTangent,g.rearTangent),unit=mul(force,1/Math.hypot(...force))
    const d=sub(trial.at(s+.0001).R,trial.at(s-.0001).R)
    const tension=trial.config.rearRadius/g.rearPitch
    const drive=-dot(d,g.u)-tension*dot(d,unit)
    const prediction=100*(drive*g.span/dot(d,g.v)-g.offset)/trial.config.height
    near(prediction,p.squat,.00001)
   }
  }
 }
})
test('CSV, readings, file round trip and data guards',()=>{
 const entry={basis:'s',position:12,values:{squat:100,lr:2.7,travel:33}}
 const data={format,parts,settings,readings:[entry]}
 const {p,delta}=compare(m,entry)
 near(delta.lr,p.lr-2.7)
 near(delta.squat,p.squat-100)
 near(delta.travel,p.travel-33)
 near(compare(m,{basis:'travel',position:p.travel,values:{s:12}}).delta.s,0)
 assert.deepEqual(restore(JSON.stringify(data)),{parts,settings,readings:[entry]})
 for(const patch of [{format:'velodraft'},{readings:[{}]},{readings:[{...entry,values:{squat:'bad'}}]},
  {readings:[{...entry,values:{s:42}}]},{readings:Array(201).fill(entry)}])
  assert.throws(()=>restore(JSON.stringify({...data,...patch})))
 const exported=curveCSV(m).trim().split('\r\n').map(row=>row.split(','))
 assert.equal(exported.length,402)
 assert.ok(exported.every(row=>row.length===34))
 near(Number(exported.at(-1)[1]),m.total)
 assert.equal(exported[1][12],'level')
 assert.ok(!/undefined|NaN|Infinity/.test(curveCSV(m)))
})
