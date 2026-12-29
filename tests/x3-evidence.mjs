// Measured graph centers and printed dimensions, no vendor projects or images.
// Origins, sources, measurement limits and alternate readings in docs/x3-checks.md.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

const engine=resolve(process.env.VELODRAFT_TEST_ENGINE||'target/debug/engine'+(process.platform==='win32'?'.exe':''))
const dir='.test-output/x3-published'
await mkdir(dir,{recursive:true})
function call(cmd,args){
 const p=spawnSync(engine,[],{input:JSON.stringify({cmd,args})+'\n',encoding:'utf8',maxBuffer:8<<20,timeout:90000,windowsHide:true})
 if(p.error)throw p.error
 assert.equal(p.status,0,p.stderr)
 const result=JSON.parse(p.stdout)
 assert.equal(result.error,undefined,result.error)
 return result.value
}
const near=(x,y,e=.00001)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<=e,x+' vs '+y+' ± '+e)
const project=(layout,g,linkage)=>call('new',{bike:'trail',layout,patch:{
 g:{frontMode:'horizontal',rearMode:'horizontal',bbMode:'drop',chainPitch:12.7,...g},
 linkage:{fork:'extended',hub:'rolling',brake:'carrier',reference:'level',...linkage}
}})
function run(doc,positions=[0,100],axis='shockPercent'){
 return call('suspension',{design:doc.design,samples:2,gears:false,clearance:false,rows:false,readings:positions.map(at=>({at,axis}))})
}
const peak=rows=>Math.max(...rows.map(q=>Math.abs(q.delta)))
const reports=[]
async function digitized(label,doc,channel,xTicks,yTicks,points,expected){
 const graph={axis:'travel',channel,xTicks,yTicks,points,pixels:2}
 const result=call('check_graph',{design:doc.design,graph})
 const {rows}=result
 assert.equal(rows.length,points.length)
 const counts=['Close','Pixel limit','Review'].map(s=>rows.filter(v=>v.status===s).length)
 for(const row of rows){
  assert.equal(row.issue,null)
  assert.ok(row.range&&row.range.every(Number.isFinite)&&Number.isFinite(row.delta))
  near(row.delta,row.calc-row.given)
 }
 const note=label+' / '+channel+' · '+counts.join('/')+' close/limited/review · peak '+peak(rows).toFixed(5)
 console.log(note)
 reports.push({label,graph,result})
 // This records disagreements explicitly. An unexplained change needs investigation.
 assert.deepEqual(counts,expected,note)
 const csv='at,'+channel+'\n'+rows.map(({at,given})=>at+','+given).join('\n')+'\n'
 await writeFile(dir+'/'+label+'-'+channel+'.csv',csv)
 return rows
}

// D. Rey Escamilla, UPC (2022). Figures 31, 33, 35 and 36. Head and
// seat dimensions are incidental here. Only wheel geometry enters the check.
function upc(A,B,C,D,E,F,iy=100){
 return project('horst',{frontX:799.3,headAngle:63,seatAngle:73,drop:5,chainX:435,rearDia:706,frontDia:744,ring:34,travel:203},
  {stroke:75,cog:16,cgHeight:948,cgX:-3,center:'frame',points:{A,B,C,D,E,F,I:[-62.1,iy]},chain:'fixed',idlerTeeth:11})
}
const original=upc([-38.4,161.8],[-374.9,4.9],[-127.9,243.3],[-51.9,224.5],[24.2,27.7],[10.7,277.3],123.4)
const first=run(original)
assert.deepEqual(first.setup.rear,[-435,5])
near(first.setup.front[0],799.3)
near(first.setup.front[1],24)
near(first.travel,221,.5)
near(first.readings[0].ic[0],44.8,.05)
near(first.readings[0].ic[1],200.6,.05)
near(first.progression,9.6,.2)
console.log('UPC · travel, IC, progression',first.travel,first.readings[0].ic,first.progression)
const shock=await digitized('upc',original,'shock',[[29,0],[327,221]],[[867,0],[274,75]],[
 [57,815],[83,765.5],[110,713.5],[137,661],[164,606],[191,551.5],[218,495.5],[245,440.5],[272,384.5],[299,329.5]
],[7,3,0])
near(peak(shock),.1613,.0001)
// A path-distance interpretation must not pass the vertical travel check.
assert.ok(first.path-first.travel>4)

// P. 48 prints endpoints after the second coordinate table. The source
// omits the front stroke and roller radius at those endpoints. Exercise
// alternative assumptions explicitly without declaring force agreement.
const revised=upc([-38.4,100],[-374.9,4.9],[-107.9,243.3],[8.9,224.5],[24.2,50],[70.7,295.6])
const forceReference=[[76.6,99.6],[35.4,62.6]]
for(const fork of ['extended','paired']){
 const copy=structuredClone(revised)
 copy.design.linkage.fork=fork
 const actual=run(copy).readings.map(q=>[q.force.drive.squat,q.force.rise])
 const differences=actual.map((values,i)=>values.map((x,j)=>x-forceReference[i][j]))
 console.log('UPC · '+fork+' fork · anti-squat / anti-rise differences (pp)',differences)
 assert.ok(differences.flat().every(Number.isFinite))
 assert.ok(Math.abs(differences[0][0])<1&&Math.abs(differences[0][1])<.3)
 if(fork==='extended') assert.ok(differences[1].every(d=>d>20))
 else assert.ok(differences[1].every(d=>Math.abs(d)<2))
 reports.push({fork,actual,forceReference,differences})
}

// V. Labunskas, KTU (2015). Figs. 18–20 and 22–23. An axle on BC,
// E moves with AB. A fixed frame eye changes the mechanism.
const floating=project('floating',{frontX:760,chainX:440,drop:15,rearDia:704,frontDia:704,ring:36},
 {points:{A:[15,57],B:[-195,7],C:[20,205],D:[-24,297],E:[-55,51],F:[-63,273]},
  stroke:65,cog:18,chain:'direct',center:'constant',cgHeight:1000})
const lr=await digitized('ktu',floating,'lr',[[62,0],[636,200]],[[43,3.5],[642,2.25]],[
 [62,49],[119,58.5],[177,75.5],[234,98],[292,129],[349,166],[406,212],[464,270],[521,342.5],[579,444.5],[607,513.5],[636,634]
],[11,1,0])
near(peak(lr),.01667,.0001)
const byTravel=run(floating,lr.map(row=>row.at),'travel')
near(byTravel.readings.at(-1).s,64.2441,.0001)
const before=run(floating,lr.map(row=>Math.max(0,row.at-1)),'travel')
const intervals=lr.slice(1).map((row,i)=>1/(byTravel.readings[i+1].s-before.readings[i+1].s)-row.given)
console.log('KTU · separate previous 1 mm interval check · peak',Math.max(...intervals.map(Math.abs)))
near(Math.max(...intervals.map(Math.abs)),.003435,.00001)
const alternative=structuredClone(floating)
alternative.design.linkage.points.B[1]=8
const otherEnd=run(alternative,[200],'travel').readings[0].lr
console.log('KTU · alternative B at 8 mm, LR difference at 200 mm',otherEnd-lr.at(-1).given)
assert.ok(otherEnd-lr.at(-1).given<-.08)
const kick=await digitized('ktu',floating,'kick',[[63,0],[637,200]],[[49,6.5],[648,0]],[
 [63,647.5],[120,581.5],[178,511],[235,440],[293,366],[350,293],[407,221],[465,152],[522,93],[580,53.5],[608,54.5],[637,96]
],[3,1,8])
near(peak(kick),1.083,.001)
const squat=await digitized('ktu',floating,'squat',[[69,0],[643,200]],[[50,100],[650,-150]],[
 [69,72],[126,64.5],[184,59.5],[241,55.5],[299,53.5],[356,55.5],[413,60.5],[471,74],[528,104],[586,184],[614,285],[643,628.5]
],[1,1,10])
near(peak(squat),23.28228,.0001)
// A sensitivity check, never a replacement for the independent counts.
// Use ONLY the top-out ordinate to infer the height in our level-ground
// model. Hold it out when scoring the other eleven samples. Both cases
// have the same initial point directly above the BB.
const inferredHeight=1000*squat[0].calc/squat[0].given
near(inferredHeight,944.5271,.001)
const conditioning=[]
for(const center of ['constant','frame']){
 const copy=structuredClone(floating)
 Object.assign(copy.design.linkage,{cgHeight:inferredHeight,cgX:0,center})
 const check=run(copy,squat.map(r=>r.at),'travel')
 const delta=check.readings.map((q,i)=>q.force.drive.squat-squat[i].given)
 near(delta[0],0)
 const independent=delta.slice(1)
 const mean=independent.reduce((s,d)=>s+Math.abs(d),0)/independent.length
 const largest=Math.max(...independent.map(Math.abs))
 console.log('KTU · height inferred from first sample only · '+center, inferredHeight,mean,largest)
 near(mean,center==='constant'?6.46174:.76174,.0001)
 near(largest,center==='constant'?16.36617:4.54406,.0001)
 if(center==='frame')assert.ok(independent.slice(0,-1).every(d=>Math.abs(d)<.7))
 conditioning.push({center,inferredHeight,mean,largest,delta})
}

// Check one literal interpretation of the 2006 three-component note.
// Use the rear axle in the original main frame for horizontal length.
// Reconstruct the external tangent independently from these coordinates.
const ratio=18/36
const radius=teeth=>12.7/(2*Math.sin(Math.PI/teeth))
const rf=radius(36),dr=rf-radius(18),deg=180/Math.PI
function spanAt({points:{R:[x,y]}}){
 const d=Math.hypot(x,y)
 return {length:Math.sqrt(d*d-dr*dr),angle:Math.atan2(-y,-x)+Math.asin(dr/d),back:-x}
}
const kickRows=run(floating,kick.map(r=>r.at),'travel').readings
const zero=spanAt(kickRows[0])
const projected=kickRows.map((q,i)=>{
 const chain=spanAt(q)
 const d1=deg*(chain.length-zero.length)/rf
 const d2=deg*ratio*(chain.back-zero.back)/352
 const d3=deg*(1-ratio)*(chain.angle-zero.angle)
 const sum=d1+d2+d3
 near(d1,deg*q.force.drive.tangent/rf)
 return {at:q.travel,d1,d2,d3,sum,delta:sum-kick[i].given}
})
near(projected[0].sum,0)
near(projected.at(-1).sum,8.32658,.0001)
near(peak(projected),2.33660,.0001)
console.log('KTU · projected horizontal chainstay assumption · peak kickback difference',peak(projected))
await writeFile(dir+'/observations.json',JSON.stringify({reports,intervals,otherEnd,conditioning,projected},null,2))
for(const [name,doc] of Object.entries({upc:original,ktu:floating})){
 doc.name='Comparison only '+name.toUpperCase()
 await writeFile(dir+'/'+name+'.velo',JSON.stringify(doc))
}
console.log('Published X3 geometry and unmatched force readings checked. No live X3 session or physical certification.')
