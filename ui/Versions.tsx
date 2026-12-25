import React,{useState} from 'react'
import {ExternalLink,History} from 'lucide-react'
import {Button,Hint,ModalBox,Select} from './Controls'
import {useV} from './studio'
import {rpc} from './bridge'
import history from './releases.json'
import './versions.css'

export function Versions(){
 const v=useV(),[since,set]=useState('all')
 const n=history.findIndex(r=>r.version===since)
 const updates=n<1?history:history.slice(0,n)
 const caution=n<0||/^1\.0\.0-rc\.[1-4]$/.test(since)
 return <ModalBox title="What’s new" tag={'Installed · '+v.state.version+' · Windows x64'} extra="versionDialog" foot={<>
    <Button onClick={()=>v.setModal('updates')}>App updates</Button>
    <Button icon={ExternalLink} onClick={()=>rpc('openReleases').catch(v.problem)}>GitHub releases</Button>
    <span className="grow"/><Button kind="primary" onClick={v.dismiss}>Done</Button>
 </>}>
  <div className="versionBar"><Select label="Show changes since" inline value={since} set={set} options={[[ 'all','All versions'],...history.slice(1).map(r=>[r.version,'v'+r.version] as const)]}/>
   <small>{n<0?'All '+updates.length+' versions':updates.length+' newer '+(updates.length===1?'version':'versions')}</small></div>
  <div className="versionNotes" key={since}>
   {caution&&<Hint warning><b>Using paperwork from RC1–RC4?</b> Replace those cut lists, bend records and marking strips, including copies in old packets. A projecting miter tip could leave the blank too short. RC5 corrected the allowance.</Hint>}
   {updates.map((r,i)=><section key={r.version}>
     <div className="versionHeading"><History size={15}/><strong>{r.version}</strong>{i===0&&<b>Installed</b>}<span className="grow"/><small>{r.date} · UTC</small></div>
     <h3>{r.title}</h3>
     <ul>{r.changes.map(t=><li key={t}>{t}</li>)}</ul>
     <div className="versionBench"><b>At the bench</b><p>{r.print}</p></div>
   </section>)}
   <small>This history is included with the app. GitHub lists newer downloads. Some early previews also showed 1.0.0 in Settings. Check the original ZIP name and the newest entry above.</small>
  </div>
 </ModalBox>
}
