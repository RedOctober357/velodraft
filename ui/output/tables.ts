import {hasArch,forkArchSide} from '../forkParts'
import {Batch} from '../print/book'
import {referenceStops,rearSlice,stationMax,pairs} from '../rear'
import {face,loadName} from '../mountModel'
import {profile,activeIds,shopName,shortName} from '../types'
import {buildSpec} from '../print/spec'
import {hardware,condition} from '../print/gaps'
import {fixture} from '../jig'
import {forkAxes,readings,kindNames} from '../fork/drawing'
import {forkReference} from '../fork/marks'
import {tubeLengths,armLengths} from '../lengths'
import {roughLength,commonCrop,stateName} from '../stockFit'
import {endNames,checkProfile} from '../stock'
import {hasCutter,filePeaks,sawNote,dieInfo,ang,wrap,passName,markDescription,blankAlert,extension,tiltWords,receiverOffset,materialToAxis,stripeWord,doubleWord,turnWords} from '../shop'
import {clock,fmt} from '../math'
import {strToU8,zipSync} from 'fflate'

import {csv,Cell,DataTable} from './csv'
import {boardTable} from '../linkage/board'
import {shockTable} from '../linkage/shockPrint'
import {bearingTable,rockerTable,windowTable,axleTable} from '../linkage/plateExchange'
import {motionCsv} from '../linkage/compare'
import {nodeName,xyz as atCenter} from '../linkage/model'
export {csv,type DataTable} from './csv'
export const tableTitles={
 geometry:'Frame dimensions',points:'Joint coordinates',spec:'Components',weights:'Estimated weight',clearance:'Stay clearance',rear:'Rear sections',mounts:'Bottle & cargo bosses',routes:'Cable fittings',reliefs:'Stay reliefs',stock:'Tube cut list',
 bends:'Bender records',mill:'Notching setups',fixture:'Fixture settings',checks:'Review items'
}
import {memberTable} from '../linkage/memberExchange'
export type TableName=keyof typeof tableTitles|'fork'|'board'|'bearings'|'rockers'|'openings'|'shock'|'axles'|'moving'
export const titlesFor=(ctx:Batch)=>({...tableTitles,...ctx.doc.design.forkBuild?{fork:'Fork layout'}:{},
  ...ctx.doc.design.linkage?.hardware.members?{moving:'Moving arms'}:{},...ctx.doc.design.linkage?.hardware.shockFit?{shock:'Shock fit'}:{},...ctx.s.motion?{bearings:'Pivot bearings',board:'Pivot board'}:{},...ctx.s.motion?.rockers?.length?{rockers:'Rocker plates'}:{},
  ...ctx.s.motion?.rockers?.some(p=>p.holes.some(h=>h.axle))?{axles:'Axles and shims'}:{},
  ...ctx.s.motion?.rockers?.some(p=>p.window)?{openings:'Rocker openings'}:{}})
const dimensions:[string,string,string?][]=[
 ['reach','Reach'],['stack','Stack'],['headAngle','Head angle','deg'],['headLength','Head tube length'],
 ['seatAngle','Seat angle','deg'],['seatCT','Seat tube C-T'],['seatCC','Seat tube C-C'],['topLength','Effective top tube'],
 ['actualTop','Actual top tube'],['frontCenter','Front-center'],['chainstay','Chainstay'],['chainX','Horizontal rear-center'],
 ['wheelbase','Wheelbase'],['bbHeight','BB height'],['drop','BB drop'],['standover','Standover'],['trail','Geometric trail'],
 ['forkAC','Fork axle to crown'],['barX','Bar X'],['barY','Bar Y'],['saddleHeight','Saddle height'],['saddleDrop','Saddle drop'],
 ['seatTireGap','Rear tire to seat tube'],['bbTireGap','Rear tire to BB shell'],['csGap','Drive chainstay gap'],['csLGap','Non-drive chainstay gap'],
 ['ssGap','Drive seatstay gap'],['ssLGap','Non-drive seatstay gap'],['ringGap','Chainring gap'],['crankGap','Crank gap'],
 ['frontGap','Front wheel gap'],['toeClearance','Toe gap'],['frameMass','Estimated tube mass','g'],
 ['bareFrameMass','Estimated bare frame','g'],['componentMass','Estimated components','g'],['completeBikeMass','Estimated complete bike','g']
]
export function tableData(b:Batch,name:TableName):DataTable{
 const {doc,s,shop}=b,ids=activeIds(doc.design,s),{g}=doc.design
 const table=(columns:string[],rows:Cell[][])=>({title:titlesFor(b)[name]!,columns:['Design','Revision',...columns],rows:rows.map(a=>[doc.name,doc.revision,...a])})
 if(name==='board'){
   if(!b.motion)throw Error('Wait for the suspension study to finish.')
   return boardTable(b.motion)
 }
 if(name==='bearings')return bearingTable(b)
 if(name==='shock'){
   if(!b.motion?.hardware.shockFit)throw Error('Choose a shock projection and wait for the suspension study.')
   return shockTable(b,b.motion)
 }
 if(name==='moving')return memberTable(b,b.motion)
 if(name==='axles')return b.motion?axleTable(b,b.motion):table([],[])
 if(name==='openings')return b.motion?windowTable(b,b.motion):table([],[])
 if(name==='rockers')return b.motion?rockerTable(b,b.motion):table([],[])
 if(name==='fork'){
   const f=doc.design.forkBuild
   if(!f)throw Error('Create a fork build to export its layout.')
   const {coords}=forkAxes(b),{j,length,offset}=readings(b,b.shop),{p,m}=s,rows:Cell[][]=[]
   const entry=(label:string,n:Cell,note='',unit='mm')=>rows.push(['Dimension',label,n,unit,null,null,null,note])
   const point=(id:string,label:string,q:typeof p.front,note='')=>{
     const v=coords(q)
     rows.push([id,label,null,'mm',v.y,v.x,v.z,note])
   }
   entry('Style',kindNames[f.kind],'Race seat origin. Drive is rider right.','')
   for(const [label,n] of [['Parallel length',m.forkAxial],['Direct axle to crown',m.forkAC],['Offset',g.rake],['Hub width',g.frontHub],['Axle diameter',g.frontAxle],
     ['Crown race diameter',g.crownRace],['Steerer cut',m.steererCut],['Steerer above race',m.steererAboveRace],['Blade centers at A',m.forkSeatSpan],['Shoulder centers',f.span],['Tire gap estimate',m.forkTireGap]] as const)entry(label,n)
   for(const [key,label] of Object.entries({forkLegSide:'Main blade inclination in side view',forkLegSplay:'Main blade outward splay',forkSteererAngle:'Included angle at steerer'}))if(Number.isFinite(m[key]))entry(label,m[key],'','deg')
   if(Number.isFinite(m.forkJointStraight))entry('Upper straight after cuts',m.forkJointStraight)
   entry('Estimated fork mass',m.forkBuildMass,'Includes entered hardware','g')
   entry('Jig length reading',length,j.checked?j.reference+' target plus local zero':'Check jig zero')
   entry('Jig offset reading',offset,j.checked?'Offset plus local zero':'Check jig zero')
   point('Fork','Axle',p.front);point('Fork','Crown race',p.crown)
   for(const id of ids.filter(i=>i.startsWith('f'))){
     const t=s.tubes[id],name=shopName(id),end=endNames(b,id)
     const marks=(e:'A'|'B')=>{
       if(id==='fs')return ''
       const r=forkReference(b,id,e)
       return 'Single '+r.label+' / pair '+r.paired
     }
     point(name,'A / '+end[0],t.a,marks('A'))
     for(const [i,bend] of t.bends.entries()){
       for(const k of ['start','corner','end'] as const)point(name,'Bend '+(i+1)+' / '+k,bend[k],'From A. CLR '+bend.radius+' mm')
     }
     if(id.startsWith('fb')&&f.kind==='socket')point(name,'Mouth',p[id+'Mouth'])
     point(name,'B / '+end[1],t.b,marks('B'))
   }
   for(const i of s.issues.filter(i=>i.area==='fork'||ids.includes(i.area)&&i.area.startsWith('f')))rows.push(['Check',i.area,null,'',null,null,null,(i.level==='error'?'HOLD / ':'Review / ')+i.text])
   return table(['Group','Name','Value','Unit','Below race mm','Forward mm','Drive mm','Reference'],rows)
 }
 if(name==='weights'){
   const w=s.weights
   return table(['Type','Group','Item','Key','Weight g','Weight kg','Weight lb','Basis','Automatic g','Details'],[
    ...w.items.map(r=>[r.frame&&w.weighedFrame?'Excluded':'Item',r.group,r.label,r.key,r.grams,r.grams/1000,r.grams/453.59237,r.entered?'Entered':r.basis,r.auto,r.note]),
    ['Subtotal','Frame','Bare frame','frame',w.frame,w.frame/1000,w.frame/453.59237,w.weighedFrame?'Entered':'Sum',w.calculatedFrame,'Includes dropouts, fittings, joining and finish'],
    ['Subtotal','Parts','Components','',w.parts,w.parts/1000,w.parts/453.59237,'Sum',null,w.loadout?.mode==='bike'?'Bike only. Excludes removable bags, carriers and contents.':w.loadout?.mode==='empty'?'Empty. Includes empty equipment and carriers. Excludes contents.':'Packed. Includes entered contents. Excludes rider and unweighed contents.'],
    ['Total','Bike','Complete bike','',w.complete,w.complete/1000,w.complete/453.59237,'Sum',null,'Bare frame plus components']
   ])
 }
 if(name==='reliefs')return table(['Relief','Stay','Face','Status','Measure from','Along edge mm','Position from A mm','Position from B mm','Projected from A mm','Projected from B mm','Station from A mm','Diameter mm','Flat chord mm','Depth mm','First from A mm','Last from A mm','Circle x from A mm','Circle toward drive mm','Notes'],s.reliefs.map((r,i)=>{
    const f=r.spec,m=r.mark
    return [i+1,shopName(f.tube),f.outside?'Outside':'Inside',!f.enabled?'Off':r.holds.length?'Hold':'Reference',f.fromB?'B':'A',f.offset,m?.edgeA,m?.edgeB,m?.run,m?.back,m?.station,r.diameter,r.width,f.depth,m?.first,m?.last,m?.center.x,m?.center.y,[...r.holds,...r.hints].join(' / ')]
 }))
 if(name==='routes')return table(['Fitting','Tube','Kind','Line','Status','From','Input convention','Offset mm','Envelope length mm','Width mm',
      'Along from A mm','Along from B mm','Side from A mm','Side from B mm','Tip A mm','Tip B mm','Local A CW deg','Local B CW deg','Blank A CW deg','Blank B CW deg',
      'Skin X mm','Skin Y mm','Skin Z mm','Wall mm','Seatpost stop mm','Wrap'],s.routes.map((r,i)=>{
    const f=r.spec,a=r.mark
    const status=!f.enabled?'OFF':r.holds.length?'HOLD / '+r.holds.join(' / '):'Review on frame'
    return [i+1,shopName(f.tube),f.kind,f.service,status,f.fromB?'B':'A',f.side?'Projected side':'Developed',f.offset,f.length,f.width,
      a?.a,a?.b,a?.sideA,a?.sideB,a?.tipA,a?.tipB,a?.clockA,a?.clockB,a?.blankA,a?.blankB,a?.skin.x,a?.skin.y,a?.skin.z,a?.wall,r.stop,
      !f.enabled?'':r.holds.length?'Hold':r.wrapIssue||'Band available']
 }))
 if(name==='geometry')return table(['Dimension','Value','Unit'],[
  ...dimensions.filter(([key])=>(g.bbPresent||!['bbTireGap','crankGap','ringGap','toeClearance'].includes(key))&&(key!=='frontGap'||g.downPresent)&&Number.isFinite(s.m[key])&&!(key.endsWith('Gap')&&s.m[key]===999)).map(([key,title,unit])=>[g.bbPresent?title:title.replace(/^BB /,'Datum '),s.m[key],unit??'mm']),
  ...s.motion?[['Shock eye',s.m.shockEye,'mm'],['Shock stroke',s.m.shockStroke,'mm'],['Rear wheel travel',s.m.rearTravel,'mm'],['Wheel travel at shock sag',s.m.rearSag,'mm'],['Mean leverage',s.m.averageLeverage,'ratio'],['Progression',s.m.progression,'%']]:[],
  ['Fork offset',g.rake,'mm'],...hasArch(g)?[['Fork arch',forkArchSide(g),'']]:[],[s.motion?'Fork sag':'Design sag',g.sag,'mm'],['Hub width',g.hubWidth,'mm'],
  ...g.bbPresent?[['BB width',g.bbWidth,'mm'],['Chainline'+(g.ring2||g.ring3?g.chainlineMid?' to midpoint':' to outer ring':''),g.chainLine,'mm']]:[
    ['Saddle above ground',s.p.saddle.y+s.m.bbHeight,'mm'],...g.footrestWidth?[['Footrest width',g.footrestWidth,'mm'],['Footrest length',g.footrestLength,'mm'],['Footrest depth',g.footrestDepth,'mm']]:[]
  ]
 ])
 if(name==='points'){
  const xyz=(key:string,p:{x:number,y:number,z:number})=>[key,p.x,p.y,p.z]
  return table(['Datum','X forward mm','Y up mm','Z drive mm'],[
    xyz(g.bbPresent?'bb':'datum',s.p.bb),...['rear','front','crown','stTop','htBottom','htTop','bar','hands','saddle',g.bbPresent?'pedal':'footContact'].map(k=>xyz(k,s.p[k])),
    ...Object.entries(s.motion?.unloaded.points||{}).map(([id,[x,y]])=>['Pivot '+id+' at extension',x,y,0]),
    ...ids.flatMap(id=>{
      const m=s.tubes[id],name=shopName(id)
      return [xyz(name+' A',m.a),xyz(name+' B',m.b),...m.form_ok?m.bends.flatMap((a,i)=>[xyz(name+' bend '+(i+1)+' start',a.start),xyz(name+' bend '+(i+1)+' finish',a.end)]):[]]
    })
   ])
 }
 if(name==='spec')return table(['Component','Selection','Layout dimensions (mm unless noted)'],buildSpec(b).map(p=>[p.part,p.name,p.detail]))
 if(name==='mounts')return table(['Row','Mark','Tube','Face','From A mm','From B mm','X skin mm','Y skin mm','Z skin mm','Wall mm','Boss OD mm','Projection mm','Pitch mm','Stop from seat lip mm','Envelope gap mm','Nearest','Holds','Load','Base','Shift toward B mm','Top toward','Bottom to boss mm','Cage lift mm','Removal mm','Load incl. mount g per row','Packed contents g per row'],s.mounts.flatMap((p,i)=>{
   if(!p.spec.enabled||p.spec.mockup)return []
   const q=p.spec
   return Array.from({length:q.count},(_,j)=>{
      const k=p.marks.find(x=>x.number===j+1)
      return [i+1,j+1,shopName(q.tube),face(q,p),k?.a,k?.b,k?.skin.x,k?.skin.y,k?.skin.z,k?.wall,q.diameter,q.height,q.count>1?q.pitch:null,p.stop,p.gap,p.nearest,p.holds.join(' '),q.cargo?loadName(q):'',q.cargo?(q.rail?'B-RAD '+q.rail:'Direct'):'',q.cargo?(q.slide??0):null,q.cargo?(q.reverse?'A':'B'):'',q.cargo?q.base:null,q.cargo?q.lift:null,q.cargo?q.extract:null,!j&&q.cargo?p.loadGrams:null,!j&&q.cargo?(q.contentsGrams??0):null]
   })
 }))
 if(name==='rear'&&s.motion)return {...table(['Link','Part','Side','Class','Start X','Start Y','Start Z','End X','End Y','End Z','Center length mm','Envelope radius mm'],s.motion.unloaded.bars.map(q=>[q.code,q.part,q.side,q.class,q.start.x,q.start.y,q.start.z,q.end.x,q.end.y,q.end.z,q.length,q.radius])),title:'Linkage segments'}
 if(name==='clearance'&&s.motion)return {...table(['Pair','Side','Detail','Status','Gap mm','Target mm','Shock mm','Fork mm','Vertical travel mm','Point 1 X','Point 1 Y','Point 1 Z','Point 2 X','Point 2 Y','Point 2 Z'],(b.motion?.gaps||[]).map(q=>[q.check,q.side,q.detail,q.status,q.value,q.minimum,q.compression,q.fork,q.travel,q.start.x,q.start.y,q.start.z,q.end.x,q.end.y,q.end.z])),title:'Suspension sweep'}
 if(name==='rear'){
    const rows:Cell[][]=[],max=stationMax(b)
    for(const pair of pairs){
       const stops=referenceStops(b,pair)
       const refs=new Map<number,string[]>()
       for(let x=0;x<=max&&x<5000;x+=10)refs.set(x,[])
       for(const [label,x] of stops){
         const delta=[...refs.keys()].find(t=>Math.abs(t-x)<.0001)
         const pos=delta??x
         refs.set(pos,[...(refs.get(pos)||[]),label])
       }
       for(const [x,labels] of [...refs].sort(([a],[b])=>a-b)){
         const r=rearSlice(b,x,pair),sides=[r.left,r.right].flatMap(t=>{
            const c=t.valid&&t.centers.length===1?t.centers[0]:undefined
            return [c?.d,c?.p.x,c?.p.y,t.valid?t.lo:null,t.valid?t.hi:null]
         })
         rows.push([pair.toUpperCase(),x,labels.join(' / '),r.inside,r.span,r.outside,r.middle,...sides,(!s.tubes[pair].form_ok||!s.tubes[pair+'L'].form_ok)?'Hold':''])
       }
    }
    return table(['Pair','Forward of axle mm','Reference','Inside span mm','Axis span mm','Outside span mm','Window midpoint Z mm',...['Left','Drive'].flatMap(side=>['along stay from A mm','axis Z mm','axis Y from BB mm','min Z mm','max Z mm'].map(label=>side+' '+label)),'Shape status'],rows)
 }
 if(name==='clearance')return table(['Stay','Against','Status','Gap mm','Target mm','Station from A mm','X mm','Y mm','Z mm','Inboard face Z mm','Inner radius mm','Outer radius mm','Arm basis','Arm radius / inner distance mm'],s.gaps.map(c=>[shopName(c.id),hardware(b,c),condition(b,c),c.valid?c.gap:null,g.minGap,c.valid?c.station:null,c.valid?c.center.x:null,c.valid?c.center.y:null,c.valid?c.center.z:null,c.kind==='tire'?null:c.face,c.low,c.high,c.origin||'',c.outline?.map(p=>p.join('/')).join(' | ')||'']))
 if(name==='stock'){
   return table(['Tube','A','B','Material','Stock ID','A height mm','A width mm','B height mm','B width mm','A wall mm','Center wall mm','B wall mm','Chord mm','Developed mm','A trim mm','B trim mm','Tip length mm','Usable mm','Crop A mm','Crop B mm','Estimated mass g','Review','Blank with allowances mm','Feed end','Lead mm','Tail allowance mm','A tip from A edge mm','B tip from B edge mm','A tip vs joint','B tip vs joint','Stock placement','Material before A blank mm','Material after B blank mm','Min A crop mm','Max A crop mm','Proposed A crop mm','Requested full butt mm','A full butt retained mm','B full butt retained mm','Rough cut mm','Miter to miter or root to end mm','A cut depth mm','B cut depth mm','End reference','Sections from usable A (mm · shape H x W R)','Drawing zero','Drawing reference','Drawing page','Basis'],
   [...ids.map(id=>{
    const m=s.tubes[id],t=profile(doc.design,id),a=m.stock_plan,valid=m.form_ok&&m.pattern_ok&&m.blank>0
    const dims=tubeLengths(b,id,b.runs[id])
    const sc=b.runs[id],ready=valid&&sc&&!sc.error&&!sc.provisional
    const pos=ready?sc.placement:null,bounds=commonCrop(b.runs,id,doc.design.g.asymmetric)
    const where=(n:number)=>!valid?'':Math.abs(n)<1e-7?'At joint':n>0?'Inside':'Past'
    return [shopName(id),...endNames(b,id),t.material,t.spec,t.h,t.w,t.h2,t.w2,t.la?t.wa:t.wall,t.wall,t.lb?t.wb:t.wall,m.chord,
     m.form_ok?m.length:null,valid?m.trim_a:null,valid?m.trim_b:null,valid?m.blank:null,t.stock>0?a.usable:null,
     valid&&t.stock>0?a.crop_a:null,valid&&t.stock>0?a.crop_b:null,m.form_ok?m.mass:null,[checkProfile(t,m),sc&&blankAlert(sc),ready&&extension(sc)?'Extended to tip · '+extension(sc)+' mm':''].filter(Boolean).join(' / '),
     ready?sc.total:null,ready&&!['bb','ht'].includes(id)?sc.from:null,ready?sc.lead:null,ready?sc.extra:null,
     ready?sc.tipAFromEdge:null,ready?sc.tipBFromEdge:null,where(m.trim_a),where(m.trim_b),
     pos?pos.balance!=null&&!bounds?'Check pair':stateName(pos):null,t.stock?pos?.roughA:null,t.stock?pos?.roughB:null,bounds?.lo,bounds?.hi,bounds?.balance,
     pos?.margin,t.stock?pos?.retainedA:null,t.stock?pos?.retainedB:null,ready?roughLength(sc):null,dims.count?dims.span:null,dims.a,dims.b,dims.datum?'Joint datum':dims.fixed?'Shell':dims.count===1?'Root to end':'Root to root',
     t.sections?.map(q=>[q.at,q.shape,q.h+' x '+q.w,q.radius==null?'':'R'+q.radius].filter(x=>x!=='').join(' ')).join(' | '),t.sectionRef?.from,t.sectionRef?.source,t.sectionRef?.page,t.sectionRef?.edited?'edited':t.sectionRef?.basis]
   }),...(s.motion?.armTubes??[]).map(m=>{
     const d=armLengths(m),where=(n:number|null)=>n==null?'':Math.abs(n)<1e-7?'At joint':n>0?'Inside':'Past'
     return [d.name,...d.ends,m.material,m.spec??'',m.od,m.od,m.od,m.od,m.wall,m.wall,m.wall,m.chord,m.developed,
      d.trimA,d.trimB,d.tips,null,null,null,m.grams,d.warning||'Mock-up',d.rough==null?null:m.blank,m.code[0],m.lead,m.tail,
      d.trimA==null?null:m.lead+d.trimA,d.trimB==null?null:m.tail+d.trimB,where(d.trimA),where(d.trimB),
      null,null,null,null,null,null,null,null,null,d.rough,d.span,d.a,d.b,'Root to root · '+m.code,'','Raw '+m.code[0],'','','Moving arm']
   })])
 }
 if(name==='bends'){
   const rows:Cell[][]=[]
   for(const id of ids){
    const sc=b.runs[id],t=profile(doc.design,id)
    if(!s.tubes[id].bends.length)continue
    if(!sc||sc.error){rows.push([shopName(id),sc?.error||'Missing schedule',...Array(19).fill(null)]);continue}
    for(const r of sc.rows){
     const d=dieInfo(shop,t,r,b.s.tubes[id],sc)
     rows.push([shopName(id),[blankAlert(sc),d.warn||d.review,extension(sc)?'Extended to tip · '+extension(sc)+' mm':''].filter(Boolean).join(' / '),markDescription(sc),r.i,r.feed,r.mark,r.finish,r.arc,r.radius,r.turn,wrap(r.clock),d.rotation,d.die?.name,d.warn?null:d.pointer,d.warn?null:d.adjusted,sc.provisional?null:sc.total,sc.remaining,shop.dieClock,r.blankClock,d.stripeClock,sc.farEndRoll])
    }
   }
   return table(['Tube','Review','Feed direction','Bend','Straight mm','Mark mm','Finish mm','Arc mm','CLR mm','Target deg','Bend plane deg','Turn stock looking from feed end','Die','Pointer mm','Set angle deg','Stock with allowances mm','Tail mm','Die center deg CW','Bend direction from flat stripe deg CW','Stripe from 12 after turn deg CW','Single mark from carried stripe with far end nearest viewer deg CW'],rows)
 }
 if(name==='mill'){
   const columns=['Tube','Cut end on left','Review','Pass','Receiver OD mm','Included deg','Off square deg','Free end on right','Single stripe face','Single clock viewed into cut','Single deg CW','Double stripe face','Double clock viewed into cut','Double deg CW','Cutter offset','Along tube','Hole saw mm','Contact min mm','Contact max mm','Edge midpoint mm','Taper axis setback included mm','Estimated filing along tube mm','Peak filing clock','Notes']
   const rows:Cell[][]=[]
   for(const p of b.pats){
    if(!ids.includes(p.id))continue
    if(p.issue){rows.push([shopName(p.id),p.end,'HOLD / '+p.issue,...Array(columns.length-3).fill(null)]);continue}
    p.setups.forEach((a,i)=>{
      if(!hasCutter(p,a)){
        const taper=a.holeSaw?.kind==='taper'?a.holeSaw:null
        rows.push([shopName(p.id),p.end,'Profile cut only',passName(p,i),...Array(13).fill(null),
          taper?.min,taper?.max,p.trial?.midpoint,null,null,null,sawNote(p,a)])
        return
      }
      rows.push([shopName(p.id),p.end,p.approximation?'Verify shaped section':'',passName(p,i),
       a.shaped?'Profile cut':a.diameter,Math.abs(a.angle),Math.abs(a.tilt),tiltWords(a),p.id.startsWith('f')?forkReference(b,p.id,p.end).label:stripeWord(p.id),
       clock(a.stripe),wrap(a.stripe),p.id.startsWith('f')?forkReference(b,p.id,p.end).paired:doubleWord(p.id),clock(a.drive),wrap(a.drive),receiverOffset(a),materialToAxis(p,a),
       a.holeSaw?.kind==='exact'?a.holeSaw.diameter:p.trial?.diameter,a.holeSaw?.kind==='taper'?a.holeSaw.min:null,
       a.holeSaw?.kind==='taper'?a.holeSaw.max:null,p.trial?.midpoint,p.trial?.diameter?p.trial.backoff:null,
       p.trial?.diameter?p.trial.maxFile:null,p.trial?.diameter?filePeaks(p.trial.fileClock):null,sawNote(p,a)])
    })
   }
   return table(columns,rows)
 }
 if(name==='fixture'){
  const f=fixture(b,shop)
  return table(['Head reference','Head datum','Step','Setting','Nominal','Nominal direction','Correction','Positive correction toward','Reading','Direction','Unit','Orientation','Profile','Scale minimum signed','Scale maximum signed','Check','System','Axes','Along steerer','Across steerer',...g.bbPresent?[]:['Frame origin','Locator check']],
   f.rows.map(a=>[f.jigWord,shop.jig.face,a.code,a.title,Math.abs(a.ref),a.rawDir,a.adjust,a.positive,Math.abs(a.read),a.dir,a.unit,f.orientation,f.j.name,f.j.range?.[a.key]?.lo,f.j.range?.[a.key]?.hi,a.warning,f.style.name,f.axes,f.j.extension||0,f.j.normal||0,...g.bbPresent?[]:[f.zero,'Confirm a separate locator']]))
 }
 return table(['Status','Area','Description'],[
   ...s.issues.map(a=>[a.level,a.area,a.text]),
   ...doc.sourceWarnings.map(w=>['Import','Source',w]),
   ...b.pats.filter(p=>p.issue||p.approximation).map(p=>[p.issue?'HOLD':'Review',shopName(p.id)+' '+p.end,p.issue||'Verify the shaped joint.']),
   ...ids.flatMap(k=>{
    const flag=checkProfile(profile(doc.design,k),s.tubes[k])
    return flag?[['Review',shopName(k),flag+' / Check stock, bends and contours before use.']]:[]
   })
 ])
}
export function csvSet(b:Batch){
 const files:Record<string,Uint8Array>={}
 for(const name of Object.keys(titlesFor(b)) as TableName[])files[name+'.csv']=strToU8(csv(tableData(b,name)))
 if(b.doc.design.linkage){
   if(!b.motion)throw Error('Wait for the suspension study to finish.')
   const r=b.motion,a=b.doc.design.linkage,jig=fixture(b,b.shop)
   files['pivots.csv']=strToU8(csv({title:'Full extension',columns:['Design','Revision','ID','Joint','Body','Bike X mm','Bike Y mm',jig.vertical?'Head vertical X mm':'Level jig X mm',jig.vertical?'Head vertical Y mm':'Level jig Y mm','Origin','Axes','Scale offsets','Locked'],
    rows:r.nodes.map(({id,body})=>{
     const q=r.setup.points[id],p=jig.proj(atCenter(q))
     return [b.doc.name,b.doc.revision,id,nodeName(a,id),body,...q,p.x,p.y,'BB at full extension','X forward Y up','None',a.locks.includes(id)?'Yes':'No']
    })},10))
   files['curves.csv']=strToU8(motionCsv({a,r,scene:b}))
 }
 return zipSync(files,{level:5})
}

