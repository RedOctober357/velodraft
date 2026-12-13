import React,{useState} from 'react'
import {Check,Save,FolderPlus,Trash2} from 'lucide-react'
import {Button,Switch,Select,IconButton} from './Controls'
import {PackOptions,PackKey,packDefault,setupOnly,allRecords} from './print/packet'
import {useV} from './studio'

const groups:[string,[PackKey,string][]][]=[
 ['Drawing and parts',[['geometry','Frame geometry'],['spec','Build specification'],['wheels','Wheels and gearing'],['fit','Rider fit'],['gaps','Clearance report']]],
 ['Workshop',[['jig','Frame jig and tooling'],['cut','Tube cut list'],['saws','Hole saw list'],['mills','Mill setups'],['records','Bender records'],['slayer','Cobra Stay Slayer'],['rear','Installed stay pairs'],['hardware','Bosses, guides, reliefs and bridges'],['stock','Individual stock reports']]],
 ['Full scale',[['frame','Frame layout · 1:1'],['wraps','Paper wraps · 1:1'],['strips','Bend marking strips · 1:1'],['layouts','All four stays · 1:1']]]
]
const equal=(a:PackOptions,b:PackOptions)=>Object.keys(packDefault).every(k=>a[k as PackKey]===b[k as PackKey])
export function PacketPicker({pack,update}:{pack:PackOptions,update:(value:PackOptions)=>void}){
 const v=useV(),preset=v.prefs.packet
 const presets=v.prefs.packetPresets??[]
 const [naming,show]=useState(false),[name,type]=useState(''),[remove,confirm]=useState('')
 const trimmed=name.trim()
 const duplicate=presets.some(p=>p.name.toLocaleLowerCase()===trimmed.toLocaleLowerCase())
 const choices:Record<string,PackOptions>={setup:setupOnly,shop:packDefault,all:allRecords}
 presets.forEach((p,i)=>choices['preset-'+i]={...packDefault,...p.sections})
 if(preset)choices.saved={...packDefault,...preset}
 const opts={...packDefault,...pack}
 const key=Object.keys(choices).find(k=>equal(choices[k],opts))||'custom'
 const remembered=!!preset&&equal(choices.saved,opts)
 const selected=key.startsWith('preset-')?presets[+key.split('-')[1]]:undefined
 const valid=Object.values(opts).some(Boolean)
 const save=()=>{
   if(!trimmed||duplicate||!valid||key!=='custom'&&key!=='saved')return
   v.pref({packetPresets:[...presets,{name:trimmed,sections:opts}]})
   type('');show(false);v.say('Section list added to packet presets.','ok')
 }
 return <>
  <Select label="Sections" aria="Packet preset" value={key} set={k=>{if(choices[k]){update(choices[k]);show(false);confirm('')}}} options={[
     ['setup','Setup sheets only'],['shop','Workshop records'],['all','Complete · with 1:1 templates'],
     ...presets.map((p,i)=>['preset-'+i,p.name] as const),
     ...(preset?[['saved','My selection'] as const]:[]),...(key==='custom'?[['custom','Custom packet'] as const]:[])
  ]}/>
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
  <small>Pick sections below. Save custom sets with the folder button. Remember selection sets the default. Click a cover row to preview it or a sheet header to return.</small>
  {groups.map(([header,rows])=><React.Fragment key={header}>
    <b className="packetGroup">{header}</b>
    {rows.map(([field,label])=><Switch key={field} label={label} value={opts[field]} set={on=>update({[field]:on})}/>)}
  </React.Fragment>)}
  <small>Empty sections are skipped. The first pages list any holds and omitted items. Print every template at 100%.</small>
 </>
}
