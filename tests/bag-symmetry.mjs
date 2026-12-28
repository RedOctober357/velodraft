// Synthetic panels only. Check the actual copy logic against the native solver.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {build} from 'esbuild'
const out=await build({stdin:{contents:[
 'export {copyHalf} from "./ui/bags/symmetry"',
 'export {curveAt,editPoint,preset,symmetric} from "./ui/bags/panelMath"',
 'export {pointEditor} from "./ui/bags/points"'
].join('\n'),resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'})
const {copyHalf,curveAt,editPoint,preset,symmetric,pointEditor}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))
const call=(cmd,args)=>{
 const bin=resolve(process.env.VELODRAFT_TEST_ENGINE||'target/debug/engine.exe')
 const {value,error}=JSON.parse(execFileSync(bin,[],{input:JSON.stringify({cmd,args})+'\n',windowsHide:true,maxBuffer:64*1024*1024}))
 if(error)throw Error(error)
 return value
}
const doc=call('new',{bike:'trail'})
const solve=q=>call('solve',{design:{...doc.design,bags:[q]},choices:doc.hardware.choices}).bags[0]
const bag=points=>({...preset('custom'),points})
const check=(q,axis,side)=>{
 const before=structuredClone(q)
 const result=copyHalf(q.points,axis,side,solve(q).path,q.kind==='fork'&&q.side==='left')
 assert.deepEqual(q,before)
 assert.ok(result.points,result.issue)
 const panel=solve({...q,points:result.points})
 assert.ok(panel.area>0&&panel.perimeter>0)
 return result.points
}
const p=(x,y,r)=>r?{x,y,r}:{x,y}
const linkedBox=[p(-100,-120),p(100,-120),p(100,30),p(-100,30)]
for(const [index,x] of [[0,0],[0,200],[1,-80],[1,.0001]]){
 const result=editPoint(linkedBox,index,{x,y:-115},true)
 assert.ok(symmetric(result))
 assert.deepEqual(result.slice(0,2).map(v=>p(v.x,v.y)),[p(-100,-115),p(100,-115)])
 assert.ok(solve({...preset('handlebar'),points:result}).area>0)
}
assert.equal(editPoint(linkedBox,0,{x:5},false)[0].x,5)
assert.equal(editPoint(linkedBox,0,{x:-65},true)[1].x,65)
const central=[p(-100,-100),p(100,-100),p(0,50)]
assert.equal(editPoint(central,2,{x:50},true)[2].x,0)
const rounded=bag([p(10,20,7),p(110,20,5),p(110,120,9),p(10,120,4)])
const radii=points=>points.slice().sort((a,b)=>a.y-b.y||a.x-b.x).map(p=>p.r)
assert.deepEqual(radii(check(rounded,'x','left')),[7,7,4,4])
assert.deepEqual(radii(check(rounded,'x','right')),[5,5,9,9])
assert.deepEqual(radii(check(rounded,'y','top')),[4,9,4,9])
assert.deepEqual(radii(check(rounded,'y','bottom')),[7,5,7,5])
assert.deepEqual(radii(check({...rounded,kind:'fork',side:'left'},'x','left')),[5,5,9,9])
const apex=check(bag([p(0,0,12),p(100,0,1),p(50,140,7)]),'x','left')
assert.deepEqual(radii(apex),[12,12,7])

// A cubic crossing the axis away from t=.5 must be clipped and reversed,
// including when the cubic is the last edge before the outline wraps.
const source=[p(0,100),p(0,0),p(140,0),{x:140,y:80,curve:[-45,38,18,-5]}]
const copy=check(bag(source),'x','left')
const curves=copy.flatMap((p,i)=>p.curve?[i]:[])
assert.equal(curves.length,2)
let lo=0,hi=1
for(let i=0;i<60;i++){
 const t=(lo+hi)/2
 if(curveAt(source,3,t).x>70)lo=t
 else hi=t
}
assert.ok(Math.abs(hi-.5)>.01)
for(const t of [0,.17,.5,.8,1]){
 const original=curveAt(source,3,hi+t*(1-hi))
 const kept=curveAt(copy,curves[0],t),other=curveAt(copy,curves[1],1-t)
 assert.ok(Math.hypot(kept.x-original.x,kept.y-original.y)<1e-7)
 assert.ok(Math.hypot(other.x+kept.x-140,other.y-kept.y)<1e-7)
}
const vertical=source.map(({x,y,curve:c})=>({x:y,y:x,curve:c&&[c[1],c[0],c[3],c[2]]}))
const flipped=check(bag(vertical),'y','bottom')
assert.equal(flipped.filter(p=>p.curve).length,2)

// A copy is one history action, keeps the stem relationship and leaves
// explicit zipper endpoints, absence of tape and automatic tape distinct.
const linked={...preset('handlebar'),points:[p(-75,-50,6),p(75,-50,6),p(75,40,12),p(-75,40,12)]}
const next=check(linked,'y','top')
assert.ok(symmetric(next))
for(const zippers of [undefined,[],[{face:'outer',a:[-45,10],b:[32,10],width:5,color:'#ffaa00'}]]){
 const q={...linked,...(zippers?{zippers}:{})},events=[]
 const edit=pointEditor(q,{open:false,point:0,mirror:true},(...args)=>events.push(args))
 edit.put(next,0,true)
 assert.equal(events.length,1)
 const [patch,flags]=events[0]
 assert.deepEqual(Object.keys(patch),['points'])
 assert.ok(flags.mirror)
 const current={...q,...patch}
 assert.deepEqual(current.zippers,zippers)
 const plan=solve(current)
 if(zippers)assert.deepEqual(plan.zippers??[],zippers)
 else assert.ok(plan.zippers?.length)
 pointEditor(current,flags,patch=>assert.ok(symmetric(patch.points))).set({x:next[0].x*.9})
}

const blocked=q=>copyHalf(q.points,'x','left',solve(q).path).issue
assert.match(blocked(bag([p(0,0,60),p(100,0),p(100,100),p(0,100)])),/rounded corner/)
assert.match(blocked(bag([p(0,0),p(100,0),p(100,20),p(20,20),p(20,80),p(100,80),p(100,100),p(0,100)])),/twice/)
// Both endpoints are on the right, but the curve enters the left half.
assert.match(blocked(bag([p(0,0),{x:100,y:0,curve:[-80,20,-80,-20]},p(100,100),p(0,100)])),/twice/)
const many=Array.from({length:33},(_,i)=>p(10*Math.sin(i*.4),i*6))
assert.match(blocked(bag([...many,p(150,192),p(150,0)])),/64/)
assert.match(blocked(bag(copy)),/already symmetrical/)
console.log('PASS bag symmetry · both axes, fork handedness, stem link, exact curves, corner radii, zipper retention and unsafe cuts')
