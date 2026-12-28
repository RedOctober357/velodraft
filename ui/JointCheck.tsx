import React,{useEffect,useMemo,useState} from 'react'
import {Check,ChevronRight,FileDown,Printer,RotateCcw,ScanSearch,TriangleAlert} from 'lucide-react'
import {useV} from './studio'
import {rpc,errorText,saveOutput} from './bridge'
import {Button,Hint,ModalBox,NumberBox,Select,Segment,Switch} from './Controls'
import {profile,Doc,shopName} from './types'
import {compact} from './math'
import {PairReview,pairSheets} from './PairReview'
import './pair.css'
import {Rim} from './Rim'
import {JointOption,JointTrials,side,sideOf,bEnd,checkMM,formatCheck,labelOf,differences,compareJoint,sideIssues,trialSheet} from './jointReview'
import {focusOn} from './print/contact'
import {receive} from './shop'
import {pdfFile} from './print/pdf'
import './joints.css'

function Compare({r,opt,id,view,setView}:{r:JointTrials,opt?:JointOption,id:string,view:string,setView:(s:string)=>void}){
 const v=useV(),top=v.g.ssMount==='topTube',a=bEnd(r.current,view),b=opt&&bEnd(opt,view)
 const before=sideOf(r.current,view),after=opt&&sideOf(opt,view)
 const opposite=opt??r.current,issues=sideIssues(r,opposite)
 const list=compareJoint(r,opposite,view,top)
 const face=before.ends.find(p=>p.end==='A')
 const extra=opposite.issues.filter(i=>i.text!==b?.issue&&!i.target?.startsWith('cut/'))
 const pair=id.slice(0,2)
 return <div className="jointInspect" key={id}>
  <div className="jointCap">
   <div><b>{pair==='cs'?'Chainstay':'Seatstay'} · {a?'B to '+receive(a.into):'B joint'}</b>
    <span>{opt?'Compare the same end before and after the proposed change.':'This view uses the current drawing.'}</span></div>
   <Segment value={view} onChange={setView} options={[[pair,'Drive'],[pair+'L','Non-drive']]} label="Compare side"/>
  </div>
  {a?<><div className={'jointMaps'+(b?'':' noAfter')}>
   <Rim p={a} title={'Current · '+side(view)} compact/>
   {b?<Rim p={b} title="Proposed" compact/>:
    <div className="mapHint">
      <strong>{!r.attached?'B joint unavailable':r.already?'Current layout meets the search criteria':'No matching position'}</strong>
      <p>{!r.attached?'Review the actual receiver.':a.issue?focusOn(a):'Try a different position in Custom or change the minimum straight.'}</p>
    </div>}
  </div>
  <div className="jointKey"><span className="jointStripe"/> Single up at 12 <span className="jointStripe twin"/> Double toward drive at 9 <span>Look into B · inspection only</span></div>
  </>:<Hint warning>End B has no modeled notch. For a yoke or separate tab, check the drawing and actual joint. The bend editor can still adjust the straight to the datum.</Hint>}
  {!before.form&&<Hint warning>{r.current.issues.find(i=>i.area===view&&i.target==='bend')?.text||'Resolve the current bends to inspect the contour.'}</Hint>}
  {a?.issue&&before.form&&<div className="jointCause"><TriangleAlert size={15}/><span>{a.issue} {focusOn(a)}</span></div>}
  {face?.issue&&<Hint warning>End A · {face.issue} <button type="button" className="linkBtn" onClick={()=>{v.setStay(view);v.setModal('flange')}}>Check flange</button></Hint>}
  <div className="checkColumns">
   <div className="jointTable">
    <table><thead><tr><th>Measure · mm</th><th>Current</th><th>Proposed</th><th>Min.</th></tr></thead>
    <tbody>{list.map(([title,u,w,min,unit])=>{
      const value=(n:number|null)=>n==null?'—':formatCheck(n)+(unit||'')
      const cls=(n:number|null)=>n!=null&&min!=null&&n<min-1e-5?(n<0?'negative':'short'):''
      return <tr key={title}><td>{title}</td><td className={cls(u)}>{value(u)}</td><td className={opt?cls(w)||'trialValue':''}>{opt?value(w):'—'}</td><td>{min==null?'—':compact(min)}</td></tr>
    })}</tbody></table>
   </div>
   <div className="checkNotes">
    <h4>{opt?'Proposed changes':'Current position'}</h4>
    {opt?<><strong>{differences(opt,top)}</strong>
    <p>{opt.affected.length>1?'Changes both stays.':'Changes '+side(opt.affected[0]||id).toLowerCase()+' only.'} {opt.patch.tubes?(before.profile==='feed'?'Keeps the dies, angles and rotations.':'Keeps die radii and offsets. Angles may change.'):'Keeps the bend inputs.'}</p></>:<p>Try a different distance from center. The drawing stays unchanged until you apply a proposal.</p>}
    {issues.length?<div className="checkAlerts">{issues.map(w=><span key={w}>{w}</span>)}</div>:
      r.attached&&<p className="jointPass">Modeled gaps meet {compact(r.target)} mm. Verify stock, fittings and tooling on the frame.</p>}
    <small>¹ Between tips or to the opposite datum. Add finishing stock. ² Full width before notching.</small>
   </div>
  </div>
  {extra.length>0&&<details className="jointFlags" open={extra.some(x=>x.level==='error')}><summary>{extra.length} {opt?'proposed':'current'} frame {extra.length===1?'check':'checks'}</summary>{extra.map((item,i)=><p key={i}>{item.text}</p>)}</details>}
  {after?.closed&&after.ends.every(p=>p.end!=='A')&&<small>End A is a dropout datum. Check actual hardware, tabs and workholding stock before cutting.</small>}
 </div>
}
const ids=['cs','csL','ss','ssL']
export function JointCheck(){
 const v=useV(),{doc,g}=v
 const [paired,toggle]=useState(v.modal==='pairReview')
 const [id,pick]=useState(v.stay),[view,see]=useState(v.stay),[mode,change]=useState('search')
 const cs=id.startsWith('cs'),top=g.ssMount==='topTube'
 const [step,setStep]=useState(.5),[range,setRange]=useState(32),[clear,setClear]=useState(20),[bends,allow]=useState(true)
 const [root,setRoot]=useState(cs?g.csRoot:g.ssRoot),[station,setStation]=useState(g.ssDrop)
 const [index,select]=useState(-1),[busy,work]=useState(false),[review,ack]=useState<JointOption>()
 const [answer,show]=useState<{doc:Doc,key:string,r?:JointTrials,error?:string}>()
 const manual=mode==='manual'
 const args=useMemo(()=>({tube:id,step,range,clear,bends,manual:manual?{root,station}:null}),[id,step,range,clear,bends,manual,root,station])
 const key=JSON.stringify(args)
 const data=answer?.doc===doc&&answer.key===key?answer:undefined
 const r=data?.r
 useEffect(()=>{
   let active=true
   const task=setTimeout(()=>rpc<JointTrials>('stay_trials',{design:doc.design,...args}).then(result=>{
     if(!active)return
     select(-1);ack(undefined);show({doc,key,r:result})
   }).catch(e=>{if(active)show({doc,key,error:errorText(e)})}),85)
   return()=>{active=false;clearTimeout(task)}
 },[doc,key])
 const choice=r?.options[index]??r?.options.find(t=>t.applicable&&t.meetsGap)??r?.options.find(t=>t.applicable)??r?.options[0]
 const warning=!!(choice?.applicable&&r&&sideIssues(r,choice).length)
 const valid=choice?.applicable&&(!warning||review===choice)
 const reset=(tube:string)=>{
   pick(tube);see(tube);change('search');select(-1);ack(undefined)
   setRoot(tube.startsWith('cs')?g.csRoot:g.ssRoot);setStation(g.ssDrop)
 }
 const save=async()=>{
   if((!choice&&!paired)||!r||busy)return
   work(true)
   try{
    const ctx={...v.data,print:v.prefs.print,shop:v.prefs.shop}
    const pages=paired?pairSheets(ctx,r,choice):r.current.rows.filter(x=>bEnd(r.current,x.id)&&bEnd(choice!,x.id)).map(x=>trialSheet(ctx,r,choice!,x.id))
    const bytes=await pdfFile(pages,doc,'Stay comparison')
    if(await saveOutput(doc.name+' '+(cs?'chainstay':'seatstay')+' trial','pdf',bytes))v.say('Comparison saved. The drawing is unchanged.','ok')
   }catch(e){v.problem(e)}finally{work(false)}
 }
 const apply=()=>{
   if(!choice||!valid||busy)return
   v.setStay(id);v.patch(choice.patch,true,doc);v.dismiss()
 }
 const hold=(t:string)=>!v.s.tubes[t].pattern_ok?' · Hold':''
 return <ModalBox units title="Compare stay options" wide extra="jointDialog" tag="Trial · original stays unchanged" foot={<>
   <Button icon={Printer} onClick={()=>{v.setSub('Contacts|'+view);v.setModal('export')}} disabled={!r||!sideOf(r.current,view).ends.length}>Current joint PDF</Button>
   <Button icon={FileDown} onClick={save} disabled={busy||!r||(!paired&&!choice)}>{paired?'Pair PDF':'Comparison PDF'}</Button>
   <span className="grow"/>{warning&&<label className="jointAccept"><input type="checkbox" checked={review===choice} onChange={e=>ack(e.currentTarget.checked?choice:undefined)}/>Use with warnings</label>}
   <Button onClick={v.dismiss}>Cancel</Button>
   <Button icon={Check} kind="primary" disabled={busy||!valid} onClick={apply}>Apply to {choice?.affected.length===1?'one stay':'both stays'}</Button>
 </>}>
  <div className="jointLayout">
   <div className="jointInputs">
    <Segment label="Joint view" value={paired?'pair':'rim'} onChange={k=>toggle(k==='pair')} options={[[ 'rim','Joint detail'],['pair','Review pair']]}/>
    <Select value={id} set={reset} label="Stay to adjust" options={ids.map(t=>[t,shopName(t)+hold(t)] as const)}/>
    <Segment label="Trial method" value={mode} onChange={k=>{if(k==='manual'&&choice){setRoot(choice.root);setStation(choice.station??g.ssDrop)}change(k)}} options={[[ 'search','Find options',ScanSearch],['manual','Custom']]}/>
    <div className="jointFields">
     {manual?<><NumberBox label="From center plane" min={0} max={200} step={step} v={root} set={setRoot}/>
       {!cs&&<NumberBox label={top?'Forward on top tube':'Drop from reference'} min={-500} max={1000} v={station} step={step} set={setStation}/>}
      </>:<>
       <NumberBox label="Search up to" v={range} set={setRange} min={0} max={50}/>
       <Select label="Step" inline value={String(step)} set={v=>setStep(+v)} options={[['0.5','0.5 mm'],['1','1 mm'],['2','2 mm']]}/>
      </>}
     <NumberBox label="Min. straight after cut" v={clear} set={setClear} min={0} max={200}/>
     <small>Measured inside B, from the deepest point of the cut to the last bend. Check die grip separately.</small>
     {!!profile(doc.design,id).bends.length&&<Switch label="Allow bend movement" value={bends} set={allow} sub="Keep radii and dropout offsets."/>}
    </div>
    {r&&<div className="jointResults">
     <div className="jointResultsCap"><b>{manual?'Custom preview':'Options'}</b><span>{r.tried} checked</span></div>
     {r.options.map((o,i)=><button key={i} type="button" className={'jointOption'+(o===choice?' selected':'')} onClick={()=>{select(i);ack(undefined)}} aria-pressed={choice===o}>
       <div><strong>{labelOf(o)}</strong><span>{differences(o,top)}</span><small className={o.applicable&&o.meetsGap?'':'warn'}>{o.applicable?'Min. gap '+checkMM(o.minGap):'Hold · review only'}</small></div><ChevronRight size={15}/>
     </button>)}
     {!r.options.length&&<small>{!r.attached?'No modeled receiver.':manual?'Enter a different position.':r.already?'No adjustment needed. Try Custom to compare another position.':'No alternative met the joint constraints. Try Custom, check the bends or review the actual receiver.'}</small>}
    </div>}
    <div className="jointDirection"><small>{cs?'Search moves the BB attachment inward.':'Search moves the stay inward or shifts its attachment along the receiver.'} Shared attachment values move both sides.</small></div>
    <Button icon={RotateCcw} kind="subtle" onClick={()=>{reset(id);setStep(.5);setRange(32);setClear(20);allow(true)}}>Reset trial</Button>
   </div>
   {data?.error?<div className="jointInspect"><Hint warning>{data.error}</Hint></div>:r?
    paired?<PairReview r={r} opt={choice} inspect={id=>{see(id);toggle(false)}}/>:<Compare r={r} opt={choice} id={id} view={view} setView={see}/>:<div className="pending" role="status">Checking bends, joint surfaces and clearances…</div>}
  </div>
 </ModalBox>
}
