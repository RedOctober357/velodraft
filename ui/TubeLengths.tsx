import React,{useState} from 'react'
import {ArrowRight,Ruler,Printer,ScanLine,Cylinder,ChevronRight,GitCompare} from 'lucide-react'
import {useV} from './studio'
import {Button,ModalBox,Hint} from './Controls'
import {activeIds,Pattern,shopName,shortName,Schedule} from './types'
import {useSchedule} from './Bends'
import {usePatterns} from './Notching'
import {fmtU} from './math'
import {stripeWord,doubleWord} from './shop'
import {Arm,pathKey} from './linkage/members'
import {usePacketMotion} from './linkage/useReport'
import {LengthRow,tubeLengths,armLengths,stripeLengths} from './lengths'
import './lengths.css'

function useLengths(){
 const {unit:u,digits}=useV().prefs
 return {u,mm:(v:number|null)=>v==null?'—':fmtU(v,u,digits)}
}
export function LengthLink({id,summary=false}:{id:string,summary?:boolean}){
 const {u,mm}=useLengths()
 const v=useV()
 if(!v.s.tubes[id])return null
 const r=tubeLengths(v.data,id)
 const open=()=>{v.setSub(id);v.setModal('lengths')}
 if(!summary)return <button type="button" className="lengthLink" onClick={open}><Ruler size={14}/>Tube lengths<span className="grow"/><ChevronRight size={14}/></button>
 return <button type="button" aria-label="Tube lengths" className="lengthSummary" onClick={open}>
   <span><Ruler size={14}/>Tube lengths <small>{u}</small><ChevronRight size={14}/></span>
   <div><span>{r.bent?'Developed':'Joint span'}<b>{mm(r.developed)}</b></span>
   {r.fixed?<span>Finished<b>{mm(r.tips)}</b></span>:<>
     <span>{r.count===2?'Tip to tip':'To tip'}<b>{r.valid?mm(r.tips):'Hold'}</b></span>
     <span>{r.count===2?'Miters':'To root'}<b>{r.valid?mm(r.span):'Hold'}</b></span>
   </>}</div>
 </button>
}

function LengthDiagram({r,pats,sc,arm}:{r:LengthRow,pats?:Pattern[],sc?:Schedule,arm?:Arm}){
 const {u,mm}=useLengths()
 const len=r.developed!
 if(!r.valid||r.span==null)return <Hint warning>Check the bends and miter contours. Finished lengths are held until both ends resolve.</Hint>
 const aa=r.trimA!,ab=len-r.trimB!,ba=r.deepA!,bb=len-r.deepB!
 const rough=r.rough!=null&&(sc||arm)
 const left=rough?arm?-arm.lead:aa-(sc?.tipAFromEdge||0):aa,right=rough?arm?left+r.rough!:ab+(sc?.tipBFromEdge||0):ab
 const x=(d:number)=>34+800*(d-Math.min(0,left))/(Math.max(len,right)-Math.min(0,left))
 const rim=(side:0|1)=>{
   const p=pats?.find(p=>p.id===r.id&&p.end===(side?'B':'A'))
   const wrap=arm?.cuts[side].contact?.wrap
   if(arm&&wrap?.length){
     const edge=wrap.map(([circ,d])=>[x(side?len-d:d),52+42*circ/(arm.od*Math.PI)])
     return side?edge.reverse():edge
   }
   if(!p)return (side?[[x(ab),94],[x(ab),52]]:[[x(aa),52],[x(aa),94]])
   const pts=p.points.map(([circ,d])=>[x(side?len-d:d),52+42*circ/p.width])
   return side?pts.reverse():pts
 }
 const blue='#1d60aa',orange='#ac4a11'
 const dim=(a:number,b:number,y:number,name:string,color:string)=>{
   const w=20+name.length*6.6
   return <g fill={color}><path d={`M${x(a)} ${y-5}v10m0 -5H${x(b)}m0 -5v10`} stroke={color} strokeWidth="1.2"/>
    <rect x={(x(a)+x(b)-w)/2} y={y-9} width={w} height="18" fill="var(--base)"/>
    <text x={(x(a)+x(b))/2} y={y+4.5} fontSize="12.5" textAnchor="middle" fontWeight={650}>{name}</text></g>
 }
 return <svg viewBox="0 0 868 136" className="lengthDiagram" aria-label="Developed tube length with end cuts, tips and deepest points">
    <rect x={x(left)} y="52" width={Math.max(.001,x(right)-x(left))} height="42" fill="var(--surface)" stroke="var(--grid)" strokeDasharray="3 3"/>
    <polygon points={[...rim(0),...rim(1)].map(v=>v.join(',')).join(' ')} fill="var(--tint)" stroke={blue} strokeWidth="1.4"/>
    {[[aa,blue],[ab,blue],[ba,orange],[bb,orange]].map(([t,c],i)=><line key={i} x1={x(+t)} x2={x(+t)} y1={i<2?36:51} y2={i<2?96:118} stroke={String(c)} strokeWidth="1.5" strokeDasharray={i<2?'':'4 2'}/>)}
    {rough&&dim(left,right,12,(r.fixed?'Finished ':'Rough cut ')+mm(r.rough),'var(--muted)')}
    {dim(aa,ab,35,(r.count===2?'Tip to tip ':r.count?'Tip to end ':'Overall ')+mm(r.tips),blue)}
    {r.count>0&&dim(ba,bb,118,(r.count===2?'Miter to miter ':'Root to end ')+mm(r.span),orange)}
    <text x="13" y="78" fontSize="15" fontWeight="700" fill="var(--ink)">{arm?.code[0]||'A'}</text>
    <text x="855" y="78" fontSize="15" textAnchor="end" fontWeight="700" fill="var(--ink)">{arm?.code[1]||'B'}</text>
    <text x="434" y="78" fontSize="12" fontWeight="600" textAnchor="middle" fill="var(--ink)">{r.bent?'Straightened centerline':'Along tube'} · {mm(len)} {u}</text>
 </svg>
}

export function TubeLengths(){
 const {u,mm}=useLengths()
 const v=useV(),runs=useSchedule(),pats=usePatterns()
 const list=activeIds(v.doc.design,v.s).map(id=>tubeLengths(v.data,id,runs[id]))
 const {motion,error}=usePacketMotion(v.doc)
 const arms=motion?.armTubes??v.s.motion?.armTubes??[]
 list.push(...arms.map(armLengths))
 const [pick,select]=useState(v.sub||v.id)
 const current=list.find(r=>r.id===pick)||list[0]
 const {id}=current,arm=arms.find(m=>pathKey(m)===id),run=runs[id],stripes=!arm&&pats&&stripeLengths(current,pats)
 const open=()=>{v.dismiss();if(arm){v.go('Suspension');v.setSub('suspension-members|'+id)}else{v.setId(id);v.inspect('Tubes')}}
 return <ModalBox units wide title="Tube lengths" tag={'Workshop  /  '+(u==='in'?'inches':'millimeters')} extra="lengthDialog" foot={<>
    <Button icon={Printer} onClick={()=>{v.setSub('Cut');v.setModal('export')}}>Cut list PDF</Button><Button icon={GitCompare} onClick={()=>v.setModal('cutChanges')}>Cut changes</Button><div className="grow"/>
    {arm?<Button icon={Cylinder} onClick={()=>{v.setSub(id);v.setModal('rack')}}>Stock planner</Button>:!!current.count&&<Button icon={ScanLine} onClick={()=>{v.dismiss();v.setNotch(id);v.go('Notching')}}>Notching</Button>}
    <Button icon={Cylinder} onClick={open}>{arm?'Edit arm':'Edit tube'}</Button>
    <Button kind="primary" onClick={v.dismiss}>Done</Button>
 </>}>
 <div className="lengthBody">
   <div className="lengthFocus">
    <div className="lengthHeading"><h3>{shopName(id)}</h3><span>{!arm&&'A · '}{current.ends[0]}</span><ArrowRight size={13}/><span>{!arm&&'B · '}{current.ends[1]}</span>
     <div className="grow"/>
     {current.count>0&&<small>Cut depth · {arm?.code[0]||'A'} {mm(current.a)} / {arm?.code[1]||'B'} {mm(current.b)} {u}</small>}
    </div>
    {arm&&current.valid&&!arm.cuts[0].contact?.wrap?.length?<Hint warning={!!error}>{error||'Loading the two cut contours…'}</Hint>:<LengthDiagram r={current} sc={run} pats={pats} arm={arm}/>}
    {arm&&<div className="alongMarks"><span>Raw {arm.code[0]} at zero</span>
      <span>Pivot line <b>{mm(arm.projected)}</b></span><span>Lead <b>{mm(arm.lead)}</b></span>
      <span>Tail <b>{mm(arm.tail)}</b></span><span>Center trim <b>{mm(arm.wrapReady?arm.centerTrim:null)}</b></span></div>}
    {stripes&&<div className="alongMarks"><span>Along a single line</span>
      {[stripeWord(id),doubleWord(id),'opposite single','opposite double'].map((word,i)=><span key={i}>{word} <b>{mm(stripes[i])}</b></span>)}</div>}
    {current.datum&&<Hint warning>An unmodeled end stops at the joint datum. Verify the actual dropout, yoke or support before using the finished lengths.</Hint>}
    {current.warning&&<Hint warning>{arm?current.warning:'Review '+current.warning.toLowerCase()+' before cutting.'} {run?.error}</Hint>}
   </div>
   <div className="lengthTable scroll">
    <table className="table">
     <thead><tr>{['Tube','3D chord','Developed','Tip to tip','Miter to miter','Rough cut','Usable stock','Check'].map(h=><th key={h}>{h}</th>)}</tr></thead>
     <tbody>{list.map(r=><tr key={r.id} data-length={r.id} aria-selected={current.id===r.id} onClick={()=>select(r.id)}>
     <td><button type="button" onClick={()=>select(r.id)}>{r.name}</button></td>
     {[r.chord,r.developed,r.tips,r.count?r.span:null,r.rough,r.usable].map((n,i)=><td key={i}>{mm(n)}{r.count===1&&(i===2||i===3)&&n!=null?' *':''}</td>)}
     <td>{r.status}</td>
    </tr>)}</tbody>
   </table></div>
   <div className="lengthLegend">
    <p><b>Chord</b> is straight between joint centers. <b>Developed</b> follows the centerline through bends. <b>Tip to tip</b> spans the longest edges. <b>Miter to miter</b> spans the deepest points, even on different sides.</p>
    <p><b>* One miter</b> uses the opposite end or datum. <b>Rough cut</b> includes allowances and projecting tips. <b>Usable stock</b> excludes loss. A dash means unavailable or inapplicable.</p>
   </div>
 </div>
 </ModalBox>
}
