import type {Method,Operation} from '../jobs'
import {stamp} from '../bench'
import {feedPlace} from '../shop'
import type {Shop} from '../types'
import {Arm,deg,mm,pathKey} from './members'
import {angleText,cue,EndIndex} from './memberMill'
import {clockLabel,memberSetting,spin,stripePlace} from './memberShop'
import {armGuidePlan} from './memberGuidePlan'

// Keys match the arm export filter. Store actual pivot names, including
// the B on the first end of BC. A first-cut preference never reverses feed.
export function movingMethod(method:Method,arms:Arm[]=[]):Method{
 const {armFirst,armKit,...common}=method
 if(!arms.length)return common
 const first:Record<string,string>={}
 for(const arm of arms)if(armFirst?.[pathKey(arm)]===arm.code[1])first[pathKey(arm)]=arm.code[1]
 return {...common,paired:false,...Object.keys(first).length?{armFirst:first}:{},...armKit?{armKit:true}:{}}
}

export const firstJoint=(id:string,method:Method)=>method.armFirst?.[id]===id[1]?id[1]:id[0]
export const otherJoint=(id:string,first:string)=>id[first===id[0]?1:0]
export const armOrder=(id:string,method:Method)=>firstJoint(id,method)+' → '+otherJoint(id,firstJoint(id,method))
export const missingEnds=(m:Arm)=>m.missing.length?'Measure target OD and width at '+m.missing.join(' and ')+'.':''
export const memberHold=(m:Arm)=>m.holds[0]||missingEnds(m)||(!m.wrapReady?'Review both joints in Suspension → Arms.':'')
const tag=(m:Arm)=>pathKey(m).replace('-','')

export function movingOperations(m:Arm,shop:Shop,method:Method){
 const id=pathKey(m),[a,b]=m.code,first=firstJoint(id,method),off=shop.angle==='off'
 const cuts:EndIndex[]=first===a?[0,1]:[1,0]
 const stock=tag(m)+' · '+m.side+' · '+a+' to '+b
 const ops:Operation[]=[]
 let hash=stamp(['moving tube 1',id])
 function add(code:string,title:string,input:unknown,details:string[],hold=''){
   hash=stamp([hash,code,input,hold])
   ops.push({id:id+'.'+code,tube:id,title,hash,details:details.filter(Boolean),hold})
 }
 add('identify','Identify stock',[m.material,m.od,m.wall,m.spec??'',m.density],[
   stock+' · Mark both joint letters.',
   (m.material||'Round stock')+(m.spec?' · '+m.spec:'')+' · Ø'+mm(m.od,3)+' × '+mm(m.wall,3)+' wall.',
   'First cut at '+first+'. Keep raw '+a+' as zero for all marks.'
 ])
 const hold=memberHold(m)
 const guides=method.armKit?([0,1] as const).map(i=>armGuidePlan(m,i,shop.guide,true)):[]
 const invalid=m.developed==null||m.blank==null
 add('layout','Mark blank',[m.lead,m.tail,m.developed,m.blank,m.roughCut,m.bends.map(q=>[q.mark,q.endMark]),
     guides.map(g=>[g.hold,g.raw,g.back])],invalid?[]:[
   (m.roughCut==null?'Layout only. Check both ends before cutting.':'Rough cut '+mm(m.roughCut)+' · leave rounding at '+b+'.')+' Keep the raw '+a+' edge at zero. Single stripe on top, double toward you with '+a+' at left.',
   'Axis '+a+' at '+mm(m.lead)+' · '+b+' at '+mm(m.lead+m.developed!)+' · tail '+mm(m.tail)+'.',
   ...m.bends.map(q=>'Bend '+q.ordinal+' · start '+mm(q.mark)+' · end '+mm(q.endMark)+' from raw '+a+'.'),
   ...guides.map(g=>g.hold?g.id+' · guide unavailable. '+g.hold:g.id+' · guide back '+mm(g.raw)+' from raw '+a+'.')
 ],invalid?hold||'Resolve the arm path before marking.':'')
 if(!invalid)for(const q of m.bends){
   const set=memberSetting(shop,m,q),g=q.geometry
   add('bend.'+q.ordinal,'Form bend '+q.ordinal,[q.mark,q.feed,q.endMark,q.stockTurn,q.stripeClock,g.turn,g.radius,m.dieClock,q.die,set],[
     'Look from '+a+' toward '+b+'. '+(q.ordinal===1?'Begin with the single stripe up.':'Keep the previous index.'),
     'Raw '+a+' mark '+mm(q.mark)+' · feed '+mm(q.feed)+' · turn stock '+spin(q.stockTurn)+'.',
     'Single after turn '+feedPlace(q.stripeClock)+' ('+clockLabel(q.stripeClock)+') · double '+feedPlace(q.stripeClock+90)+' · die at '+clockLabel(m.dieClock)+'.',
     (set.tool?.name||'Custom die')+' · CLR '+mm(g.radius,3)+' · finished bend '+deg(g.turn)+'.',
     set.advance!=null&&set.pointer!=null?'Pointer '+mm(set.pointer)+' · stop '+deg(set.advance)+' · check on scrap.':'Nominal only. Check tool, clearance and release on scrap.'
   ],set.warning)
 }
 for(const i of cuts){
   const c=m.cuts[i],d=c.contact
   const ready=m.wrapReady&&d&&!invalid
   // The end signature excludes display preferences and sampled wrap
   // arrays. Changes to a cup or a face need only affect that cut onward.
   const {wrap,...surface}=d||{}
   const fixture=[c.joint,c.pivot,c.direction,c.straight,c.included,c.tilt,c.rise,c.singleClock,c.doubleClock,surface]
   const guide=guides[i]
   add('joint.'+c.joint,'Mill '+c.joint,fixture,ready?[
     cue(m,i)+' · saw Ø'+mm(d.diameter,3)+'.',
     'Drive up · '+angleText(c,off)+' · '+angleText(c,!off)+'.',
     'Single '+stripePlace(c.singleClock)+' ('+clockLabel(c.singleClock)+') · Double '+stripePlace(c.doubleClock)+' ('+clockLabel(c.doubleClock)+').',
     'Tip '+mm(d.tip)+' · root '+mm(d.root)+' from '+c.joint+' axis · '+mm(d.beforeBend)+' straight past root.',
     guide&&!guide.hold?'Match '+guide.id+' at '+mm(guide.raw)+' from raw '+a+'. Trace and remove the guide.':'Match both stripes to the wrap. Check its printed scale.',
     'Check the local straight, actual tool and vise clearance on a mock-up.'
   ]:[],hold)
 }
 add('fit','Dry fit',[m.tipSpan,m.centerTrim,m.rootSpan],!hold?[
   stock+' · check both joint faces. Verify the two pivot planes on this side.',
   'Pivot spacing '+mm(m.projected)+' · 3D chord '+mm(m.chord)+' · developed '+mm(m.developed)+'.',
   'Tip to tip '+mm(m.tipSpan)+' · center trim '+mm(m.centerTrim)+' · root to root '+mm(m.rootSpan)+'.',
   'Check the actual housings, alignment and assembly sweep separately.'
 ]:[],hold)
 return ops
}
