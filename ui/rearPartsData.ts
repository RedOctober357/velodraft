import catalog from '../src/rear_catalog.json'
import paragon from '../src/slider_inserts.json'
import options from '../src/rear_fittings.json'
import type {Doc,Part,G,Patch} from './types'
import {compact} from './math'

export type Slot='dropout'|'yoke'
export type Selection=NonNullable<Patch['framePart']>
type HoodFace={x:number,y:number,clock:number,arc:number,thickness:number,inner?:number}
export type RearPart={
 csHood?:HoodFace,ssHood?:HoodFace,csWidth?:number,ssWidth?:number,flange?:string,leftCs?:number[],leftPlug?:number,stayAngle?:number,
 id:string,brand:string,title:string,note?:string,source?:string,drawing?:string,merge?:string,
 family?:string,fitting?:string,thickness?:number,plateThickness?:number,bridgeThickness?:number,
 kind?:string,cs?:number[],ss?:number[],body?:number[],axle?:number,pitch?:number,hanger?:string,brake?:string,
 csOD?:number,ssOD?:number,width?:number,travel?:number,lift?:number,slot?:number,grams?:number,inserts?:string,
 length?:number,single?:boolean,tube?:number,wall?:number,shell?:string,shellOD?:number,shellWidth?:number,plug?:number,
 depth?:number,bore?:number,file?:Part,sidewinder?:boolean,rise?:number,bbOffset?:number
}
export type LocalRear=Record<Slot,RearPart[]>
export const builtin:LocalRear=catalog
export type Fitting={id:string,title:string,axle?:number,pitch?:number,hanger?:string,brake?:string,rotor?:number,reference?:boolean}
const families:Record<string,Fitting[]>=options
export const fittings=(r?:RearPart):Fitting[]=>r?.family&&Object.hasOwn(families,r.family)?families[r.family]:[]
export const fittingOf=(doc:Doc,r=installedPart(doc,'dropout'))=>fittings(r).find(a=>a.id===(doc.hardware.choices?.fitting||r?.fitting))
export const fittingLabel=(a:Fitting)=>a.id===a.title||!a.id.startsWith('DR')?a.title:a.id+' · '+a.title
export const allowsInserts=(r?:RearPart)=>r?.inserts==='conventional'
export type Pair={id:string,right:string,left:string,axle:number,pitch?:number,hanger:string,drive:string,brake:string,rotor?:number,mount?:string,archived?:boolean,limit?:number,offset:number}
export const pairs:Pair[]=paragon.drive.flatMap(ds=>ds.allowed.map(id=>{
 const b=paragon.brake.find(a=>a.id===id)!
 return {id:ds.id+'/'+b.id,right:ds.id,left:b.id,axle:ds.axle,pitch:ds.pitch,hanger:ds.hanger,drive:ds.title,brake:b.title,rotor:b.rotor,mount:b.mount,limit:ds.limit,archived:b.legacy,offset:ds.offset||0}
}))
export const findPair=(id?:string)=>pairs.find(p=>p.id===id)
export function suggestPair(g:G){
 const udh=['full','udh'].includes(g.hanger),qr=g.rearAxle===10||g.hubWidth<=135,single=g.drive!=='derailleur'
 const flat=g.rearBrakeMount==='Flat mount'
 if(!qr&&udh)return 'DR4145/DR4146'
 return 'DR'+(qr?single?4005:4006:single?4139:4137)+'/DR'+(qr?g.brakes!=='disc'?4013:g.rearBrakeMount==='Post mount'?4025:4009:g.brakes!=='disc'?4075:flat?4041:g.rearBrakeMount==='IS'?4074:g.rearNativeRotor===180?4148:4027)
}
export const pairLabel=(p:Pair)=>p.drive.replace('Shimano Direct Mount','Direct mount')+(p.hanger==='udh'?' · Post 160':' · '+p.brake)
export function identity(doc:Doc,slot:Slot){
 const {g}=doc.design,h=doc.hardware
 if(slot==='yoke'&&!g.yoke)return 'none'
 if(slot==='yoke'&&doc.design.yokeModel)return doc.design.yokeModel
 if(h.choices?.[slot])return h.choices[slot]
 if(slot==='dropout'){
   if(h.installed?.REARDROPOUTS)return 'installed:'+h.installed.REARDROPOUTS
   if(g.sliderModel==='ds0001'||g.sliderModel==='dso22')return g.sliderModel
 }else if(['STRATO_MTB','STRATO_GRAVEL'].includes(h.yoke||''))return 'strato-'+(h.yoke==='STRATO_MTB'?'mtb':'gravel')+'-'+(g.bbStandard.includes('T47')?'t47':g.bbStandard.includes('BSA')?'bsa':'imported')
 return 'custom'
}
export const nameOf=(r:RearPart)=>[r.brand==='Installed'||r.brand==='Options'?'':r.brand,r.title==='Standard'?'':r.title].filter(Boolean).join(' ')
// A drawing can identify the yoke without specifying a shell standard.
function importedYoke(id:string):RearPart|undefined{
 if(!/^strato-(mtb|gravel)-imported$/.test(id))return
 const row=builtin.yoke.find(p=>p.id===id.replace('-imported','-bsa'))!
 return {...row,id,title:row.title.replace('BSA','imported'),bbOffset:undefined,shell:undefined}
}
export function installedPart(doc:Doc,slot:Slot):RearPart|undefined{
 const id=identity(doc,slot),local=doc.hardware.localParts?.[slot]
 return builtin[slot].find(r=>r.id===id)||(id===local?.id?local:slot==='yoke'?importedYoke(id):undefined)
}
export function hardwareLabel(doc:Doc){
 const body=installedPart(doc,'dropout'),insert=findPair(doc.hardware.choices?.insert)
 const piece=fittingOf(doc,body)
 return [body?nameOf(body):doc.hardware.installed?.REARDROPOUTS,insert?.id||(piece&&fittingLabel(piece))].filter(Boolean).join(' · ')
}
export function models(slot:Slot,doc:Doc,local?:LocalRear,files:Part[]=[]){
 const base:RearPart[]=[{id:'custom',brand:'Options',title:'Custom '+slot}]
 if(slot==='yoke')base.unshift({id:'none',brand:'Options',title:'No yoke'})
 const localRows=local?.[slot]||[]
 const map=new Map(base.concat(builtin[slot]).map(r=>[r.id,r]))
 for(const item of localRows){
    if(item.merge){
      const orig=map.get(item.merge)
      if(orig)map.set(orig.id,{...orig,body:item.body})
    }else if(item.kind!=='insert')map.set(item.id,item)
 }
 const imported=slot==='yoke'?importedYoke(identity(doc,slot)):undefined
 if(imported)map.set(imported.id,imported)
 const own=doc.hardware.localParts?.[slot]
 if(own&&own.id===identity(doc,slot)&&!map.has(own.id))map.set(own.id,own)
 if(slot==='dropout')for(const file of files){
    if(file.category==='REARDROPOUTS')map.set('installed:'+file.name,{id:'installed:'+file.name,title:file.name,brand:'Installed',file})
 }
 const order=(s:string)=>s==='Options'?0:s==='Installed'?3:1
 return Array.from(map.values()).sort((a,b)=>order(a.brand)-order(b.brand)||a.brand.localeCompare(b.brand)|| (a.brand!=='Options'?a.title.localeCompare(b.title,undefined,{numeric:true}):0))
}
export function description(p:RearPart,slot:Slot){
 if(p.file)return 'Installed file'
 if(p.id==='none')return 'Direct to shell'
 if(p.id==='custom')return 'Fit your part'
 if(slot==='yoke')return [p.single?'Drive':'Pair',p.tube?'Ø'+p.tube:p.width?p.width+' mm out':''].filter(Boolean).join(' · ')
 return [allowsInserts(p)?'Paragon inserts':p.hanger==='udh'?'UDH':p.kind==='reference'?'Local':p.kind==='hood'?'Hooded':p.kind,p.travel?p.travel+' mm':p.axle?p.axle+' mm':p.body?compact(p.body[0])+' wide':''].filter(Boolean).join(' · ')
}
export function yokeCuts(doc:Doc,p:RearPart){
 if(!p.sidewinder)return []
 const current=identity(doc,'yoke')===p.id
 const ids=current&&!doc.design.g.yokeDs?['cs','csL']:['cs']
 return ids.map(id=>{
   const actual=current?doc.design.stayJoints?.find(j=>j.id===id&&j.end==='B')?.bbMiterOd:undefined
   const od=actual??p.shellOD
   const label=od?(actual?'Measured':'Stock')+' miter Ø'+compact(od,2)+' mm':'Uncut BB end'
   return {id,label,od,actual,mismatch:!!od&&Math.abs(doc.design.tubes.bb.h-od)>1e-5}
 })
}
export function warnings(doc:Doc,p:RearPart|undefined,pair?:Pair,fit?:Fitting){
 const r:string[]=[],{g,tubes}=doc.design
 if(!p)return r
 if(p.sidewinder){
   const cuts=yokeCuts(doc,p)
   for(const c of cuts)if(c.mismatch){
     const side=cuts.length===1||cuts[0].label===cuts[1].label?'':c.id==='cs'?'Drive · ':'Non-drive · '
     const warning=side+c.label+' differs from BB Ø'+compact(tubes.bb.h)+' mm.'
     if(!r.includes(warning))r.push(warning)
   }
 }else if(p.shellOD&&Math.abs(tubes.bb.h-p.shellOD)>.15)r.push('Shell Ø'+compact(tubes.bb.h)+' mm. Yoke needs Ø'+p.shellOD+' mm.')
 if(p.shellWidth&&Math.abs(g.bbWidth-p.shellWidth)>.1)r.push('Check shell width against '+p.shellWidth+' mm.')
 if(p.shell&&!g.bbStandard.toLowerCase().includes(p.shell.toLowerCase()))r.push('Check the '+p.shell+' shell miter.')
 if(p.tube&&Math.abs(tubes.cs.h2-p.tube)>.25&&!tubes.cs.sections?.length)r.push('Check the '+p.tube+' mm stay end against your tubing.')
 const mount=pair||fit
 if(mount){
   if(pair?.hanger==='udh'&&['dso22','adg400'].includes(p.id))r.push('Check the actual stops and SRAM clearance. Paragon recommends its own conventional body for this pair.')
   if(mount.axle===10&&g.hubWidth>=142||mount.axle===12&&g.hubWidth<142)r.push('Check this axle against your '+g.hubWidth+' mm hub.')
   if(g.drive==='derailleur'&&mount.hanger==='fixed')r.push(pair?'This pair has no derailleur hanger.':'This fitting has no derailleur hanger.')
   if(mount.hanger&&mount.hanger!=='udh'&&/Transmission|Full Mount/.test(g.derailleur))r.push('Current drivetrain needs a Full Mount interface.')
   if(pair&&!pair.mount&&g.brakes==='disc')r.push('A separate disc brake mount is needed.')
   if(mount.rotor&&g.rearRotor<mount.rotor)r.push('Rear rotor is smaller than the native mount.')
 }
 return r
}
