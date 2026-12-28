import React,{useState} from 'react'
import {Check,Save,FolderPlus,Trash2} from 'lucide-react'
import {Button,Switch,Select,IconButton,Segment} from './Controls'
import {PackOptions,PackKey,packDefault,setupOnly,allRecords,forkJob,rockerJob,stayJob,millJob,guideJob,sectionDefaults} from './print/packet'
import {useV} from './studio'
import {scopeName,scopes,scopeIds} from './print/bench'
import {activeIds} from './types'

const groups:[string,[PackKey,string][]][]=[
 ['Drawing and parts',[['geometry','Frame geometry'],['spec','Build specification'],['cables','Cable routing'],['bags','Bag maker drawings'],['weights','Estimated weight'],['wheels','Wheels and gearing'],['fit','Rider fit'],['gaps','Clearance report'],['arms','Both crank clearances']]],
 ['Workshop',[['tracker','Bench checklist'],['jig','Frame jig and tooling'],['fork','Fork jig and cut schedule'],['rockers','Rocker plates & stacks'],['moving','Moving arm records'],['movingGuides','Arm tracing guides & STL'],['cut','Tube cut list'],['rack','Stock planner'],['saws','Hole saw list'],['contacts','Joint checks'],['passes','Pass order'],['mills','Mill setups'],['cards','Shop cards & QR codes'],['guides','3D tracing guides'],['records','Bender records'],['slayer','Cobra Stay Slayer'],['rear','Installed stay pairs'],['hardware','Bosses, guides, reliefs and bridges'],['stock','Individual stock reports']]],
 ['Full scale',[['bagTemplates','Bag templates · 1:1'],['hardwareFull','Hardware checks · 1:1'],['frame','Frame layout · 1:1'],['forkFull','Fork and bend planes · 1:1'],['rockerFull','Rocker plate pairs · 1:1'],['pivotBoard','Pivot board & cards · 1:1'],['movingFull','Arm layouts · 1:1'],['movingMarks','Arm bend strips · 1:1'],['movingWraps','Arm end wraps · 1:1'],['wraps','Paper wraps · 1:1'],['strips','Bend marking strips · 1:1'],['layouts','All four stays · 1:1']]]
]
const equal=(a:PackOptions,b:PackOptions)=>Object.keys(packDefault).every(k=>a[k as keyof PackOptions]===b[k as keyof PackOptions])
export function PacketPicker({pack,update}:{pack:PackOptions,update:(value:PackOptions)=>void}){
 const v=useV(),preset=v.prefs.packet
 const presets=v.prefs.packetPresets??[]
 const [naming,show]=useState(false),[name,type]=useState(''),[remove,confirm]=useState('')
 const trimmed=name.trim()
 const duplicate=presets.some(p=>p.name.toLocaleLowerCase()===trimmed.toLocaleLowerCase())
 const choices:Record<string,PackOptions>={setup:setupOnly,shop:packDefault,all:allRecords,rocker:rockerJob,fork:forkJob,stay:stayJob,mill:millJob,guide:guideJob}
 presets.forEach((p,i)=>choices['preset-'+i]={...packDefault,...p.sections})
 if(preset)choices.saved={...packDefault,...preset}
 const opts={...packDefault,...pack}
 const key=Object.keys(choices).find(k=>equal(choices[k],opts))||'custom'
 const remembered=!!preset&&equal(choices.saved,opts)
 const selected=key.startsWith('preset-')?presets[+key.split('-')[1]]:undefined
 const allowed=[...Object.keys(scopes).filter(k=>k!=='fork'||v.doc.design.forkBuild),...activeIds(v.doc.design,v.s)]
 const scopeList=allowed.includes(opts.scope)?allowed:[...allowed,opts.scope]
 const valid=Object.keys(sectionDefaults).some(k=>opts[k as PackKey])&&scopeIds(v.data,opts.scope).length>0
 const save=()=>{
   if(!trimmed||duplicate||!valid||key!=='custom'&&key!=='saved')return
   v.pref({packetPresets:[...presets,{name:trimmed,sections:opts}]})
   type('');show(false);v.say('Section list added to packet presets.','ok')
 }
 return <>
  <Select label="Packet preset" inline aria="Packet preset" value={key} set={k=>{if(choices[k]){update(choices[k]);show(false);confirm('')}}} options={[
     ['setup','Setup sheets only'],['shop','Workshop records'],...(v.s.motion?.rockers?.length||v.doc.design.linkage?.hardware.members?[['rocker','Suspension bench'] as const]:[]),...(v.doc.design.forkBuild?[['fork','Fork bench'] as const]:[]),['stay','Stay bench'],['mill','Mill and wraps'],['guide','Tracing guides'],['all','Complete · with 1:1 templates'],
     ...presets.map((p,i)=>['preset-'+i,p.name] as const),
     ...(preset?[['saved','My selection'] as const]:[]),...(key==='custom'?[['custom','Custom packet'] as const]:[])
  ]}/>
  <Select inline label="Tube sheets" aria="Packet tubes" options={scopeList.map(k=>[k,scopeName(k)] as const)} value={opts.scope} set={scope=>update({scope})}/>
  <Segment label="Group sheets" options={[['task','By operation'],['tube','By tube']]} value={opts.byTube?'tube':'task'} onChange={s=>update({byTube:s==='tube'})}/>
  {opts.scope!=='all'&&<small className="packNotice">Tube records use this selection. Frame reports keep the whole bike. Pair setups show both stays.</small>}
  <div className="packControls"><Button icon={remembered?Check:Save} disabled={remembered||!valid} onClick={()=>{v.pref({packet:opts});v.say('Selection saved for future packets.','ok')}}>{remembered?'Saved for next time':'Remember selection'}</Button>
   {selected?<IconButton icon={Trash2} title="Remove named preset" onClick={()=>confirm(selected.name)}/>:<IconButton title="Save named preset" icon={FolderPlus} disabled={!valid||!['custom','saved'].includes(key)} onClick={()=>show(!naming)}/>}
  </div>
  {naming&&!selected&&['custom','saved'].includes(key)&&<>
    <div className="packControls">
     <input className="field" autoFocus aria-label="Packet name" placeholder="e.g. Stay setup" maxLength={44} value={name} onChange={e=>type(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')save()}}/>
     <Button disabled={!trimmed||duplicate||!valid} onClick={save}>Add</Button>
    </div>
    {duplicate&&<small>Choose a different preset name.</small>}
  </>}
  {selected&&remove===selected.name&&<div className="packConfirm">
   <small>Remove “{selected.name}” from your presets? The current sheets stay selected.</small>
   <div className="packControls"><Button onClick={()=>confirm('')}>Cancel</Button><Button kind="danger" onClick={()=>{v.pref({packetPresets:presets.filter(p=>p!==selected)});confirm('')}}>Remove preset</Button></div>
  </div>}
  <small>Open a section on the cover. Select a page header to go back.</small>
  {groups.map(([header,rows])=><React.Fragment key={header}>
    <div className="packetGroup"><b>{header}</b><button type="button" className="textlink" aria-label={'Select all '+header} onClick={()=>update(Object.fromEntries(rows.map(([k])=>[k,true])))}>All</button>
     <button type="button" className="textlink" aria-label={'Clear '+header} onClick={()=>update(Object.fromEntries(rows.map(([k])=>[k,false])))}>None</button></div>
    {rows.filter(([k])=>(k!=='hardwareFull'||!v.s.motion&&(v.s.stayJoints?.length||v.doc.design.hoods?.length))&&(!k.startsWith('moving')||v.doc.design.linkage?.hardware.members)&&(k!=='pivotBoard'||v.s.motion)&&(!['rockers','rockerFull'].includes(k)||v.s.motion?.rockers?.length)&&(!['fork','forkFull'].includes(k)||v.doc.design.forkBuild)&&(!v.s.motion||!['rear','layouts','slayer'].includes(k))).map(([field,label])=><React.Fragment key={field}>
      <Switch label={v.s.motion&&field==='gaps'?'Suspension study & sweep':field==='layouts'&&opts.scope!=='all'?'Selected stays · 1:1':label} value={opts[field]} set={on=>update({[field]:on})}/>
      {field==='cards'&&opts.cards&&<small>Includes printed readings and QR links to phone snapshots. Anyone with a code can read the numbers.</small>}
      {field==='passes'&&opts.passes&&<small>Starts at A if available. For B first, use Notching → Pass order.</small>}
      {field==='wraps'&&opts.wraps&&<>
       <Segment label="Wrap style" options={[['separate','Ends'],['long','Full if possible']]} value={opts.longWraps?'long':'separate'} onChange={s=>update({longWraps:s==='long'})}/>
       {opts.longWraps&&<small>One continuous wrap for eligible tubes. Other shapes use individual ends.</small>}
      </>}
    </React.Fragment>)}
  </React.Fragment>)}
  <small>Empty sections are skipped. The first pages list any holds and omitted items. Print every template at 100%.</small>
 </>
}
