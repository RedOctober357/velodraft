import {bagCount} from '../bagModel'
import {Doc,G,V,Prefs,Scene,Pattern,Schedule,Tube,activeIds,tubeLabel,shortName,profile} from '../types'
import {fmt,compact,pt,clamp,mid,signed,cos,sin,angle,off,rot,dist,mul,sub,add,xy} from '../math'
import {PrintCtx,Sheet,C,head,foot,gauge,note,table,pageMargin,newSheet,Box} from './draft'
import {block,cardRow} from './frame'
import {fitting,modelName} from '../linkage/fit'
import {customTitle} from '../customParts'
import {selectedPart,Family,titles,cogList,gearData,rings} from '../partData'
import {seatCollar} from '../seatCollar'
import {weightText} from '../weightData'
import {controlName} from '../driveParts'
import {forkFinish,forkArchSide,hasArch} from '../forkParts'
import {bearingGroups,bdims,partName} from '../linkage/plates'
import {checks} from '../fitMath'
import {hardwareLabel,installedPart,nameOf} from '../rearPartsData'
export type SpecEntry={part:string,name:string,detail:string}
export function buildSpec(ctx:Scene){
 const {doc,s}=ctx,{g,tubes}=doc.design,m=s.m,legacy=doc.hardware.installed||{}
 const label=(k:Family,match='',fallback='Custom')=>customTitle(doc,k)||legacy[match]|| (selectedPart(doc,k).part?selectedPart(doc,k).label:fallback)
 const c=(n:number)=>compact(n)
 const wheel=(end:'front'|'rear')=>`${c(g[`${end}Tire`])}–${c(g[`${end}Bsd`])} · OD ${c(g[`${end}Dia`])} · inner ${c(g[`${end}RimWidth`])}`
 const rows:SpecEntry[]=[]
 const push=(part:string,name:string,detail:string)=>rows.push({part,name,detail})
 push('Front wheel',label('front','WHEELS'),wheel('front'))
 push('Rear wheel',label('rear','WHEELS'),wheel('rear'))
 push('Hubs',[customTitle(doc,'frontHub'),customTitle(doc,'rearHub')].filter(Boolean).join(' / ')||label('hub'),`F ${c(g.frontAxle)} × ${c(g.frontHub)}   /   R ${c(g.rearAxle)} × ${c(g.hubWidth)}`)
 push('Dropouts',hardwareLabel(doc)||label('hanger','REARDROPOUTS',g.hanger),`${g.dropoutType} · ${g.hanger} · thread pitch ${c(g.axleThread)}`)
 if(doc.design.linkage){
   const a=doc.design.linkage,k=a.hardware
   push('Suspension',a.layout+' · '+fmt(m.rearTravel)+' mm rear',fmt(a.sag)+'% shock sag · '+fmt(m.averageLeverage,3)+' mean leverage')
   push('Shock',modelName(k),fmt(m.shockEye)+' x '+fmt(a.stroke)+' · '+(fitting(k)?'Trunnion at '+(k.bodyAtF?'F':'E'):'Through-bolt')+' · '+fmt(k.widthE)+' / '+fmt(k.widthF)+' wide')
   const joints=s.motion?.unloaded.joints||[],families=bearingGroups(joints)
   const summary=families.map(v=>v.count+' × '+(v.joint.code?partName(v.joint):bdims(v.joint.bearing)+' mm')).join(' · ')
   push('Pivots',joints.reduce((n,j)=>n+j.count,0)+' bearings · '+joints.length+' pivots',summary.length<49?summary:families.length+' sizes · see suspension sheet for each pivot')
   const plates=s.motion?.rockers||[]
   if(plates.length)push('Rockers',2*plates.length+' plates · '+c(k.rocker)+' mm',plates.map(p=>p.key+' gap '+c(p.gap)+' mm').join('  /  '))
 }
 push('Fork',doc.design.forkBuild?'Custom '+(doc.design.forkBuild.kind==='socket'?'socket crown':doc.design.forkBuild.kind):label('fork','FORK'),`A–C ${fmt(m.forkAC)} · axial ${fmt(m.forkAxial)} · offset ${c(g.rake)} · ${g.forkType==='suspension'?c(g.travel)+' travel / '+c(g.sag)+' sag · '+forkFinish(g)+(hasArch(g)?' · '+forkArchSide(g)+' arch':' · inverted'):'rigid'}`)
 push('Headset',label('headset','HEADSET',g.headset),`Stacks ${c(g.upperStack)} / ${c(g.lowerStack)} · crown seat Ø${c(g.crownRace)}`)
 push('Stem',label('stem','STEM'),g.stemReach>0?`Reach ${c(m.stemFitReach)} · stack ${c(m.stemFitStack)} · Ø${c(g.stemClamp)} · ${c(g.spacers)} spacers`:`${c(g.stem)} × ${c(g.stemAngle)}° · clamp Ø${c(g.stemClamp)} · ${c(g.spacers)} spacers`)
 push('Handlebar',label('bar','HANDLEBAR',g.barStyle),g.barStyle==='drop'?`Width ${c(g.barWidth)} · reach ${c(g.barReach)} · drop ${c(g.barDrop)}`:`Width ${c(g.barWidth)} · rise ${c(g.barRise)} · ${c(g.barSweep)}° back / ${c(g.barUpsweep)}° up`)
 push('Seatpost',label('post','SEATPOST',g.postType),`Ø${c(g.postDia)} × ${c(g.postLength)} · ${g.postType==='dropper'?c(g.postTravel)+' travel / '+c(g.postShim)+' shim':c(g.postSetback)+' setback'}`)
 const band=seatCollar(ctx)
 if(band.h>0)push('Seat collar',band.undersized?'Check OD · estimated':customTitle(doc,'clamp')||(g.seatCollarDia?'Custom':'Estimated OD'),`Outer Ø${c(band.diameter)} · depth ${c(band.depth)} · lip ${c(band.lip)}`)
 push('Saddle',label('saddle','SADDLE'),`${c(g.saddleLength)} × ${c(g.saddleWidth)} · depth ${c(g.saddleDepth)} · tilt ${c(g.saddleTilt)}°`)
 if(g.bbPresent){
   push('BB shell',label('shell','',g.bbStandard),`Width ${c(g.bbWidth)} · OD ${c(tubes.bb.h)} · wall ${c(tubes.bb.wall)}`)
   push('Cranks',label('crank','CRANKS',g.crankMount),`${c(g.crank)} · Q ${c(g.qFactor)} · spindle Ø${c(g.spindle)}${g.crankBolts>0?` · ${c(g.crankBolts)} bolt`:''}`)
   push('Rings',g.crankMount,`${rings(g).map(n=>c(n)+'T').join(' / ')} · ${rings(g).length>1?(g.chainlineMid?'mid':'outer'):'line'} ${c(g.chainLine)} · offset ${c(g.ringOffset)}`)
   push('Gearing',label('gearing','SPROCKETS',g.drive),`${g.cassette.split(',').join('–')}`)
   push('Driver',g.freehub,`${g.drive==='derailleur'?g.derailleur+' · ':''}Chain pitch ${c(g.chainPitch)}`)
   if(g.drive==='derailleur')push('Shifting',g.mechModel||'Custom',`${controlName(g)} · ${m.shiftFittings||0} active shift fittings${g.shiftControl==='wireless'&&m.shiftFittings?' · review guides':''}`)
   push('Pedals',legacy.PEDALS||'Custom',`Width ${c(g.pedalWidth)} · stack ${c(g.pedalStack)} · ${c(g.pedalHoles)} crank hole${g.pedalHoles===1?'':'s'}`)
 }
 if(!g.bbPresent&&g.footrestWidth>0)push('Footrest','Layout only',`W ${c(g.footrestWidth)} × L ${c(g.footrestLength)} × D ${c(g.footrestDepth)} · top ${c(m.bbHeight)} above ground`)
 const features=s.routes.filter(p=>p.spec.enabled)
 if(features.length)push('Fittings',`${features.length} active`,['boss','guide','port'].map(k=>k+' × '+features.filter(p=>p.spec.kind===k).length).join('   /   '))
 const ends=(['front','rear'] as const).filter(end=>g[`${end}Rotor`]>0)
 const discs=(mount=false)=>ends.map(e=>(e==='front'?'F ':'R ')+(mount?g[`${e}RotorMount`]:c(g[`${e}Rotor`])+' '+g[`${e}BrakeMount`])).join(' · ')
 push('Brakes',label('brake','',g.brakes),g.brakes==='disc'?discs()||'None fitted':g.brakes)
 if(g.brakes==='disc'&&ends.length)push('Rotor mounts',discs(true),`Thickness ${c(g.rotorThick)} · lateral offset ${c(g.rotorOffset)}`)
 const yoke=installedPart(doc,'yoke')
 if(g.yoke)push('Yoke',yoke?nameOf(yoke):'Custom',g.yokeSplit?'Independent sides':'Shared layout')
 const bags=(s.bags??[]).filter(p=>p.spec.enabled)
 if(bags.length){
   const volume=bags.reduce((n,p)=>n+p.liters,0)
   const grams=bags.reduce((n,p)=>n+(p.totalGrams??(p.spec.grams||p.fabricGrams||0)*bagCount(p.spec)),0)
   const count=bags.reduce((n,p)=>n+bagCount(p.spec),0)
   push('Bags',count+' in layout · '+c(volume)+' L envelope',(grams?c(grams)+' g empty':'Unweighed')+' · '+bags.filter(p=>p.warnings.length).length+' to review')
 }
 const rowsOn=s.mounts.filter(m=>m.spec.enabled&&!m.spec.mockup)
 if(rowsOn.length){
    const bottles=rowsOn.filter(m=>m.spec.cargo&&(!m.spec.load||m.spec.load==='bottle')).length
    const goods=rowsOn.filter(m=>m.spec.cargo).length-bottles
    const centres=rowsOn.reduce((n,p)=>n+p.spec.count,0)
    const pitches=[...new Set(rowsOn.filter(m=>m.spec.count>1).map(m=>c(m.spec.pitch)))]
    push('Bottle bosses',centres+' bosses · '+bottles+' bottles'+(goods?' · '+goods+' cargo':''),(pitches.length&&pitches.length<4?'Pitch '+pitches.join(' / ')+' · ':'')+rowsOn.length+' rows · See placement sheets')
 }
 if(g.frontRack||g.rearRack)push('Racks','Platform lengths',`${g.frontRack?'Front '+c(g.frontRackLength)+'  ':''}${g.rearRack?'Rear '+c(g.rearRackLength):''}`)
 if(g.fenders)push('Fenders','Gap to tire',`Front ${c(g.frontFenderGap)} · rear ${c(g.rearFenderGap)}`)
 return rows
}
export function buildSheet(ctx:PrintCtx){
 const q=newSheet(ctx,'Build specification'),rows=buildSpec(ctx)
 const {doc,s}=ctx,{g}=doc.design,m=s.m,k=doc.style,l=pageMargin(ctx),r=q.w-l,w=r-l
 const y=head(q,ctx,'Build specification','Layout and build notes in mm   /   Edited presets use the installed values shown. Confirm components and availability.','Components')
 const h=Math.min(8.7,(q.h-l-55-y)/(rows.length+1))
 const at=table(q,l,y,w,[['Item',-30],['Selection',-66],['Layout dimensions',-84]],rows.map(n=>[n.part,n.name,n.detail]),{h,size:Math.min(3.1,h*.49)})
 const colors=[['Frame',k.frame],['Accent',k.accent],['Fork',k.fork],['Lettering',k.ink],['Sidewalls',k.sidewall],['Rim',k.rim]],cw=w/colors.length
 colors.forEach(([label,color],i)=>{
   const x=l+cw*i
   q.box(x+.3,at+4,cw-1.4,6,.15,C.line,color)
   q.text(x+.5,at+14.7,label,2.9,C.muted,'plain','start',cw-1.5)
   q.num(x+.5,at+19.6,color.toUpperCase(),3.1,C.ink,'start',cw-1.5)
 })
 const udh=g.hanger==='udh'||g.hanger==='full'
 const dims=udh?`Rear OLD ${compact(g.hubWidth)}. Frame only ${compact(m.bareFrameMin)}–${compact(m.bareFrameMax)}. D ${compact(g.nonDriveFace)}. Axle L1 ${compact(m.udhAxleL1)} nominal, L2 ${compact(m.udhAxleL2Min)} minimum.`:`Rear OLD ${compact(g.hubWidth)}. Front OLD ${compact(g.frontHub)}. Verify installed dropout geometry and axle fit.`
 note(q,{x:l,y:at+24,w,h:18.6},udh?'UDH frame reference · confirm manufacturer interfaces':'Assembly checks',[dims,g.bbPresent?'Verify shell, headset, tire clearance, rotor mounts, chainline and vendor limits against the parts on hand.':'Check the headset, tire gaps, brake mounts and saddle height. Verify ground clearance with the actual parts.'])
 foot(q,ctx,`Estimated weight   /   Bare frame  ${weightText(s.weights.frame)}   /   Complete bike  ${weightText(s.weights.complete)}${s.weights.held.length&&!s.weights.weighedFrame?'   /   Provisional':''}`)
 return q
}
export function wheelReport(ctx:PrintCtx){
 const {s,doc}=ctx,{m}=s,g=doc.design.g
 const q=newSheet(ctx,'Wheels and drive'),l=pageMargin(ctx),r=q.w-l,w=r-l
 const y=head(q,ctx,'Wheels & drive','Hub flange dimensions are measured from center. NDS is non-drive. Positive rim offset moves the spoke bed toward drive.','Wheel build   /   mm')
 const h=q.h-l-y-13
 const hh=Math.min(72,h*.33),cw=(w-4)/2
 ;(['front','rear'] as const).forEach((k,i)=>{
   const n=(field:string)=>g[k+field as keyof G] as number
   const c=(field:string)=>compact(n(field))
   const pattern=g[`${k}Pattern`]
   block(q,{x:l+(cw+4)*i,y,w:cw,h:hh},(i?'Rear':'Front')+'  /  '+c('Tire')+'–'+c('Bsd'),[
    ['Tire OD / width',c('Dia')+' / '+c('Tire')],['Inner width / depth',c('RimWidth')+' / '+c('Rim')],
    ['Axle × OLD',c('Axle')+' × '+compact(i?g.hubWidth:g.frontHub)],['ERD / bed offset',c('Erd')+' / '+c('RimOffset')],
    ['DS / NDS center',c('Fd')+' / '+c('Fn')],['DS / NDS PCD',c('Pd')+' / '+c('Pn')],
    ['Construction',pattern==='spokes'?c('Spokes')+' spokes':pattern],
    ['NDS / DS tension',pattern==='spokes'?fmt(m[k+'TensionRatio'])+'%':'—']
   ])
 })
 const lines:string[][]=[]
 for(const key of ['front','rear'] as const){
    if(g[`${key}Pattern`]!=='spokes')continue
    for(const side of ['DS','ND']){
       const other=g[`${key}CrossNd`],cross=side==='DS'||other<0?g[`${key}Cross`]:other
       lines.push([(key==='front'?'Front':'Rear')+' '+(side==='DS'?'DS':'NDS'),compact(g[`${key}Spokes`]/2),compact(cross)+'×',
         fmt(m[key+'Brace'+side],2)+'°',fmt(m[key+'Spoke'+side],2),signed(g[`${key}SpokeAdjust`],2),fmt(m[key+'AdjustedSpoke'+side],2)])
    }
 }
 const bottom=table(q,l,y+hh+4,w,[['Spokes',-35],['Qty',16],['Cross',22],['Brace',25],['Centerline',29],['Adjust',24],['Length',27]],lines,{h:Math.min(7,h*.031),accent:[6]})
 const wheelWarnings=s.issues.filter(n=>n.area==='wheels')
 q.text(l,bottom+5.3,wheelWarnings[0]?.text||'Equal counts per flange. Confirm drilling, spoke heads, nipples, offsets, actual ERD and tension with the selected wheel system.',2.92,wheelWarnings.length?C.orange:C.muted,'plain','start',w)
 const gearY=bottom+14,cogs=cogList(g)
 q.text(l,gearY,'Main ring   /   '+compact(g.ring)+'T · '+compact(g.crank)+' mm cranks',3.6,C.navy,'bold','start',w*.7)
 q.text(r,gearY,compact(g.chainLine)+' mm chainline',3.05,C.muted,'plain','end',w*.28)
 const step=Math.min(7.6,(q.h-l-18-gearY-3.5)/(cogs.length+1))
 table(q,l,gearY+3.5,w,[['Cog',-17],['Step',23],['Ratio',24],['Gear in',25],['m / rev',25],['Gain',20],['60 rpm',24],['90 rpm',24]],
   cogs.map((a,i)=>{const d=gearData(g,g.ring,a);return [a+'T',i?fmt((a/cogs[i-1]-1)*100)+'%':'—',fmt(d.ratio,2),fmt(d.gear),fmt(d.rollout/1000,2),fmt(d.gain,2),fmt(d.speed*2/3),fmt(d.speed)]}),{h:step,size:Math.min(3,step*.61),accent:[7],grey:[1]})
 q.text(l,q.h-l-11,'Speeds in km/h. Rollout assumes the entered tire OD. Gear steps compare adjacent cog tooth counts.',2.96,C.muted,'plain','start',w)
 foot(q,ctx,'Wheel build   /   Nominal dimensions. Spoke allowance is set by the builder.')
 return q
}
