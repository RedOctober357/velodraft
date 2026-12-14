import React from 'react'
import {GitCompare,Calculator,ClipboardList,Archive,Scale,Radius,LibraryBig} from 'lucide-react'
import {ModalBox,Button} from './Controls'
import {useV} from './studio'
import {Offcuts,ScaleLogView} from './Measurements'
import {CompareBuilds} from './CompareBuilds'
import {Costing} from './Costing'
import {Fabrication} from './Fabrication'
import './build.css'

const tabs=[
 ['measure','Test bends',Radius,Offcuts],
 ['weigh','Scale log',Scale,ScaleLogView],
 ['assemblies','Compare builds',GitCompare,CompareBuilds],
 ['costs','Estimate',Calculator,Costing],
 ['traveler','Fabrication',ClipboardList,Fabrication],
] as const
export function BuildDesk(){
 const v=useV(),active=tabs.find(([id])=>v.modal===id)??tabs[0]
 const Tab=active[3]
 React.useEffect(()=>{if(v.sub.startsWith('desk-'))v.setSub('')},[v.sub])
 return <ModalBox wide title="Build tools" tag={v.doc.name+'  /  Rev '+v.doc.revision} extra="buildDesk" foot={<>
   <Button icon={LibraryBig} onClick={()=>v.setModal('dies')}>Bending dies</Button>
   <Button icon={Archive} onClick={()=>v.setModal('workshop')}>Shop backups</Button>
   <span className="grow"/><small>Private shop records on this PC</small>
   <Button kind="primary" onClick={v.dismiss}>Done</Button>
 </>}>
  <nav className="buildTabs" aria-label="Build tools">{tabs.map(([key,name,Icon])=>
   <button key={key} aria-pressed={key===v.modal} onClick={()=>v.setModal(key)}><Icon size={16}/>{name}</button>)}</nav>
  <div className="buildBody" key={active[0]}><Tab/></div>
 </ModalBox>
}
