import type {Design,Doc,G,Hood,HoodReport,Issue,Patch,StayAxis,StayFit,StayJoint,V} from './types'
import {pt,off,rot,sub,angle,clamp,delta,xy,rad,len,vec,perp,dot,mul,compact} from './math'
import {builtin,nameOf,installedPart} from './rearPartsData'
export type End='A'|'B'
export type Interface='point'|'hood'|'plug'|'socket'
export type Landing={angle:number,out:number,back:number,point:V}
export type Goal={id:string,angle?:number,out?:number,back?:number,center?:boolean,matchYoke?:boolean}
export type HoodView={fit:HoodReport,landing:Landing|null,issue:string|null,approximation:boolean,lo:number|null,hi:number|null}
export type HardwareRow={body:V,referenceA:V,referenceB:V,a:V,b:V,tangent:V,last:V,odA:number[],odB:number[],gaugeA:number,gaugeB:number,form:boolean,anglesA:StayAxis,anglesB:StayAxis,developed:number|null,tipSpan:number|null,stock:boolean,hood:HoodView|null,receiverA:string,receiverB:string}
export type HardwareTrial={origin:V,rear:V,angle:number,rows:Record<string,HardwareRow>,fits:StayFit[],issues:Issue[],patch?:Pick<Patch,'g'|'hoods'>}
export function pairedEnds(f:StayFit){
 const p=f.pair
 if(!p)return ''
 const scope='First '+compact(p.span,2)+' mm here and '+compact(p.otherSpan,2)+' mm on the '+(p.id.startsWith('cs')?'chainstay':'seatstay')
 if(p.point)return scope+' · X marks the contact in Position and Top.'
 if(p.gapBound==null)return scope+' · Check the two stays for contact.'
 const gap=Math.floor(p.gapBound*1000)/1000
 return scope+' · '+(gap?'At least '+compact(gap,3)+' mm between tubes.':'Less than 0.001 mm of confirmed separation.')
}
export function arcWord(deg:number){
 const d=delta(deg)
 return compact(Math.abs(d),2)+'°'+(Math.abs(d)<.005||Math.abs(d)>179.995?'':d<0?' down':' up')
}
export function depthText(out:number){
 return Math.abs(out)<.0005?'at hub face':compact(Math.abs(out),3)+' mm '+(out<0?'in':'out')
}
export function landingText(a:number,out:number){
 return arcWord(a)+' · '+depthText(out)
}
export const fitKeys=['cs','ss','csL','ssL']
export const yokeHere=(g:G,id:string)=>g.yoke&&id.startsWith('cs')&&(!g.yokeDs||id==='cs')
export const fixture=(d:Design,id:string,end:End)=>d.stayJoints?.find(j=>j.id===id&&j.end===end)
export const pad=(d:Design,id:string)=>d.hoods?.find(p=>p.id===id)
export const otherSide=(id:string)=>id.endsWith('L')?id.slice(0,2):id+'L'
export const jointType=(d:Design,id:string,end:End):Interface=>end==='A'&&pad(d,id)?'hood':fixture(d,id,end)?.kind||'point'
export const hardwareSpec=(d:Design,id:string,end:End)=>end==='A'&&pad(d,id)||fixture(d,id,end)
export const outboard=(id:string)=>id.endsWith('L')?-1:1
export const contactMargin=(h:HoodReport)=>Math.min(h.edge,h.spec.arc>=360?Infinity:h.arcMargin*h.spec.od*Math.PI/360)
export function paired(d:Design,id:string,end:End){
 if(end==='A'?d.g.asymmetric:d.g.yokeSplit||d.g.yokeDs)return false
 const [a,b]=[id,otherSide(id)].map(k=>hardwareSpec(d,k,end))
 return !a&&!b||!!a&&!!b&&JSON.stringify({...a,id:''})===JSON.stringify({...b,id:''})
}
const slot=(g:G)=>g.sliderModel==='fixed'?{at:0,up:0,deg:0}:{at:g.sliderPosition+(g.sliderOffset||0),up:g.sliderLift,deg:g.sliderAxis}
export function axlePoint(g:G,id:string){
 const left=id.endsWith('L')&&g.asymmetric,cs=id.startsWith('cs')
 const [x,y,z]=left?cs?[g.leftCsX,g.leftCsY,g.leftCsInset]:[g.leftSsX,g.leftSsY,g.leftSsInset]:cs?[g.csEndX,g.csEndY,g.csInset]:[g.ssEndX,g.ssEndY,g.ssInset]
 return pt(x,y,-z)
}
export function toBody(g:G,p:V){
 const {at,up,deg}=slot(g)
 return off(rot(p,-deg),-at,-up)
}
export function bodyPoint(g:G,id:string){return toBody(g,axlePoint(g,id))}
export function setBody(g:G,id:string,q:V){
 const {at,up,deg}=slot(g)
 const {x,y,z}=rot(off(q,at,up),deg)
 const left=id.endsWith('L')&&g.asymmetric
 const key=left?id==='csL'?'leftCs':'leftSs':id.slice(0,2)
 return {...g,[key+(left?'X':'EndX')]:x,[key+(left?'Y':'EndY')]:y,[key+'Inset']:-z}
}
export function yokePose(g:G,id:string){
 const own=id.endsWith('L')&&g.yokeSplit
 return {fixed:own?g.leftYokeFixed:g.yokeFixed,pitch:own?g.leftYokePitch:g.yokePitch}
}
export function lockYoke(d:Design,id:string,row:HardwareRow,on:boolean){
 const {g}=d,own=id.endsWith('L')&&g.yokeSplit
 const a=xy(row.referenceA),b=xy(row.referenceB)
 // Preserve the shoulder/mouth when switching coordinate systems.
 const angleNow=angle(mul(a,-1))+Math.asin(clamp(g.csShift/Math.max(1,len(a)),-1,1))/rad
 const pitch=on?delta(-angleNow):0
 const u=vec(angleNow)
 const length=-dot(b,u),rise=dot(b,perp(u))-(on?0:g.csShift)
 const patch=own?{leftYokeFixed:on,leftYokePitch:pitch,leftYokeLength:length,leftYokeRise:rise}
   :{yokeFixed:on,yokePitch:pitch,yokeLength:length,yokeRise:rise}
 const ids=g.yokeSplit||g.yokeDs?[id]:[id,otherSide(id)]
 return resetContacts({...d,g:{...g,...patch}},ids,'B')
}
export function pitchYoke(d:Design,id:string,pitch:number){
 const {g}=d,own=id.endsWith('L')&&g.yokeSplit
 const diff=pitch-yokePose(g,id).pitch
 const patch=own?{leftYokePitch:pitch}:{yokePitch:pitch}
 // Rotate a keyed shoulder and its measured axis as one part.
 return {...d,g:{...g,...patch},stayJoints:d.stayJoints?.map(j=>{
   if(j.end!=='B'||g.yokeSplit&&j.id!==id)return j
   return {...j,draft:true,axis:j.axis?{...j.axis,elevation:delta(j.axis.elevation+diff)}:undefined}
 })}
}
export function yokeDims(g:G,id:string){
 const left=id.endsWith('L')&&g.yokeSplit
 const [length,width,rise,f]=left?[g.leftYokeLength,g.leftYokeWidth,g.leftYokeRise,g.leftYokeOffset]:[g.yokeLength,g.yokeWidth,g.yokeRise,g.yokeOffset]
 return {x:length-f,z:width,y:rise,f,length}
}
export function setYoke(g:G,id:string,fields:Partial<{x:number,y:number,z:number,f:number}>){
 const {x,y,z,f}={...yokeDims(g,id),...fields}
 return id.endsWith('L')&&g.yokeSplit?{...g,leftYokeLength:x+f,leftYokeWidth:z,leftYokeRise:y,leftYokeOffset:f}
  :{...g,yokeLength:x+f,yokeWidth:z,yokeRise:y,yokeOffset:f}
}
export function unpair(d:Design,yoke:boolean,enable:boolean):Design{
 const {g,tubes}=d
 if(yoke)return {...d,g:enable&& !g.yokeSplit?{...g,yokeSplit:true,leftYokePitch:g.yokePitch,leftYokeFixed:g.yokeFixed,leftYokeLength:g.yokeLength,leftYokeWidth:g.yokeWidth,leftYokeRise:g.yokeRise,leftYokeOffset:g.yokeOffset}:{...g,yokeSplit:enable}}
 if(!enable||g.asymmetric)return {...d,g:{...g,asymmetric:enable}}
 return {...d,g:{...g,asymmetric:true,leftCsX:g.csEndX,leftCsY:g.csEndY,leftCsInset:g.csInset,leftSsX:g.ssEndX,leftSsY:g.ssEndY,leftSsInset:g.ssInset},
   tubes:{...tubes,csL:tubes.cs,ssL:tubes.ss}}
}
export function setHardware(d:Design,id:string,end:End,both:boolean,part:Hood|StayJoint|undefined):Design{
 const ids=both?[id,otherSide(id)]:[id]
 const hoods=(d.hoods||[]).filter(f=>end==='B'||!ids.includes(f.id))
 const stayJoints=(d.stayJoints||[]).filter(j=>j.end!==end||!ids.includes(j.id))
 if(part)for(const k of ids){
    if('kind' in part)stayJoints.push({...part,id:k})
    else hoods.push({...part,id:k})
 }
 return {...d,hoods,stayJoints}
}
export function resetContacts(d:Design,ids:string[],end:End):Design{
 return {...d,hoods:d.hoods?.map(h=>end==='A'&&ids.includes(h.id)?{...h,draft:true}:h),
   stayJoints:d.stayJoints?.map(j=>j.end===end&&ids.includes(j.id)?{...j,draft:true}:j)}
}
export function interfaceSeed(doc:Doc,id:string,end:End,kind:'socket'|'plug'):StayJoint{
 const socket=end==='A'&&kind==='socket'&&doc.design.g.dropoutType==='socket'?doc.hardware.socket:null
 return {id,end,kind,datum:'cut',depth:socket?.depth||0,diameter:0,wall:socket?.wall||0,gap:0,tubeLimit:0,draft:true,name:''}
}
export const dsoPoint=(id:string)=>id.startsWith('cs')?pt(44,-13,19):pt(45,17,18)
export function hoodSeed(g:G,id:string,row?:HardwareRow):Hood{
 const p=bodyPoint(g,id),cs=id.startsWith('cs')
 const starter=g.sliderModel==='dso22'
 const r=row?.odA[1]||16,width=starter?22:Math.max(Math.ceil(r+6),22)
 const theta=row?delta(angle(row.tangent)-slot(g).deg):cs?0:45
 return {id,x:starter?36.54:p.x,y:starter?(cs?-5.45:5.45):p.y,od:34.925,width,arc:starter?90:120,
    clock:starter?(cs?-45:45):theta,thickness:2,inner:p.z-width/2,reserve:0,draft:true}
}
// DSO-22 dimensions and nominal center locations are kept separate from
// estimated pad positions. A preset can never clear a machining hold.
export function dsoPair(d:Design){
 const slot=d.g.sliderModel!=='fixed',same=d.g.sliderModel==='dso22'
 let g={...d.g,sliderModel:'dso22',sliderOffset:same?d.g.sliderOffset||0:0,dropoutType:'slider',sliderAxis:slot?d.g.sliderAxis:0,sliderLift:22.28,sliderTravel:same?d.g.sliderTravel:20,sliderPosition:slot?clamp(d.g.sliderPosition,0,20):0}
 for(const k of fitKeys)g=setBody(g,k,dsoPoint(k))
 return {...d,g,hoods:fitKeys.map(k=>hoodSeed(g,k)),stayJoints:d.stayJoints?.filter(j=>j.end==='B')}
}
export const offsetForShell=(od:number,ref:number)=>Math.round((od-ref)*.5e10)/1e10
export function stratoYoke(doc:Doc,d:Design,mtb:boolean){
 const current=installedPart(doc,'yoke')
 const shell=current?.id.startsWith('strato-')&&current.shell?current.shell:d.g.bbStandard
 const row=builtin.yoke.find(p=>p.id==='strato-'+(mtb?'mtb':'gravel')+'-'+(shell.includes('T47')?'t47':'bsa'))!
 const f=offsetForShell(d.tubes.bb.h,row.bbReferenceOd!)
 const g={...d.g,yoke:true,yokeDs:false,yokeSplit:false,yokeFollowBb:true,yokeReferenceOd:row.bbReferenceOd!,yokeFixed:false,leftYokeFixed:false,yokePitch:0,leftYokePitch:0,yokeLength:row.length!+f,yokeOffset:f,yokeRise:0,yokeWidth:row.width!,leftYokeOffset:0}
 const j={...interfaceSeed(doc,'cs','B','plug'),name:mtb?'Strato MTB':'Strato Gravel',datum:'part' as const}
 return setHardware({...d,g},'cs','B',true,j)
}
export function changeSet(before:Design,after:Design):Patch{
 const fields=Object.keys(after.g) as (keyof G)[]
 const g=Object.fromEntries(fields.filter(k=>after.g[k]!==before.g[k]).map(k=>[k,after.g[k]]))
 // When X and F change by opposite amounts, send the unchanged total too.
 if('yokeOffset' in g)g.yokeLength=after.g.yokeLength
 if('leftYokeOffset' in g)g.leftYokeLength=after.g.leftYokeLength
 return {g,hoods:after.hoods||[],stayJoints:after.stayJoints||[]}
}
export function landingGoal(h:HoodView,theta:number){
 const p=h.fit.spec
 return clamp(p.clock+delta(theta-p.clock),p.clock-p.arc/2,p.clock+p.arc/2)
}
export const landingAngle=(p:V,h:HoodView)=>landingGoal(h,angle(sub(p,pt(h.fit.spec.x,h.fit.spec.y))))
export function measuredDesign(d:Design):Design{
 return {...d,hoods:d.hoods?.map(h=>({...h,draft:false})),stayJoints:d.stayJoints?.map(j=>({...j,draft:false}))}
}

// Recognized names inform the joint type only. Preserve custom body
// coordinates, asymmetric sides and measured contacts already in the file.
export function fromDrawing(doc:Doc,d:Design){
 let next=d
 const sources=new Set<string>()
 const sidewinder=doc.hardware.yoke?.startsWith('COBRA_SIDEWINDER_V')&&builtin.yoke.find(p=>p.sidewinder&&p.id===d.yokeModel)
 const strato=doc.hardware.yoke==='STRATO_MTB'?'Strato MTB':doc.hardware.yoke==='STRATO_GRAVEL'?'Strato Gravel':''
 for(const id of fitKeys){
   if(jointType(d,id,'A')==='point'){
      if(d.g.sliderModel==='dso22'&&doc.hardware.dropout==='STRATO_DSO-22'){
         next=setHardware(next,id,'A',false,hoodSeed(d.g,id))
         sources.add('DSO-22 hoods')
      }else if(d.g.dropoutType==='socket'&&doc.hardware.socket){
         next=setHardware(next,id,'A',false,interfaceSeed(doc,id,'A','socket'))
         sources.add('socket depth and wall')
      }
   }
   if(sidewinder&&yokeHere(d.g,id)&&jointType(d,id,'B')==='point'){
      next=setHardware(next,id,'B',false,{...interfaceSeed(doc,id,'B','plug'),datum:'part',
         diameter:sidewinder.plug||0,depth:sidewinder.depth||0,name:nameOf(sidewinder)})
      sources.add(nameOf(sidewinder)+' plugs')
   }else if(strato&&yokeHere(d.g,id)&&jointType(d,id,'B')==='point'){
      next=setHardware(next,id,'B',false,{...interfaceSeed(doc,id,'B','plug'),name:strato})
      sources.add(strato+' plugs')
   }
 }
 return {next,label:[...sources].join(' and ')}
}
