import {movingMethod,movingOperations} from './linkage/memberJob'
import {modelName,fitStatus} from './linkage/fit'
import {bearingList,plateIssues,plateStock} from './linkage/plates'
import {forkZero} from './fork/drawing'
import {armId,forkId,Doc,Shop,Print,activeIds,shopName,profile} from './types'
import type {Batch,Layout} from './print/book'
import {packDefault,makePacket} from './print/packet'
import {PacketRecord,packetLayout,packetProof} from './print/changes'
import {actionAt,clockPair,End,labelAt,Pass,passes,tagAt} from './passPlan'
import {slayerReadout} from './slayer'
import {endNames} from './stock'
import {angleValue,angleLabel,blankAlert,dieInfo,markDescription,materialToAxis,receiverOffset,sawSize,sawNote,stripeWord,doubleWord} from './shop'
import {partKey,inventoryItems} from './cost'
import {bossPattern} from './mountModel'
import {fileKey,stamp,today,uid} from './bench'
import {fmt} from './math'

// Only an explicit entry can represent work in the shop. The cumulative
// fingerprints below describe dependencies within ONE physical tube.
export type Method={orders:Record<string,End>,paired:boolean,armFirst?:Record<string,string>,armKit?:boolean}
export const standardMethod:Method={orders:{},paired:false}
export type Operation={id:string,tube:string,title:string,details:string[],hold:string,hash:string}
export type Edition=Method&{
 key:string,at:string,signature:string,shop:Shop,print:Print,record:PacketRecord,ops:Operation[],
 hardware:{slot:string,ref:string,identity:string}[],estimate?:import('./cost').Estimate,pricedAt?:string
}
export type State='active'|'done'|'hold'|'rework'
export type Entry={key:string,at:string,edition:string,op:string,state:State,reading:string,note:string}
export type WorkOrder={key:string,ref:string,project:string,date:string,editions:Edition[],entries:Entry[],usage?:import('./jobCosts').Usage[]}
export type BenchState=State|'todo'|'review'|'blocked'
export const stateName:Record<BenchState,string>={active:'Started',done:'Done',hold:'Hold',rework:'Rework',todo:'To do',review:'Review',blocked:'Blocked'}
export const tag=(job:WorkOrder,id:string)=>job.ref+'-'+(armId(id)?id.replace('-',''):({cs:'CS-R',ss:'SS-R',csL:'CS-L',ssL:'SS-L',fb:'FB-R',fbL:'FB-L',fc:'FC-R',fcL:'FC-L'} as Record<string,string>)[id]||id.toUpperCase())
export const lastSetup=(job:WorkOrder)=>job.editions[job.editions.length-1]
export const newJob=(doc:Doc,path:string,ref:string,setup:Edition):WorkOrder=>({
 key:uid(),ref:ref.trim(),project:fileKey(doc,path),date:today(),editions:[setup],entries:[]
})
export const changeJob=(job:WorkOrder,setup:Edition):WorkOrder=>({...job,editions:[...job.editions,setup]})
export function recordWork(job:WorkOrder,op:string,state:State,reading:string,note:string){
 const edition=lastSetup(job)
 const line=statuses(job).find(r=>r.op.id===op)
 if(!line)throw Error('Select a current operation.')
 if(line.block&&(state==='done'||state==='active'))throw Error(line.block)
 if((state==='hold'||state==='rework')&&!note.trim())throw Error('Record the reason for this hold or rework.')
 const entry:Entry={key:uid(),at:new Date().toISOString(),edition:edition.key,op,state,reading:reading.trim(),note:note.trim()}
 return {...job,entries:[...job.entries,entry]}
}
export type Position={op:Operation,state:BenchState,entry?:Entry,block:string,changed:boolean}
export function statuses(job:WorkOrder,current:Edition=lastSetup(job)):Position[]{
 const history=job.editions.slice(0,job.editions.indexOf(current)<0?undefined:job.editions.indexOf(current)+1)
 if(history.at(-1)!==current)history.push(current)
 const index=new Map(history.map((s,i)=>[s.key,i]))
 const last=new Map<string,number>(),stopped=new Map<string,number>()
 job.entries.forEach((e,i)=>{
   if(!index.has(e.edition))return
   last.set(e.op,i)
   if(e.state==='hold'||e.state==='rework')stopped.set(e.op,i)
 })
 // A later reversal of a setup change cannot restore a completion.
 const hashes=history.map(s=>new Map(s.ops.map(o=>[o.id,o.hash])))
 const held=new Map<string,string>(),recheck=new Map<string,number>()
 return current.ops.map(op=>{
    const i=last.get(op.id)??-1,entry=job.entries[i],tube=op.tube
    // A physical hold or rework on one moving part also affects the
    // sweep of the completed assembly, never an unrelated blank.
    if(op.id==='linkage.sweep'){
       for(const [key,message] of held)if(armId(key)&&!held.has(tube))held.set(tube,shopName(key)+' · '+message)
       for(const [key,when] of recheck)if(armId(key)&&when>(recheck.get(tube)??-1))recheck.set(tube,when)
    }
    const since=entry?index.get(entry.edition)!:history.length-1
    const changed=!!entry&&(hashes.slice(since).some(m=>m.get(op.id)!==op.hash)||(recheck.get(tube)??-1)>i)
    const block=op.hold||held.get(tube)||''
    const state:BenchState=entry?.state==='hold'||entry?.state==='rework'?entry.state:block?'blocked':changed?'review':entry?.state||'todo'
    if(!held.has(tube)&&(op.hold||state==='hold'||state==='rework'||state==='review'))held.set(tube,'Resolve '+op.title+' on this part first.')
    recheck.set(tube,Math.max(stopped.get(op.id)??-1,recheck.get(tube)??-1))
    return {op,state,entry,block,changed}
 })
}
export function setupDiff(previous:Edition,next:Edition){
 const old=new Map(previous.ops.map(o=>[o.id,o])),now=new Map(next.ops.map(o=>[o.id,o]))
 return {added:next.ops.filter(o=>!old.has(o.id)),removed:previous.ops.filter(o=>!now.has(o.id)),
   changed:next.ops.filter(o=>old.has(o.id)&&old.get(o.id)!.hash!==o.hash)}
}
export function jobSteps(ctx:Batch,method:Method){
 const {doc,s,shop}=ctx,off=shop.angle==='off'
 const ops:Operation[]=[],diagrams=new Map<string,{row:Pass,prior?:Pass}>()
 for(const id of activeIds(doc.design,s)){
   const t=profile(doc.design,id),m=s.tubes[id],run=ctx.runs[id],ends=endNames(ctx,id)
   const order=method.orders[id]||'A',pat=ctx.pats.filter(p=>p.id===id)
   const plan=passes(m,pat,!!m.bends.length,order),isStay=/^(cs|ss)L?$/.test(id)
   const pair=method.paired&&isStay?ctx.slayer?.find(s=>id.startsWith(s.pair)):undefined
   let hash=stamp(['shop operations 1',id])
   const add=(code:string,title:string,input:unknown,details:string[],hold='')=>{
     hash=stamp([hash,code,input,hold])
     const op={id:id+'.'+code,tube:id,title,hash,details:details.filter(Boolean),hold}
     ops.push(op)
     return op
   }
   const alert=run?blankAlert(run):'No stock schedule for this tube.'
   const {bends,mode,reverse,...raw}=t
   const stripe=id.startsWith('fb')?'Jig marks · with single on top, pair right at A and left at B':'Single on '+stripeWord(id)+' face · double toward '+doubleWord(id)
   const axis='A · '+ends[0]+'   /   B · '+ends[1]
   add('identify','Identify stock',raw,[t.spec||t.label||shopName(id),t.material+' · A '+fmt(t.h,2)+' × '+fmt(t.w,2)+' mm · B '+fmt(t.h2,2)+' × '+fmt(t.w2,2)+' mm',axis])
   const attachments=[...s.mounts.filter(r=>!r.spec.mockup),...s.routes,...s.reliefs].filter(a=>a.spec.enabled&&a.spec.tube===id)
   const marks=attachments.flatMap(a=>a.holds)
   const markHold=alert||marks.join(' · ')
   add('layout','Mark blank',[ends,run?.from,run?.fromTips,run?.lead,run?.extra,run?.total,run?.placement,run?.tipAFromEdge,run?.tipBFromEdge,
    run?.rows.map(r=>[r.mark,r.finish,r.blankClock]),attachments.map(({spec})=>{
      // Reordering the drawn cable cannot change a physical blank mark.
      if('cargo' in spec)return bossPattern(spec)
      if(!('order' in spec))return spec
      const {order,...hardware}=spec
      return hardware
    })],markHold?[]:[
     axis,stripe,fmt(run.total,2)+' mm blank · '+markDescription(run),attachments.length?attachments.length+' fittings or reliefs · check marks on the setup sheets':''
   ],markHold)
   if(!m.form_ok||m.bends.length&&!run?.rows.length)add('form','Form tube',forkId(id)?m.bends:bends,[],'Resolve the tube bends first.')
   else for(const r of run?.rows??[]){
     const b=dieInfo(shop,t,r,m,run)
     const hold=b.warn||b.review
     add('bend'+r.i,'Form bend '+r.i,[r.index,r.radius,r.turn,r.mark,r.blankClock,r.roll,r.plane,shop.dieClock,b.die],hold?[]:[
       (b.die?.name||'Nominal tool · confirm die')+' · '+fmt(r.radius,2)+' mm CLR · '+markDescription(run),
       'Mark '+fmt(r.mark,2)+' mm · pointer '+fmt(b.pointer,2)+' mm · '+b.rotation,
       'Target '+fmt(r.turn,2)+'° · load '+fmt(b.adjusted,2)+'° · stripe '+fmt(b.stripeClock,2)+'°'
     ],hold)
   }
   for(const end of (order==='A'?['A','B']:['B','A']) as End[]){
     const name=end+' · '+ends[end==='A'?0:1],pattern=pat.find(p=>p.end===end)
     const tips=end==='A'
     const connection=s.stayJoints?.find(f=>f.spec.id===id&&f.spec.end===end)
     if(connection){
       const f=connection,j=f.spec,plug=j.kind==='plug',hold=f.holds.join(' · ')||(!m.pattern_ok||!m.stock_plan.stock_ok?'Check the opposite end and the tube stock.':'')
       add(end,'Square cut '+name,[f,m.length,m.blank],hold?[]:[
         (plug?'Slide tube over plug':'Insert tube into socket')+' · no hole saw · '+(j.name||'confirm hardware'),
         'Mark '+fmt(f.engagement,3)+' mm from '+end+' for the '+(plug?'hidden tip':'mouth')+' · leave '+fmt(j.gap,3)+' mm at the stop.',
         (plug?'Plug OD ':'Socket ID ')+fmt(j.diameter,3)+' mm · check the full overlap against the part.',axis
       ],hold)
       continue
     }
     if(pair&&(!tips||pair.sides.some(o=>o.tip))){
       const r=slayerReadout(shop,pair,tips)
       const hold=r.holds.join(' · ')||(r.held?'Check both stays.':pair.preview?'Confirm fixture measurements in Stay Slayer.':'')||(pattern?.issue||'')
       add(end,'Pair '+name,[pair,r.o,shop.angle],hold?[]:[
          'Stay Slayer · '+r.ref+' · '+(r.o.pinned?'pinned':'unpinned')+' · '+r.drive,
          r.first+' · '+r.align+' · '+r.angle+' · saw '+r.saw,
          'Scale '+r.scale+' · '+r.fromZero+(r.offset?' · '+r.offset:''),
          'Pair operation. Record each side separately after checking the paired sheet.'
       ],hold)
       continue
     }
     if(!pattern){
       const target=tips?m.target_a:m.target_b
       add(end,'Prepare '+name,[end,target,m.length],['Check the physical datum and fit by hand. No modeled cutter pass.',axis],target?'Receiver has no verified setup.':'')
       continue
     }
     const hold=[...plan.holds,...plan.alerts].join(' · ')
     if(hold){add(end,'Prepare '+name,[pattern.issue,order],[],hold);continue}
     for(const r of plan.rows.filter(r=>r.p.end===end)){
       const {p,s:setup}=r
       const info=r.manual?['Profile by hand · verify the complete contour.']:[
         'Vertical spindle · stock right · '+labelAt(r)+' · '+angleValue(setup,off)+' '+angleLabel(off),
         'Looking into '+end+' · single / double '+clockPair(r)+' · '+stripe,
         'Saw '+sawSize(p,setup)+' · '+receiverOffset(setup)+' · '+materialToAxis(p,setup),
         (r.flip?'Reverse tilt · ':'')+tagAt(r)+' · '+actionAt(r),sawNote(p,setup,true),p.approximation?'Check the local section against the part.':''
       ]
       const op=add(r.code,(r.manual?'Profile ':'Mill ')+r.code+' · '+r.receiver,
         [p.points,setup,p.trial,p.approximation,r.move,r.roll,r.flip,shop.angle],info)
       diagrams.set(op.id,{row:r,prior:plan.rows[r.step-2]})
     }
   }
   const onFork=forkId(id),{g,forkBuild:f}=doc.design
   const jig=onFork?[shop.forkJig||forkZero,s.m.forkAxial,s.m.forkAC,g.rake,g.frontHub,g.frontAxle,f?.kind,f?.dropout]:shop.jig
   const mount=onFork?undefined:doc.design.linkage
   const support=mount?[mount.layout,mount.points,mount.hardware.offsets,mount.hardware.tab,mount.hardware.bearingOd,...mount.hardware.banks||mount.hardware.plates?.enabled?[mount.hardware.banks,mount.hardware.rocker,mount.hardware.plates]:[]]:undefined
   add('fit','Dry fit',[m.a,m.b,m.bends,ends,jig,isStay?doc.design.g.hubWidth:null,...support?[support]:[]],[onFork?'Confirm axle width, fork length and offset against the fork jig page.':'Confirm fixture settings, gaps and alignment against the jig page.'])
   add('tack','Tack',null,['Check fit and centerline before tacking.'])
   add('join','Join',null,[onFork?'Recheck alignment against the steerer and dummy axle.':'Recheck alignment against the frame datums.'])
   add('inspect','Final inspection',null,['Record the measured result and any follow-up.'])
 }
 const a=doc.design.linkage,r=ctx.motion
 if(a&&r){
   const hands=(r.armTubes??[]).flatMap(m=>movingOperations(m,shop,method))
   ops.push(...hands)
   let hash=stamp(['moving rear inspection',a.layout])
   const inspect=(code:string,title:string,settings:unknown,details:string[],hold='')=>{
     hash=stamp([hash,code,settings,hold])
     ops.push({id:'linkage.'+code,tube:'linkage',title,hash,details,hold})
   }
   const h=r.hardware,k=a.hardware
   const {members,...mounts}=k
   inspect('pivots','Confirm pivot datums',[r.setup.points,r.members,k.offsets,r.setup.hub,doc.design.g.headAngle,shop.jig],[
     r.name+' · BB origin at full extension. Record measured centers from a physical mock-up.',
     'Top-out spacing '+fmt(r.setup.hub,2)+' mm · check both pivot planes and the actual axle carrier.'])
   for(const p of h.rockers)inspect('plate.'+p.key,'Check '+p.key+' plate pair',[p],[
     'Two matching plates · envelope '+plateStock(p)+' mm each. Check face labels and pocket directions.',
     'Measure '+p.ties.map(t=>t.ends+' '+fmt(t.length,2)).join(', ')+' mm. Check '+fmt(p.gap,2)+' mm between plates.',
     ...p.window?['Through opening R'+fmt(p.window.radius,2)+' mm. Check the rim and the remaining web at each bore on both plates.']:[],
     'Record actual bores, floors and axial clearance on both sides. Confirm bearing retention and fits separately.'],plateIssues(p).join(' '))
   inspect('stack','Check mounts & bearings',[h.eyes,h.pivots,mounts,r.stroke],[
     modelName(k)+' · '+fmt(r.eye,2)+' × '+fmt(r.stroke,2)+' mm. Verify the body, mounts and spacers.',
     ...h.shockFit?[fitStatus(h.shockFit)||'Confirm the actual shock, envelope and travel on the mock-up.']:[],
     h.bearings+' bearings · '+bearingList(h.pivots)+'. Check actual shoulders and engagement.'],h.holds.filter(s=>!/^([A-Z]{2}) (Drive|Non-drive) · /.test(s)).join(' ').slice(0,4096))
   const blocked=r.gaps.filter(q=>q.value<q.minimum)
   inspect('sweep','Verify physical sweep',[r.gaps,r.bike,r.travel,...hands.filter(o=>o.id.endsWith('.fit')).map(o=>o.hash)],[
     'Remove load and check the mock-up through full travel. Inspect both sides, steering, cranks, tire, saddle and hoses.',
     'Study minimum '+fmt(r.gaps[0]?.value,2)+' mm. Record the actual minimum and where it occurs.'],
     blocked.map(g=>g.check+' · '+g.side+' '+fmt(g.value,2)+' mm, needs '+fmt(g.minimum,1)+' mm.').join(' ').slice(0,4096))
   inspect('review','Record independent review',[r.warnings,r.setup.ring,r.setup.pitch,a.chain,a.cog,a.hub,a.brake,a.sag,a.center,a.cgX,a.cgHeight,a.reference,a.fork,a.spring,a.rate,a.preload,a.curve,a.idlerTeeth,a.under],[
     'Record checks of load paths, fasteners, stops and independent geometry. Confirm each moving part independently before assembly.'])
 }
 return {ops,diagrams}
}
export async function prepareJob(ctx:Batch,method:Method){
 const arms=ctx.motion?.armTubes??[]
 method=movingMethod(method,arms)
 const pack={...packDefault,byTube:true,passes:true,weights:true,slayer:method.paired,
    ...arms.length?{movingFull:true,movingMarks:true,movingWraps:true,movingGuides:!!method.armKit}:{}}
 const {ops,diagrams}=jobSteps(ctx,method)
 const sheets=makePacket({...ctx,orders:method.orders,armFirst:arms.length?method.armFirst??{}:undefined,pairedJob:method.paired},{kind:'Pack',pack} as Layout)
 const proof=await packetProof(sheets,ctx.doc,'All tubes',packetLayout(pack,ctx.print))
 const hardware=inventoryItems(ctx.s).filter(i=>!i.key.startsWith('tube.')).map(i=>({slot:i.key,...partKey(ctx.doc,i.key)}))
 const signature=stamp([ops.map(o=>o.hash),hardware,proof.record.id,method])
 const setup:Edition={...method,key:uid(),at:new Date().toISOString(),signature,shop:ctx.shop,print:ctx.print,ops,record:proof.record,hardware}
 return {setup,diagrams,proof}
}
export type Preparation=Awaited<ReturnType<typeof prepareJob>>
