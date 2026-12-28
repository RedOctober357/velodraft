import React,{useState} from 'react'
import {ArrowRight,ArrowLeft,FileDown,TriangleAlert,CircleCheck,ScanLine,RotateCcw,ArrowUpRight,ArrowDownRight} from 'lucide-react'
import {Button,Hint,ModalBox,Select,Segment} from './Controls'
import {useV} from './studio'
import {activeIds,shopName} from './types'
import {clock} from './math'
import {angleValue,angleLabel,ang,receiverOffset,sawSize,sawRange,sawNote,tipAngle,stripeWord,doubleWord} from './shop'
import {passes,Pass,actionAt,assess,emptyObservation,End,Observation,labelAt,tagAt,fromClock,clockPair} from './passPlan'
import {passDrawing,passSheet,tiltChange,passTitle} from './print/passes'
import {SheetPreview} from './print/svg'
import {pdfFile} from './print/pdf'
import {saveOutput} from './bridge'
import {ProfileOnly} from './Mill'
import {useShopCuts} from './Notching'
import './passes.css'

function MarkTime({label,value,set}:{label:string,value:string,set:(n:string)=>void}){
 return <div className="markTime">
  <label><span>{label}</span><input type="text" aria-label={label} placeholder="h:mm" maxLength={5} spellCheck={false} autoComplete="off" value={value} onChange={e=>set(e.target.value)}/></label>
  <div>{['12','3','6','9'].map(n=><button type="button" key={n} aria-label={label+' at '+n} onClick={()=>set(n+':00')}>{n}</button>)}</div>
 </div>
}
function ReadMarks({row:t}:{row:Pass}){
 const [o,set]=useState<Observation>(emptyObservation)
 const result=assess(t,o),ok=result.state==='match',waiting=result.state==='unset'||result.state==='incomplete'
 const Icon=ok?CircleCheck:waiting?ScanLine:TriangleAlert
 return <div className="readMarks">
  <div className="markTop"><h3>Check my marks</h3><span>Enter what you see looking into the cut end.</span><span className="grow"/>
   <Button kind="subtle" icon={RotateCcw} onClick={()=>set(emptyObservation)}>Clear readings</Button></div>
  <div className="markGrid">
    <div><span>End at cutter</span><Segment label="Observed end" value={o.end||''} onChange={v=>set({...o,end:v||undefined})} options={[['A','A'],['B','B']]}/></div>
    <MarkTime label="Single stripe" value={o.single} set={single=>set({...o,single})}/>
    <MarkTime label="Double stripe" value={o.double} set={double=>set({...o,double})}/>
    <div><span>{t.bent?'Local straight':'Free end'} at right</span><Segment label="Observed tilt" value={o.tilt||''} onChange={v=>set({...o,tilt:v||undefined})} options={[['Up','Up',ArrowUpRight],['Level','Level',ArrowRight],['Down','Down',ArrowDownRight]]}/></div>
  </div>
  <div className={'markReport '+(ok?'match':waiting?'prompt':'review')} role="status"><Icon size={18}/><div><b>{result.title}</b><p>{result.note}</p></div></div>
 </div>
}
export function PassStep({row:t,prior,local=false}:{row:Pass,prior?:Pass,local?:boolean}){
 const {s,p}=t,v=useV(),[display,displayAs]=useState(v.prefs.shop.angle==='off')
 const off=local?display:v.prefs.shop.angle==='off'
 const why=sawNote(p,s,false,v.prefs.unit,v.prefs.digits)
 const change=tiltChange(t)
 return <div className="passStage">
   <div className="passHeadline"><h3>{passTitle(t)}</h3><span className="grow"/>{!t.manual&&change&&<span className={'passBadge'+(t.flip?' flip':'')}>{change} · {t.oldTilt} to {t.tilt.toLowerCase()}</span>}</div>
   <div className="passMove"><b>{tagAt(t)}</b><span>{actionAt(t)}</span></div>
   {t.manual?<ProfileOnly p={p} s={s}/>:<>
    <SheetPreview className="passDiagram" sheet={passDrawing(t,174,66,off)}/>
    <div className="passNumbers">
     <button type="button" title="Switch angle reference" onClick={()=>local?displayAs(!off):v.setShop({angle:off?'included':'off'})}><span>{p.trial?.diameter?'Effective · ':''}{angleLabel(off)}</span><b>{angleValue(s,off)}</b><small>{angleValue(s,!off)} {angleLabel(!off)}</small></button>
     <div><span>Hole saw</span><b>{sawSize(p,s)}</b><small>{sawRange(s,v.prefs.unit,v.prefs.digits)||receiverOffset(s,v.prefs.unit,v.prefs.digits)}</small></div>
     <div><span>Stripe angles · single / double</span><b>{ang(s.stripe,2)}° / {ang(s.drive,2)}°</b><small>Longest tip at {clock(tipAngle(p,s))}</small></div>
    </div>
    {prior&&t.roll!=null&&<div className="passClocks"><span>{prior.code}</span><b>{clockPair(prior)}</b><ArrowRight size={14}/>
     {t.move==='swap'&&Math.abs(t.roll)>=.005&&<><span>After turn</span><b>{fromClock(t)}</b><ArrowRight size={14}/></>}
     <span>{t.code}</span><b>{clockPair(t)}</b><span>{t.move==='swap'&&Math.abs(t.roll)<.005?'View changes · No extra roll':Math.abs(t.roll)<.005?'Roll unchanged':'Roll '+t.rollText}</span><span>Single / double</span></div>}
    {(why||p.approximation)&&<div className="passCaution">{why} {p.approximation?'Check the local section against the part.':''}</div>}
    <ReadMarks row={t}/>
   </>}
 </div>
}
export function PassOrder(){
 const v=useV(),{doc,s,prefs,notch}=v,cuts=useShopCuts()
 const [start,setStart]=useState<End>('A'),[index,setIndex]=useState(0),[saving,setSaving]=useState(false)
 const list=cuts?activeIds(doc.design,s).filter(i=>cuts.pats.some(p=>p.id===i)):[]
 const id=list.includes(notch)?notch:list[0],tube=s.tubes[id]
 const plan=cuts&&tube?passes(tube,cuts.pats,!!tube.bends.length,start):undefined
 const rows=plan?.rows||[],t=rows[index]||rows[0],pos=t?t.step-1:0
 const choose=(id:string)=>{v.setNotch(id);v.setEnd('A');setStart('A');setIndex(0)}
 const save=async()=>{
   if(!plan||!cuts||saving)return
   setSaving(true)
   try{
    const q=passSheet({...v.data,shop:prefs.shop,print:prefs.print},cuts.pats,id,plan.from)
    const label=[doc.name,'Rev',doc.revision,shopName(id),'Pass order',plan.from+' first'].join(' ')
    const out=await saveOutput(label,'pdf',await pdfFile([q],doc,label))
    if(out)v.say('Pass order saved','ok')
   }catch(e){v.problem(e)}finally{setSaving(false)}
 }
 return <ModalBox units title="Pass order" tag="Notching   /   Vertical spindle" wide extra="passModal" foot={<>
   <Button icon={FileDown} disabled={!plan||saving} onClick={save}>Pass order PDF</Button>
   <span className="grow"/>
   {rows.length>1&&<><Button icon={ArrowLeft} disabled={pos===0} onClick={()=>setIndex(pos-1)}>Previous pass</Button>
    <Button kind={pos===rows.length-1?'':'primary'} disabled={pos===rows.length-1} onClick={()=>setIndex(pos+1)}>Next pass <ArrowRight size={15}/></Button></>}
   <Button onClick={v.dismiss} kind={pos+1>=rows.length?'primary':''}>Done</Button>
 </>}>
   {!plan?<div className="pad">{cuts?'No notched ends in this design.':'Reading the current mill setups…'}</div>:
   <div className="passLayout">
    <div className="passSide">
      <Select aria="Pass order tube" value={id} set={choose} options={list.map(i=>[i,shopName(i)] as const)}/>
      {plan.ends.length>1&&<Segment label="First end" value={plan.from} options={[['A','A first'],['B','B first']]} onChange={end=>{setIndex(0);setStart(end)}}/>}
      <div className="passList">{rows.map(r=><button type="button" key={r.code} aria-pressed={r.code===t.code} onClick={()=>setIndex(r.step-1)}>
        <b>{r.code}</b><div><strong>{r.receiver}</strong><span>{tagAt(r)}{r.move!=='start'&&!r.manual&&<> · <span style={{whiteSpace:'nowrap'}}>{r.rollText}</span></>}</span>
        {r.manual?<em>Check contour</em>:<em className={r.flip?'reversed':''}>{labelAt(r)}{r.flip?' · Reverses':''}</em>}</div>
      </button>)}</div>
      <div className="passKey"><b>Mark the installed position</b>
       <span><i className="stripe single"/>{id.startsWith('fb')?'Use the jig marks':`Single on the ${stripeWord(id)} face`}</span>
       <span><i className="stripe double"/>{id.startsWith('fb')?'Pair at each end':`Double toward ${doubleWord(id)}`}</span>
       <p>From the saw toward the stock, 3 faces you, 6 faces the table and 9 faces away. Triangles mark long tips.</p>
       {plan.bent&&<p>Mark each straight separately. No roll is inferred through bends.</p>}
       <p>Confirm the full mill sheet and actual stock. Check fit on an offcut.</p>
      </div>
    </div>
    <div className="passBody" key={id+start+(t?.code||'')}>
      {plan.holds.length>0&&<div className="pad stack"><h3>Hold this tube</h3>{plan.holds.map((s,i)=><Hint warning key={i}>{s}</Hint>)}<p>Resolve the end geometry before using a pass order.</p></div>}
      {plan.alerts.map((s,i)=><Hint warning key={i}>{s}</Hint>)}
      {t&&<PassStep row={t} prior={rows[pos-1]}/>}
    </div>
   </div>}
 </ModalBox>
}
