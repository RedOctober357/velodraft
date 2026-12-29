import {usePacketMotion} from './linkage/useReport'
import React from 'react'
import {ArrowUpRight,CheckCircle2,ChevronRight,Cylinder,TriangleAlert,ScanLine,Route,Printer,Drill,UnfoldHorizontal,Component,Plus,Settings2} from 'lucide-react'
import {Button,Metric} from './Controls'
import {MiniBike} from './Canvas'
import {WeightCard} from './Weights'
import {useV} from './studio'
import {activeIds,shopName} from './types'
import {fmt,fmtU,compact} from './math'
import {gapKey,hardware} from './print/gaps'

export function ProjectOverview(){
 const v=useV(),{s,m,prefs,doc,g}=v
 const ids=activeIds(doc.design,s),tubes=ids.map(id=>s.tubes[id])
 const warnings=s.issues.length+doc.sourceWarnings.length
 const holds=s.issues.filter(e=>e.level==='error')
 const first=holds[0]?.text||s.issues[0]?.text||doc.sourceWarnings[0]
 const count=tubes.reduce((n,t)=>n+t.bends.length,0)
 const bosses=s.mounts.reduce((n,t)=>n+t.marks.length,0)
 const ports=s.routes.filter(t=>t.spec.enabled).length
 const {motion,error}=usePacketMotion(doc)
 const worst=motion?.gaps.slice(0,4)||[],maxGap=Math.max(5,...worst.map(q=>Math.abs(q.value)))
 const gaps=[...s.gaps].filter(c=>c.valid).sort((a,b)=>a.gap-b.gap).slice(0,4)
 const longest=Math.max(5,...gaps.map(c=>Math.abs(c.gap)))
 const open=(name:string)=>{v.setSub(name);v.setModal('export')}
 const dim=(key:string,title:string)=><Metric name={title} unit={prefs.unit} value={fmtU(m[key],prefs.unit,prefs.digits)}/>
 const item=(I:any,label:string,hint:string,fn:()=>void)=><button className="reportRow" onClick={fn}><i><I size={18}/></i><span>{label}<small>{hint}</small></span><ChevronRight size={16}/></button>
 return <div className="reportDesk">
   <div className="reportTitle"><div><h1>{doc.name}</h1><button title="Edit project details" onClick={()=>v.setModal('name')}>Revision {doc.revision||'—'} · {v.dirty?'Unsaved changes':v.path?'Saved locally':v.data.source?'Imported copy':'Working copy'} <Settings2 size={13}/></button></div>
    <div className="grow"/><Button icon={Component} onClick={()=>v.inspect('Library')}>Components</Button><Button kind="primary" icon={Printer} onClick={()=>open('Pack')}>Workshop packet</Button>
   </div>
   <div className="reportBoard">
    <div className="reportColumn">
     <section className="reportCard projectArt">
       <div className="reportHead"><h2>Frame geometry</h2><button onClick={()=>v.inspect('Geometry')}>Edit geometry <ArrowUpRight size={15}/></button></div>
       <button className="projectFigure" aria-label="Open bike drawing" onClick={()=>v.inspect('Geometry')}><MiniBike scene={v.data} uid="overview"/></button>
       <div className="reportNums">{dim('reach','Reach')}{dim('stack','Stack')}{dim('wheelbase','Wheelbase')}{dim('bbHeight',g.bbPresent?'BB height':g.footrestWidth?'Footrest height':'Datum height')}</div>
     </section>
     <section className="reportCard">
       <div className="reportHead"><h2>Closest clearances</h2><button onClick={()=>v.go('Clearance')}>See all <ArrowUpRight size={15}/></button></div>
       <div className="gapList">{gaps.map(c=><button key={gapKey(c)} className="gapFigure" onClick={()=>{v.selectGap(gapKey(c));v.go('Clearance')}}>
          <span>{shopName(c.id)}<small>{hardware(v.data,c)}</small></span><i><span style={{width:Math.min(100,Math.abs(c.gap)/longest*100)+'%',background:c.gap<0?'var(--error)':c.gap<g.minGap?'#cd841c':undefined}}/></i>
          <b className={c.gap<0?'overlap':''}>{c.gap<0?'Overlap ':''}{fmt(Math.abs(c.gap),2)} mm</b><ChevronRight size={15}/>
       </button>)}{worst.map(q=><button key={q.check+q.side} className="gapFigure" onClick={()=>v.go('Clearance')}>
         <span>{q.check}<small>{q.side} · {fmt(q.compression,1)} mm shock</small></span><i><span style={{width:Math.min(100,Math.abs(q.value)/maxGap*100)+'%',background:q.value<0?'var(--error)':q.value<q.minimum?'#cd841c':undefined}}/></i>
         <b className={q.value<0?'overlap':''}>{fmt(q.value,2)} mm</b><ChevronRight size={15}/>
       </button>)}{!gaps.length&&!worst.length&&<p>{error||(s.motion?'Checking the suspension sweep…':'Review stay profiles to calculate these gaps.')}</p>}</div>
       <small>Target {compact(doc.design.linkage?.hardware.minimum??g.minGap)} mm. Check actual parts and allow for flex.</small>
     </section>
    </div>
    <div className="reportColumn">
     <section className="reportCard">
       <div className="reportHead"><h2>Design checks</h2><button onClick={()=>v.setModal('issues')}>Review <ArrowUpRight size={15}/></button></div>
       <button className={'reportCheck'+(warnings?' review':'')} onClick={()=>v.setModal('issues')}>
        {warnings?<TriangleAlert size={20}/>:<CheckCircle2 size={20}/>}
        <div><b>{warnings?holds.length+' held · '+(warnings-holds.length)+' to review':'No conflicts found'}</b>
        <small>{first||'Check the workshop packet for setup warnings.'}</small></div>
       </button>
     </section>
     <WeightCard/>
     <section className="reportCard reportActions">
      <div className="reportHead"><h2>In the workshop</h2></div>
      {item(Cylinder,'Tube stock',tubes.length+' tubes · '+count+' bends',()=>open('Cut'))}
      {s.motion?item(Route,'Suspension study',fmt(m.rearTravel)+' mm rear · '+fmt(m.progression)+'% progression',()=>open('Suspension')):item(Route,'Stay Slayer','Paired miters and spacer size',()=>v.setModal('slayer'))}
      {item(Drill,'Notching','Saw sizes, wraps and guides',()=>v.go('Notching'))}
      {item(UnfoldHorizontal,'Jig setup',compact(g.hubWidth)+' mm rear hub',()=>v.go('Fixture'))}
     </section>
     <section className="reportCard reportActions">
      <div className="reportHead"><h2>Frame fittings</h2></div>
      {item(Plus,'Bottle and cargo bosses',bosses+' centers in the drawing',()=>v.setModal('mounts'))}
      {item(ScanLine,'Guides and ports',ports+' active fittings',()=>v.setModal('routes'))}
     </section>
    </div>
   </div>
 </div>
}
