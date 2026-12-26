import React from 'react'
import {HardwareMenu,type MenuRow} from './BodyPicker'
import {ExternalLink,ArrowLeftRight} from 'lucide-react'
import {Button,NumberBox,Select,Segment} from './Controls'
import {useV} from './studio'
import {rpc} from './bridge'
import {compact} from './math'
import {findPair,pairs,pairLabel,suggestPair,type Pair,type RearPart} from './rearPartsData'

export type InsertPrefs={code:string,offset:number,keep:'frame'|'axle'}
export function insertPrefs(code:string,offset?:number):InsertPrefs{
 return {code,offset:offset??findPair(code)?.offset??0,keep:'frame'}
}
const byGroup=(p:Pair)=>p.hanger==='udh'?'12 mm · SRAM UDH and Full Mount':
 (p.axle===12?'12 mm · ':'10 mm QR / bolt-on · ')+p.drive
function choices(first:string):MenuRow[]{
 const toRow=(p:Pair):MenuRow=>{
  const variants=p.id.replaceAll('DR','B')+' '+p.id.replaceAll('DR','')
  const synonyms=[p.hanger==='udh'?'t type transmission':p.hanger==='fixed'?'singlespeed ss belt':'derailleur',p.axle===12?'thru axle':'quick release',
   p.mount==='Post mount'?'pm'+p.rotor:p.mount==='Flat mount'?'fm'+p.rotor:p.mount?'':'rim brake',p.mount,variants].join(' ')
  return {id:p.id,group:p.id===first?'Based on bike settings':byGroup(p),
   label:p.id===first?p.axle+' mm · '+pairLabel(p):p.brake.replace('UDH · ',''),name:p.axle+' mm · '+pairLabel(p)+' · '+p.id,
   note:p.right+' / '+p.left,keywords:synonyms,badge:p.archived?'Legacy':''}
 }
 const list=pairs.map(toRow).sort((a,b)=>+(b.id===first)-+(a.id===first))
 list.push({id:'',label:'Body only',group:'Custom',name:'Body only · custom inserts',keywords:'custom',note:'Keep my setup'})
 return list
}
export function InsertPicker({body,value,set,same}:{body:RearPart,value:InsertPrefs,set:(q:InsertPrefs)=>void,same:boolean}){
 const v=useV(),{g}=v,code=value.code,p=findPair(code),udh=p?.hanger==='udh'
 const pos=g.sliderPosition+(g.sliderOffset||0),travel=p?.limit||body.travel||0
 const motion=same&&(pos<value.offset-.0001||pos>value.offset+travel+.0001)
 const drivers=Array.from(new Map(pairs.map(a=>[a.right,a])).values())
 const choose=(next:string)=>set({...insertPrefs(next),keep:value.keep})
 const lefts=pairs.filter(r=>r.right===p?.right)
 const link=(key:string)=>rpc('openInsertReference',{key}).catch(v.problem)
 return <div className="hnPair">
   <div className="hnPairTitle"><b>Paragon insert pair</b><span>{compact(travel,2)} mm travel</span></div>
   <HardwareMenu title="Insert pair" noun="insert" hint="Search by gearing, brake or part number"
     selected={code} display={p?p.axle+' mm · '+pairLabel(p).replace('UDH / Full Mount','UDH'):'Body only · custom inserts'} rows={choices(suggestPair(g))} onPick={choose}/>
   {p?<><div className="hnSides">
     <div><small>Drive side</small><b>{p.right}</b><span>{p.pitch?'M12 × '+p.pitch.toFixed(1):'10 mm slot'}</span></div>
     <div><small>Brake side</small><b>{p.left}</b><span>{p.brake.replace('UDH · ','')}</span></div>
   </div>
   {p.archived&&<small>Legacy insert · check availability.</small>}
   <details className="hnByID"><summary>Choose by part number</summary>
    <Select label="Drive insert" value={p.right} options={drivers.map(a=>[a.right,a.right+' · '+a.drive] as const)} set={id=>{
     const options=pairs.filter(q=>q.right===id)
     choose((options.find(q=>q.left===p.left)||options[0]).id)
    }}/>
    <Select label="Brake insert" value={p.left} options={lefts.map(a=>[a.left,a.left+' · '+a.brake] as const)} set={id=>choose(p.right+'/'+id)}/>
    <small>Showing matched brake inserts. DR and black B finishes share the numerical code.</small>
    {!udh&&<div className="hnLinks"><Button kind="subtle" icon={ExternalLink} onClick={()=>link('drive')}>Drive</Button>
    <Button kind="subtle" icon={ExternalLink} onClick={()=>link('brake')}>Brake</Button></div>}
   </details>
   </>:<small>Keep existing hub, hanger and brake settings. Check your insert before cutting.</small>}
   {udh&&<div className="hnShift">
     <div className="hnSlotLine"><b style={{left:value.offset/(body.travel||20)*100+'%',width:travel/(body.travel||20)*100+'%'}}/></div>
     <div className="hnRange"><span>0</span><b>{compact(value.offset)}–{compact(value.offset+travel)} mm</b><span>{body.travel}</span></div>
     <NumberBox label="Start offset" v={value.offset} set={offset=>set({...value,offset})} min={0} max={(body.travel||20)-travel} step={.1}/>
     <small>9 mm is a layout estimate from the standard front stop. Check both stops and the clearance around the hanger.</small>
     <div className="hnLinks"><button className="textlink" onClick={()=>link('guidance')}>Fit guidance ↗</button>
     <button className="textlink" onClick={()=>link('doubleNut')}>MS1020 nut ↗</button></div>
   </div>}
   {motion&&<div>
    <Segment label="Keep fixed" options={[['frame','Keep welds'],['axle','Keep axle']]} value={value.keep} onChange={keep=>set({...value,keep})}/>
    <p className="hnMotion"><ArrowLeftRight size={14}/>{value.keep==='frame'?'Move the axle to the nearest usable stop.':'Move the dropout. Recheck both stay cuts.'}</p>
   </div>}
 </div>
}
