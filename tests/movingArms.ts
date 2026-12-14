import assert from 'node:assert/strict'
import {unzipSync,strFromU8} from 'fflate'
import {Doc,firstPrefs,V} from '../ui/types'
import {add,angle,delta,dist,dot,len,mul,pt,sub,unit,xy} from '../ui/math'
import {Arm,armCodes,armAxes,stockFor,tubeRuns,pathKey,initialArms} from '../ui/linkage/members'
import {layoutList,Report,motionScene} from '../ui/linkage/model'
import {ends,endPattern,memberSpindle} from '../ui/linkage/memberMill'
import {hoop,arrange,inputAt} from '../ui/linkage/memberProfile'
import {memberSetting,profileCheck,stripePlace} from '../ui/linkage/memberShop'
import {memberTable,memberDxf} from '../ui/linkage/memberExchange'
import {movingSheets,memberTemplates,wrapArt} from '../ui/linkage/memberPrint'
import {armGuidePlan,placementArt,checkArmGuide,GuideQuery} from '../ui/linkage/memberGuidePlan'
import {guideArchive} from '../ui/guideKit'
import {kitSummary} from '../ui/print/guides'
import {makePacket,rockerJob,setupOnly} from '../ui/print/packet'
import {memberRows} from '../ui/linkage/print'
import {Sheet} from '../ui/print/draft'
import {armRing,stockSection,armSkin,rigidMove} from '../ui/scene/moving'
import {Shell,cross} from '../ui/scene/model'
import {targets,nearest} from '../ui/cables/anchors'
import {sawProjection} from '../ui/sawProjection'
import {partKey} from '../ui/cost'
import practice from '../packaging/arm-practice.json'

const near=(a:number,b:number,eps=.000001)=>assert.ok(Math.abs(a-b)<eps,[a,b,eps].join(' '))
const same=(a:V,b:V)=>near(dist(a,b),0)
const checkMesh=(m:Arm)=>{
 const skin=new Shell()
 assert.ok(armSkin(skin,m,'#cc611e',undefined,true))
 for(const chunk of skin.parts())assert.ok(chunk.data.length>0&&chunk.data.every(Number.isFinite))
 for(let i=0;i<m.path.length;i++){
    const frame=stockSection(m,i)
    near(len(frame.single),1);near(len(frame.tangent),1)
    same(cross(frame.tangent,frame.single),frame.double)
    near(dot(frame.single,frame.tangent),0)
    if(i+1<m.path.length){
       const next=stockSection(m,i+1)
       same(unit(add(frame.tangent,next.tangent)),unit(sub(next.point,frame.point)))
    }
 }
 for(const i of ends){
   const c=m.cuts[i],d=c.contact!
   const front=stockSection(m,i===0?0:m.path.length-1)
   const points=armRing(front,m.od/2,360),inner=armRing(front,m.od/2-m.wall,360)
   const wrap=hoop(c,m.od/2)
   const saw=endPattern(m,i)!
   assert.ok(saw)
   const view=sawProjection(saw.pattern,saw.setup)!
   assert.ok(!view.partial)
   for(const [k,p] of points.entries()){
      near(Math.hypot(p.x-c.pivot.x,p.y-c.pivot.y),d.diameter/2)
      const v=inner[k]
      near(Math.hypot(v.x-c.pivot.x,v.y-c.pivot.y),d.diameter/2)
      assert.ok(wrap.some(u=>dist(p,u)<1e-6))
      // Projection independently solves a generator at this angle.
      near(view.outline[k].d,dot(sub(p,c.pivot),c.direction))
      near(view.outline[k].d,saw.pattern.points[k][1])
      near(view.outline[k].z,dot(sub(p,c.pivot),unit(cross(c.direction,pt(0,0,1)))))
   }
   for(const show of [true,false]){
     const drawing=memberSpindle(m,i,show)!
     assert.ok(drawing.items.some(e=>e.type==='path'&&e.layer==='SAW_CONTACT'))
     assert.ok(drawing.items.some(e=>e.type==='text'&&e.value===c.joint))
   }
 }
}
function checkPage(sheet:Sheet){
 assert.doesNotMatch(JSON.stringify(sheet),/NaN|undefined|Infinity/)
 for(const q of sheet.items){
   if(q.type==='group')checkPage(q.drawing)
   if(q.type==='text')assert.ok(q.x>=0&&q.x<=sheet.w&&q.y>=0&&q.y<=sheet.h,JSON.stringify([q,sheet.name]))
 }
}
type Call=(cmd:string,args:any)=>any
export async function checkMovingArms(call:Call){
 const doc:Doc=call('new',{bike:'trail',...practice})
 const design=doc.design
 const s=call('solve',{design}),motion:Report=call('suspension',{design})
 const stock=design.linkage!.hardware.members!,arms=motion.armTubes!
 const ctx={doc,s,motion,shop:structuredClone(firstPrefs.shop),print:{...firstPrefs.print,paper:'Letter' as const},pats:[],runs:{}}
 assert.equal(arms.length,4)
 const [drive,other]=arms
 assert.deepEqual(arms.map(pathKey),['AB-D','AB-N','BC-D','BC-N'])
 for(const m of arms){
    checkMesh(m)
    const local=armAxes(m)
    const controls=stockFor(stock[m.code],m.side).bends
    for(const {view,controls:p} of arrange(m).plots)for(const [i,c] of p.entries()){
       const q=inputAt(m,controls,i,view,c)
       near(q.at,controls[i].at)
       near(q.outward,controls[i].outward)
       near(q.rise,controls[i].rise)
       near(c.x,local(m.controls[i]).x)
    }
    assert.equal(m.wrapReady,true)
 }
 const links=memberRows(motion.hardware.bars,arms)
 for(const m of arms){
    const row=links.filter(row=>row[0]===m.code&&row[1]===m.side)
    assert.equal(row.length,1)
    near(+row[0][4],m.developed!,.0051)
 }
 near(drive.bends[1].stockTurn,88.48177,.00001)
 near(other.bends[1].stockTurn,-19.83,.0051)
 assert.equal(stripePlace(drive.cuts[0].singleClock),'Away')
 assert.equal(stripePlace(drive.cuts[1].singleClock),'You')
 for(const pose of ['unloaded','sagged','bottomOut'] as const){
    const scene=motionScene(ctx,pose),f=scene.s.pose!,rails=targets(scene,s.p.front)
    const bars=tubeRuns(f.bars)
    for(const m of arms){
       const b=bars.find(q=>q.side===m.side&&q.code===m.code)!
       assert.equal(b.chain.length,m.path.length)
       const id=m.code+(m.side==='Drive'?'':'L')
       const rail=rails[id]
       assert.ok(!rail.physical)
       near(rail.length,m.developed!)
       const move=rigidMove(m,b)!
       for(const [k,q] of m.path.entries()){
          near(q.run,b.runs[k])
          same(move(q.point),b.chain[k])
          same(rail.position(q.run/rail.length),xy(b.chain[k]))
       }
       const pin=rail.position(.41)
       near(nearest(rails,pin,'brake',false,id)!.at,.41)
       const skin=new Shell()
       const bare=scene.s.motion?.armTubes!.find(v=>pathKey(m)===pathKey(v))!
       assert.ok(armSkin(skin,bare,'#f37247',b))
       for(const i of ends){
          const section=stockSection(bare,i===0?0:m.path.length-1)
          for(const p of armRing(section,m.od/2,64)){
             const center=i?b.end:b.start
             near(dist(xy(move(p)),xy(center)),m.cuts[i].contact!.diameter/2)
          }
       }
    }
    assert.ok(dist(rails.AB.position(.34),rails.ABL.position(.34))>1)
 }
 const table=memberTable(ctx,motion)
 assert.equal(table.rows.length,18)
 for(const row of table.rows)assert.equal(row.length,table.columns.length)
 const dxf=memberDxf(motion).file()
 for(const m of arms)for(const plane of ['OUT','SIDE']){
    const label=pathKey(m).replace('-','_')+'_'+plane+'_'
    assert.ok(dxf.includes(label+'CENTER')&&dxf.includes(label+m.code[1]+'_CONTACT'))
 }
 for(const paper of ['Letter','A4','Tabloid','A3'] as const){
    const opt={...ctx,print:{...ctx.print,paper}}
    const pages=movingSheets(opt,motion)
    if(paper==='Letter'||paper==='A4')assert.equal(pages.length,16)
    for(const q of pages)checkPage(q)
    for(const m of arms)for(const i of ends){
       const q=wrapArt(m,i)
       assert.ok(q.items.some(v=>v.type==='path'&&v.layer==='CUT'))
    }
    assert.equal(movingSheets(opt,motion,'record','AB-N').length,1)
    assert.equal(movingSheets(opt,motion,'record','BC').length,2)
    assert.throws(()=>movingSheets(opt,motion,'wrap','JH'))
 }
 const cards=movingSheets(ctx,motion,'guides')
 assert.equal(cards.length,4)
 assert.deepEqual(kitSummary(cards),{count:8,files:8,held:0,adjusted:0})
 const make=(d:Doc,q:GuideQuery)=>call('arm_guide',{design:d.design,...q})
 for(const [index,q] of cards.entries()){
    checkPage(q)
    for(const [i,g] of q.armGuides!.entries()){
       const m=arms[index]
       const view=placementArt(m,g)!
       assert.equal(view.items.filter(o=>o.type==='path'&&o.layer==='BASE_BANDS').length,i+1)
       const r=make(doc,g.query)
       assert.equal(checkArmGuide(g,r),r)
       assert.throws(()=>checkArmGuide(g,{...r,backFromRawStart:g.raw!+.001}))
       const short=armGuidePlan(m,i as 0|1,{...g.query.options,body:180},true)
       assert.ok(!short.hold)
       assert.equal(short.changes.length>0,short.maximum<180)
       near(short.query.options.body,short.maximum)
    }
 }
 const zip=unzipSync(await guideArchive(doc,[cards[1]],new Uint8Array([1]),()=>{},async()=>[],async(d,q)=>make(d,q)))
 assert.equal(Object.keys(zip).length,6)
 assert.ok(strFromU8(zip['Guides/Arm-ABN-B/Placement.txt']).includes('ABN B'))
 assert.equal(Object.keys(zip).filter(k=>k.endsWith('.stl')).length,2)
 await assert.rejects(guideArchive(doc,[cards[0],cards[0]],new Uint8Array(),()=>{},async()=>[],async(d,q)=>make(d,q)),/IDs/)
 const closed=call('update',{doc,patch:{linkage:{hardware:{members:{AB:{drive:{bends:[{at:20,outward:25,radius:2600}]}}}}}}})
 const blocked:Report=call('suspension',{design:closed.design})
 const bad=blocked.armTubes![0]
 assert.ok(bad.holds.length&&!bad.wrapReady&&bad.developed==null)
 assert.equal(memberRows(blocked.hardware.bars,blocked.armTubes).find(row=>row[0]==='AB'&&row[1]==='Drive')?.[4],'HOLD')
 assert.equal(memberTemplates(ctx,bad,'wrap').length,0)
 assert.equal(endPattern(bad,0),undefined)
 assert.throws(()=>memberDxf(blocked))
 assert.equal(armSkin(new Shell(),bad,'#446688'),false)
 assert.equal(kitSummary(movingSheets(ctx,blocked,'guides')).held,2)
 assert.equal(movingSheets(ctx,blocked,'record','AB-D').some(q=>JSON.stringify(q).includes('included')),false)
 const badTable=memberTable(ctx,blocked)
 const end=badTable.rows.find(row=>row[2]==='AB'&&row[4]==='Drive'&&row[8]==='End')!
 assert.equal(end.length,badTable.columns.length)
 assert.equal(end[badTable.columns.indexOf('Included deg')],null)
 assert.notEqual(partKey(doc,'linkStock').identity,partKey(closed,'linkStock').identity)
 const packet=makePacket(ctx,{kind:'Pack',pack:{...rockerJob,movingGuides:true}})
 assert.equal(kitSummary(packet).count,8)
 assert.ok(packet.some(q=>q.section==='Moving arm records'))
 assert.ok(!makePacket(ctx,{kind:'Pack',pack:setupOnly}).some(q=>q.armGuides||q.section==='Moving arm records'))
 const change=structuredClone(drive),b=change.bends[0],t=b.geometry
 b.die='saved'
 const tools={...ctx.shop,dies:[{id:'saved',name:'Trial',radius:t.radius,material:'Steel',diameter:drive.od,wall:drive.wall,percent:2,comp:.5,adjust:-.3,limit:90}]}
 const good=memberSetting(tools,change,b)
 near(good.pointer!,b.mark-.3)
 near(good.advance!,t.turn*1.02+.5)
 assert.ok(!profileCheck(tools,change).length)
 for(const entry of [{radius:t.radius+2},{diameter:25.4},{material:'Titanium'},{wall:2},{before:400},{after:350},{limit:1}]){
    const mismatch={...tools,dies:[{...tools.dies[0],...entry}]}
    assert.ok(profileCheck(mismatch,change).length)
    assert.equal(memberSetting(mismatch,change,b).advance,undefined)
 }
 assert.ok(!memberSetting(ctx.shop,drive,drive.bends[0]).advance)
 for(const [layout] of layoutList){
    const plain=call('new',{layout,bike:'trail'})
    const base=call('suspension',{design:plain.design,gears:false,rows:false,clearance:false})
    const members=Object.fromEntries(armCodes(layout).map(k=>[k,initialArms(base,k,101.6)]))
    const updated=call('update',{doc:plain,patch:{linkage:{hardware:{members}}}})
    const trial:Report=call('suspension',{design:updated.design,gears:false,rows:false,clearance:false})
    assert.equal(trial.armTubes!.length,armCodes(layout).length*2)
    assert.equal(trial.travel,base.travel)
    for(const m of trial.armTubes!){
        assert.equal(m.wrapReady,false)
        assert.equal(pathKey(m).slice(0,2),m.code)
        if(m.developed!=null)assert.ok(armSkin(new Shell(),m,'#000000'))
    }
 }
 console.log('PASS Handed moving arms, material rails, both cut generators, 3D pose, tool limits, packets, guides and seven layouts')
}
