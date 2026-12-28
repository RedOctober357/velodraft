// Exercise the closed-interval solver independently of rendering and drag events.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
const {outputFiles:[{contents}]}=await build({
 entryPoints:['ui/bags/attachmentSpace.ts'],bundle:true,format:'esm',write:false,platform:'node'
})
const {available,nearest,widest,footprint,conflicts,openStations,obstacles,mirrorPair}=await import('data:text/javascript;base64,'+Buffer.from(contents).toString('base64'))
const wrap={kind:'wrap',at:32,width:16,count:1,pitch:64,tube:'tt',below:true}
const repeated={...wrap,count:2}
const cord={...wrap,kind:'lace',width:4,count:5,pitch:24}
const plate={...repeated,kind:'bolts',width:26}
assert.deepEqual(footprint(cord),[[30,130]])
assert.deepEqual(footprint({...plate,offset:20}),[[27.5,128]])
assert.deepEqual(footprint({...plate,kind:'cage',offset:-20}),[[0,100.5]])
assert.equal(conflicts(cord,[[85,86]]),true)
assert.equal(conflicts(repeated,[[85,86]]),false)
assert.equal(conflicts({...repeated,pitch:15},[]),true)
assert.deepEqual(available([[0,48]],[[32,48],[0,16]],wrap),[[24,24]])
assert.deepEqual(available([[-60,-20],[20,60]],[],repeated),[[-36,-28]])
assert.deepEqual(available([[-60,-20],[20,60]],[[20,30]],repeated),[])
assert.deepEqual(available([[-60,-20],[20,60]],[],{...cord,count:2,pitch:64}),[])
assert.equal(nearest([[0,16],[32,48]],24,42),32)
assert.equal(nearest([],0),null)
assert.equal(widest([[0,2],[5.22,5.22],[37.1,55.3]]),46.2)
assert.equal(widest([[7.236,7.236]]),7.236)
assert.equal(widest([]),null)

const fork={...wrap,tube:'fork'}
const bag={enabled:true,kind:'fork',side:'left'}
const plan={spec:bag,ties:[]}
const other=(attachments,patch={})=>({spec:{...bag,attachments,...patch},ties:[]})
const scene={s:{bags:[plan,other([fork],{side:'right'}),other([fork],{enabled:false})],mounts:[],routes:[]},doc:{design:{g:{}}}}
const blocked=(spec,a,rows=[])=>obstacles(scene,plan,spec,rows,a)
assert.deepEqual(blocked(bag,fork),[])
assert.deepEqual(blocked({...bag,side:'both'},fork),[[24,40]])
scene.s.bags=[plan,other([plate])]
assert.deepEqual(blocked(bag,{...plate,below:false}),[])
assert.deepEqual(blocked(bag,{...wrap,below:false}),[[20,108]])
scene.s.bags=[plan,{spec:{enabled:true},ties:[{row:1,spec:repeated},{row:1,spec:repeated}]}]
assert.deepEqual(blocked(bag,wrap),[[24,40],[88,104]])
assert.deepEqual(blocked(bag,{...wrap,tube:'dt'}),[])

const p=(x,y=0)=>({x,y,z:0})
const tt={length:200,form_ok:true,stock_plan:{deep_a:16,deep_b:24},
 stations:[{d:0,p:p(0)},{d:100,p:p(100)},{d:200,p:p(100,100)}]}
scene.s.tubes={tt}
scene.s.bags=[plan]
scene.s.mounts=[{spec:{tube:'tt',enabled:true,diameter:8},marks:[{a:60}]},
 {spec:{tube:'tt',enabled:true,diameter:20,mockup:true},marks:[{a:40}]}]
scene.s.routes=[{spec:{tube:'tt',enabled:true,length:10},mark:{a:120}}]
plan.profile=[p(30),p(100,51)]
const open=adding=>openStations(scene,plan,{enabled:true,kind:'custom'},[],wrap,-1,adding)
assert.deepEqual(open(true),[[38,48],[72,107],[133,143]])
assert.deepEqual(open(false),[[24,48],[72,107],[133,168]])

// Enumerate first positions on a 1 mm grid, independently checking every
// occupied footprint and each usable part of the support. Include nested,
// unsorted and touching obstacles, and overlapping straps within one group.
let seed=132
const pick=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)%n)
for(let i=0;i<800;i++){
 const limits=i%3?[[0,180]]:[[-96,-10],[10,96]]
 const occupied=Array.from({length:pick(10)},()=>{const start=pick(275)-95;return [start,start+1+pick(33)]})
 const count=1+pick(5),pitch=1+pick(55),width=1+pick(24),kind=['webbing','lace','bolts','wrap','cage'][i%5],offset=pick(51)-25
 const a={...wrap,count,pitch,width,kind,offset}
 const free=available(limits,occupied,a)
 const legal=at=>{
   const hard=kind==='bolts'||kind==='cage'
   if(count>1&&pitch<(hard?9:width))return false
   const end=at+(count-1)*pitch
   const spans=hard?[[Math.min(at-4.5,at+offset-12),Math.max(end+4.5,end+offset+12)]]:
    kind==='lace'?[[at-width/2,end+width/2]]:
    Array.from({length:count},(_,j)=>[at+j*pitch-width/2,at+j*pitch+width/2])
   return spans.every(([x,y])=>limits.some(([lo,hi])=>x>=lo&&y<=hi)&&occupied.every(([l,r])=>x>=r||y<=l))
 }
 for(let at=-98;at<=182;at++)assert.equal(free.some(([l,r])=>at>=l&&at<=r),legal(at),'case '+i+' at '+at)
 for(const v of [widest(free),nearest(free,44),...free.flat()])if(v!=null)assert.ok(legal(v),'case '+i+' returned '+v)
}
// Exercise the reflected intervals independently. Use asymmetric panels,
// different requested gaps on both bags, off-center obstacles and narrow
// spaces that leave a single legal distance on the opposite side.
for(let i=0;i<500;i++){
 const left=90+pick(150),right=90+pick(150),stem=5+pick(32)
 const limits=[[-left,-stem],[stem,right]]
 const gap=pick(64),otherGap=pick(32)
 const partner={kind:'bar',enabled:true,attachmentGap:otherGap}
 const straps=Array.from({length:pick(5)},()=>({...wrap,tube:'bar',width:1+pick(25),at:pick(400)-200}))
 const local={kind:'bar',enabled:true,attachmentGap:gap}
 const own={spec:local},scene={s:{bags:[own,{spec:{...partner,attachments:straps}}]}}
 const a=mirrorPair({...wrap,tube:'bar',width:1+pick(30)},50)
 const blocked=obstacles(scene,own,local,[],a)
 const free=available(limits,blocked,a,gap)
 const legal=distance=>distance<=500&&2*distance>=gap+a.width&&[-distance,distance].every(at=>{
   const low=at-a.width/2,high=at+a.width/2
   return limits.some(([l,r])=>l<=low&&r>=high)&&straps.every(b=>Math.abs(b.at-at)>=(b.width+a.width)/2+Math.max(gap,otherGap))
 })
 for(let x=0;x<=250;x++)assert.equal(free.some(([l,r])=>-x>=l&&-x<=r),legal(x),'pair '+i+' at '+x)
 for(const n of [widest(free),nearest(free,-80),...free.flat()])if(n!=null)assert.ok(legal(-n),'pair '+i+' returned '+n)
}
assert.deepEqual(available([[-100,-20],[20,100]],[[36,110]],mirrorPair({...wrap,tube:'bar'},28)),[[-28,-28]])
assert.equal(conflicts({...repeated,pitch:28},[],12),false)
assert.equal(conflicts({...repeated,pitch:27.95},[],12),true)
console.log('Attachment spacing passed for 800 layouts and 500 mirrored pairs, exact fits, edge gaps, formed tubes, fittings, plates and paired forks.')
