import React from 'react'
import {Check,Save,RotateCcw} from 'lucide-react'
import {Button,Switch,Select,Hint} from './Controls'
import {PackOptions,PackKey,packDefault,setupOnly,allRecords} from './print/packet'
import {useV} from './studio'

const groups:[string,[PackKey,string][]][]=[
 ['Drawing and parts',[['geometry','Frame geometry'],['spec','Build specification'],['wheels','Wheels and gearing'],['fit','Rider fit'],['gaps','Clearance report']]],
 ['Workshop',[['jig','Frame jig and tooling'],['cut','Tube cut list'],['saws','Hole saw list'],['mills','Mill setups'],['records','Bender records'],['slayer','Cobra Stay Slayer'],['rear','Installed stay pairs'],['hardware','Bosses, guides, reliefs and bridges'],['stock','Individual stock reports']]],
 ['Full scale',[['wraps','Paper wraps · 1:1'],['strips','Bend marking strips · 1:1'],['layouts','All four stays · 1:1']]]
]
const equal=(a:PackOptions,b:PackOptions)=>Object.keys(packDefault).every(k=>a[k as PackKey]===b[k as PackKey])
export function PacketPicker({pack,update}:{pack:PackOptions,update:(value:PackOptions)=>void}){
 const v=useV(),preset=v.prefs.packet
 const choices:Record<string,PackOptions>={setup:setupOnly,shop:packDefault,all:allRecords}
 if(preset)choices.saved={...packDefault,...preset}
 const opts={...packDefault,...pack}
 const key=Object.keys(choices).find(k=>equal(choices[k],opts))||'custom'
 const remembered=!!preset&&equal(choices.saved,opts)
 return <>
  <Select aria="Packet preset" value={key} set={k=>choices[k]&&update(choices[k])} options={[
     ['setup','Setup sheets only'],['shop','Workshop packet'],['all','Complete · with 1:1 templates'],
     ...(preset?[['saved','My selection'] as const]:[]),...(key==='custom'?[['custom','Custom packet'] as const]:[])
  ]}/>
  <Button icon={remembered?Check:Save} disabled={remembered||!Object.values(opts).some(Boolean)} onClick={()=>{v.pref({packet:opts});v.say('Selection saved for future packets.','ok')}}>{remembered?'Saved for next time':'Remember selection'}</Button>
  <small>One PDF with a linked index. Click any section on the cover to preview it. Click a sheet header to return.</small>
  {groups.map(([header,rows])=><React.Fragment key={header}>
    <b className="packetGroup">{header}</b>
    {rows.map(([field,label])=><Switch key={field} label={label} value={opts[field]} set={on=>update({[field]:on})}/>)}
  </React.Fragment>)}
  <small>Empty sections are skipped. The first pages list any holds and omitted items. Print every template at 100%.</small>
 </>
}
