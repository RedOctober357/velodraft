// Side-profile controls operate in normalized coordinates. Editing a depth,
// inserting a level or changing the unit must preserve all other measurements.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
const result=await build({entryPoints:['ui/bags/sideLevels.ts'],bundle:true,write:false,platform:'node',format:'esm'})
const {profiles,profileName,storedProfile,profileBox,levelRange,addLevel,movedLevel}=
 await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' vs '+b)
function valid(rows){
 assert.ok(rows.length>=2&&rows.length<=12)
 assert.equal(rows[0].level,0)
 assert.equal(rows.at(-1).level,1)
 for(const [i,p] of rows.entries()){
    if(i)assert.ok(p.level-rows[i-1].level>=.01-1e-9)
    assert.ok(p.back>=0&&p.front<=1&&p.front-p.back>=.05-1e-9)
 }
}
function sample(rows,level,edge){
 const i=rows.findIndex(s=>s.level>=level)
 if(!i)return rows[0][edge]
 const a=rows[i-1],b=rows[i]
 return a[edge]+(b[edge]-a[edge])*(level-a.level)/(b.level-a.level)
}
assert.equal(storedProfile(profiles.uniform),undefined)
for(const [name,original] of Object.entries(profiles)){
 const snapshot=structuredClone(original)
 assert.equal(profileName(original),name)
 valid(original)
 let rows=original
 while(rows.length<12){
   const {rows:next,index}=addLevel(rows,rows.length-1)
   valid(next)
   assert.equal(next.length,rows.length+1)
   assert.equal(profileName(next),'custom')
   assert.ok(index>0&&index<next.length-1)
   for(const k of ['front','back'])for(let t=0;t<=100;t++)near(sample(next,t/100,k),sample(original,t/100,k))
   rows=next
 }
 assert.equal(addLevel(rows,0),undefined)
 for(const edge of ['back','front'])for(const i of rows.keys()){
    for(const amount of [-1,.025,.3,.8,1.2]){
       const moved=movedLevel(rows,i,edge,amount,1-amount)
       valid(moved)
       for(const j of rows.keys())if(j!==i)assert.equal(moved[j],rows[j])
       const other=edge==='back'?'front':'back'
       assert.equal(moved[i][other],rows[i][other])
    }
 }
 assert.deepEqual(original,snapshot)
}
const {rows}=addLevel(profiles.uniform,0)
assert.deepEqual(levelRange(rows,0),[0,0])
assert.deepEqual(levelRange(rows,2),[1,1])
assert.deepEqual(levelRange(rows,1),[.01,.99])
assert.equal(movedLevel(rows,1,'back',0),rows)
assert.equal(movedLevel(rows,1,'front',NaN),rows)
const narrowed=movedLevel(movedLevel(rows,1,'back',.2,.7),1,'front',.8)
const box=profileBox({poses:[{origin:{x:630,y:420,z:0}}],profile:[{y:55},{y:-70},{y:10}]},120)
assert.deepEqual(box.at(0,0),{x:570,y:350,z:0})
assert.deepEqual(box.at(1,1),{x:690,y:475,z:0})
const s=narrowed[1],front=box.at(s.front,s.level),rear=box.at(s.back,s.level)
near(front.x-rear.x,72)
near(rear.y,350+.7*125)
near(rear.x,570+24)
assert.equal(profileBox(undefined,120),undefined)
assert.equal(profileBox({profile:[],poses:[]},120),undefined)
console.log('PASS handlebar side profile · presets, interpolation, limits, exact untouched values, station and datum coordinates')
