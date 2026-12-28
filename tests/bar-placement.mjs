// Run with node tests/bar-placement.mjs. The bundle is kept in memory.
import assert from 'node:assert/strict'
import {build} from 'esbuild'

const out=await build({entryPoints:['ui/bags/barPlacement.ts'],bundle:true,format:'esm',write:false,platform:'node'})
const {barPlacement}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))
const drop={barStyle:'drop',barWidth:440,gripWidth:134,stemFace:44}
const flat={barStyle:'flat',barWidth:760,gripWidth:120,stemFace:44}
const roll={kind:'bar',enabled:true,width:410}
const custom={kind:'handlebar',enabled:true,width:110}
const profile=(a,b)=>({profile:[{x:a,y:0},{x:a,y:25},{x:b,y:25},{x:b,y:0}]})
const wrap=(at=0,width=16)=>({tube:'bar',kind:'wrap',at,width,count:1,pitch:80,offset:0,color:'#263443'})
const webbing={...wrap(0,20),kind:'webbing'}
const lace={...wrap(0,3),kind:'lace',pitch:32,count:5}
const expand=row=>Array.from({length:row.count},(_,i)=>row.at+i*row.pitch)
const blocked=(result,reason)=>{
  assert.equal(result.at,null)
  assert.match(result.warning,reason)
}

// Default drop bar. The stem ends at 22 and grips start at 86 mm on
// each side. A 16 mm wrap's center must be 30–78 mm from the center.
for(const [bag,plan,anchors] of [
  [roll,{},[]],
  [custom,profile(-107.8,107.8),[wrap(56.056),wrap(-56.056)]],
  [roll,{},[wrap(-78),wrap(78)]]
]){
  const rows=[...anchors]
  while(rows.length<32){
    const result=barPlacement(drop,bag,plan,rows,wrap())
    if(result.at===null){
      blocked(result,/move|narrow|remove/i)
      break
    }
    const {at}=result
    assert.equal(result.warning,'')
    assert.ok(Math.abs(at)>=30&&Math.abs(at)<=78)
    if(rows.length%2)assert.equal(at,-rows.at(-1).at)
    assert.ok(rows.every(row=>Math.abs(at-row.at)>=16))
    rows.push(wrap(at))
  }
  assert.ok(rows.length>=anchors.length+4&&rows.length<32)
  assert.equal(rows.length%2,0)
  assert.deepEqual(rows.slice(0,anchors.length),anchors)
}

// Loaded positions, offsets and colors stay untouched. Existing warnings
// do not prevent adding a new group in an unrelated free space.
const old=Object.freeze([Object.freeze({...wrap(-118.9),offset:6,color:'#273545'}),Object.freeze(wrap(118.9))])
const legacy=barPlacement(drop,roll,{},old,wrap())
assert.match(legacy.warning,/grip|control/i)
assert.ok(Math.abs(legacy.at)>=30&&Math.abs(legacy.at)<=78)
assert.match(barPlacement(drop,roll,{},[wrap(10)],wrap()).warning,/stem/)
assert.match(barPlacement(drop,roll,{},[wrap(38),wrap(40)],wrap()).warning,/overlap/)
assert.equal(barPlacement(drop,roll,{},[wrap(-53.125)],wrap()).at,53.125)
assert.equal(barPlacement(drop,roll,{},[wrap(53.125)],wrap()).at,-53.125)
const three=[{...wrap(-74),count:3,pitch:22}]
for(const mirrored of [30,52,74]){
  assert.equal(barPlacement(drop,roll,{},three,wrap()).at,mirrored)
  three.push(wrap(mirrored))
}
const occupied={spec:{...roll,attachments:[wrap(-75)]}}
assert.equal(barPlacement(drop,roll,{},[wrap(-35),wrap(75)],wrap(),[occupied]).at,35)

// Exact fits are legal. Use the incoming width, and use roll span or the
// solved panel extents, never the custom panel's extrusion thickness.
const narrow={...roll,width:76}
const left=barPlacement(drop,narrow,{},[],wrap()).at
assert.equal(Math.abs(left),30)
assert.equal(barPlacement(drop,narrow,{},[wrap(left)],wrap()).at,-left)
blocked(barPlacement(drop,narrow,{},[wrap(30),wrap(-30)],wrap()),/space/)
blocked(barPlacement(drop,narrow,{},[],webbing),/widen/)
blocked(barPlacement(drop,{...roll,width:75.999},{},[],wrap()),/widen/)
for(const sign of [-1,1]){
  const result=barPlacement(drop,{...custom,width:5},profile(-sign*90,-sign*52),[],wrap())
  assert.ok(result.at*sign>=60&&result.at*sign<=78)
}
blocked(barPlacement(drop,custom,{profile:[]},[],wrap()),/panel/)
blocked(barPlacement(drop,{...roll,enabled:false},{},[],wrap()),/enable/i)

// Collar clearance on a flat or BMX bar and the start of the bend on drops.
for(const barStyle of ['flat','bmx']){
  const wide={...roll,width:550}
  const rows=[wrap(-122,200),wrap(122,200)]
  blocked(barPlacement({...flat,barStyle},wide,{},rows,wrap()),/space/)
}
blocked(barPlacement({...drop,gripWidth:20},roll,{},[wrap(-88,132),wrap(88,132)],wrap()),/space/)

// Count every strap, even the middle of a multi-position row. An empty
// group on another bag overrides its automatic suggestions.
const repeated={...wrap(-70,24),count:3,pitch:16}
const other={spec:custom,ties:[{spec:repeated,row:1},{spec:repeated,row:1},{spec:repeated,row:1}]}
const right=[wrap(54,64)]
blocked(barPlacement(drop,roll,{},right,wrap(),[other]),/space/)
blocked(barPlacement(drop,roll,{},right,wrap(),[{spec:{...custom,attachments:[repeated]}}]),/space/)
for(const spec of [{...custom,enabled:false},{...custom,attachments:[]},{...custom,kind:'fork'}]){
  assert.ok(barPlacement(drop,roll,{},right,wrap(),[{...other,spec}]).at<0)
}
blocked(barPlacement(drop,roll,{},[],lace),/single wrap/)
for(const count of [0,2.5,33,NaN])blocked(barPlacement(flat,roll,{},[],{...lace,count}),/whole number/)
const a=barPlacement(flat,roll,{},[],lace)
const b=barPlacement(flat,roll,{},[{...lace,at:a.at}],lace)
assert.notEqual(a.at,null)
assert.notEqual(b.at,null)
assert.deepEqual(expand({...lace,at:a.at}),expand({...lace,at:b.at}).reverse().map(n=>-n))
for(const at of [a.at,b.at])for(const x of expand({...lace,at})){
  assert.ok(Math.abs(x)>=23.5&&Math.abs(x)<=203.5)
}

blocked(barPlacement(flat,roll,{},[{...lace,at:a.at},{...lace,at:b.at}],lace),/lacing run/)
const occupiedLace={...lace,at:26}
const spaced=barPlacement(flat,roll,{},[occupiedLace],wrap())
assert.ok(spaced.at<0||spaced.at>=26+4*32+9.5)
// All dimensions in this sweep are integers, so a half-mm search includes
// every limiting station. Compare the suggestions against an independent
// check of every strap, edge, and existing attachment.
for(let i=0;i<180;i++){
  const q={...roll,width:74+i%82*5}
  const g=i%3===0?drop:flat
  const next=i%4===0?lace:i%4===1?webbing:wrap()
  const rows=[wrap(30+i%85,10+i%37),{...wrap(-175+i%74,10+i%12),count:3,pitch:32}]
  const limit=Math.min(q.width/2,g===flat?226:86)
  const fits=at=>{
    const end=at+(next.count-1)*next.pitch
    const left=at-next.width/2,right=end+next.width/2
    return left>=-limit&&right<=limit&&(left>=22||right<=-22)&&
      rows.every(r=>expand(r).every(y=>y+r.width/2<=left||y-r.width/2>=right))
  }
  const result=barPlacement(g,q,{},rows,next)
  if(result.at===null){
    for(let x=-limit;x<=limit;x+=.5)assert.ok(!fits(x),'Missed '+x+' in case '+i)
  }else assert.ok(fits(result.at),'Invalid suggestion for case '+i)
}
console.log('Bar placement passed for rolls, drawn panels, shared bars, grouped straps and 180 geometry cases.')
