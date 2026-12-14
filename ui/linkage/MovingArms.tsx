import React,{useState} from 'react'
import {ArrowRight,ChevronRight,Download,FileText,PenTool,RotateCcw,RotateCw,TriangleAlert} from 'lucide-react'
import {useV} from '../studio'
import {Button,Select,Hint,Segment,Switch} from '../Controls'
import {compact,fmt,clock} from '../math'
import {SheetPreview} from '../print/svg'
import {useStudy} from './session'
import {Diagram} from './Diagram'
import {held} from './model'
import {Arm,Stock,PairSpec,Control,armCodes,stockFor,armTitle,armStatus,armState,mm,deg,pathKey,pairName,joinName} from './members'
import {feedPlace} from '../shop'
import {bendHint,memberSetting,profileCheck,spin,clockLabel,visibility,millHint,limits} from './memberShop'
import {angleText,clockText,cue,ends,memberSpindle,stripeArt} from './memberMill'
import {BendInputs,EndInputs,MaterialInputs,NewArms} from './MemberInputs'
import {ArmRehearsal} from './ArmRehearsal'
import {MemberInspect} from './MemberInspect'
import {MemberGuide} from './MemberGuide'
import {MemberPlot} from './MemberPlot'
import './members.css'

export function ArmOutputs(){
 const v=useV(),{r,busy}=useStudy()
 if(!r.armTubes?.length)return <small>Choose a moving tube</small>
 const open=(target:string)=>{v.setSub(target);v.setModal('export')}
 return <>
   <Button disabled={busy} icon={Download} title="Summary, bend and end data" onClick={()=>open('data|moving')}>CSV</Button>
   <Button disabled={busy||r.armTubes.some(m=>m.developed==null)} icon={PenTool} title="Side and outward layouts of the moving tubes" onClick={()=>open('cad|moving')}>DXF</Button>
   <Button disabled={busy} icon={FileText} kind="primary" onClick={()=>open('Arms')}>Arm PDF</Button>
 </>
}

const dim=(n:number|null,d=2)=>n==null?'—':fmt(n,d)
function Summary({m}:{m:Arm}){
 return <div className="maStats" title="Lengths in millimeters">
    {([['Pivot line',m.projected],['3D chord',m.chord],['Developed',m.developed],['Tip to tip',m.wrapReady?m.tipSpan:null],['Rough cut',m.roughCut]] as const).map(([name,n])=>
      <div key={name}><small>{name}</small><strong>{dim(n)}{n!=null&&<em> mm</em>}</strong></div>)}
 </div>
}
function Schedule({m,detail=true,index=0,select}:{m:Arm,detail?:boolean,index?:number,select?:(i:number)=>void}){
 const [mode,set]=useState('schedule')
 const show=detail&&m.developed!=null&&m.bends.length>0
 const {prefs:{shop}}=useV()
 const [a,b]=m.code
 const warnings=profileCheck(shop,m)
 return <div className="motionPaper maCard">
   <div className="maFlex"><h3>Bend from {a} toward {b}</h3>{show&&<Segment label="Bender display" value={mode} options={[['schedule','Table'],['replay','Rehearse']]} onChange={set}/>}<b>{m.bends.length?'Die at '+clockLabel(m.dieClock):m.developed==null?'Check path':'Straight'}</b></div>
   {show&&mode==='replay'?<>
      <ArmRehearsal m={m} index={index} select={select}/>
      {warnings.map(q=><Hint key={q} warning>{q}</Hint>)}
   </>:m.developed==null?<Hint warning>Fix the tangent layout before using a bend schedule.</Hint>:<>
   <small>{m.roughCut!=null?'Rough cut '+mm(m.roughCut)+'. Leave rounding at '+b+'.':'Layout only. Check both ends.'} Start at the raw {a} edge. The {a} pivot line is {mm(m.lead)} in. {b} has {mm(m.tail)} extra past its axis.</small>
   {m.bends.length>0&&<>
    <div className="maScroll"><table className="motionTable" data-testid="member-bends">
     <thead><tr><th>Bend</th><th>Feed</th><th>Start mark</th><th>End mark</th><th>Turn stock</th><th>Single stripe</th><th>Angle</th><th>CLR</th>{detail&&<th>Arc</th>}</tr></thead>
     <tbody>{m.bends.map(({geometry:g,ordinal:i,feed,mark,endMark,stockTurn,stripeClock})=><tr key={i}>
       <td>{i}</td><td>{dim(feed)}</td><td><b>{dim(mark)}</b></td><td>{dim(endMark)}</td>
       <td><b className="maRoll">{Math.abs(stockTurn)>.005&&(stockTurn>0?<RotateCw size={13}/>:<RotateCcw size={13}/>)}{spin(stockTurn)}</b></td>
       <td title={clockLabel(stripeClock)}>{clock(stripeClock)}</td><td>{deg(g.turn)}</td><td>{compact(g.radius,3)}</td>{detail&&<td>{dim(g.arc)}</td>}
     </tr>)}</tbody>
    </table></div>
    <p>{bendHint}</p>
    {detail&&<><p>Measure marks from one fixed edge. Feed is straight length since the previous bend ended. {mm(m.remaining)} remains after the final bend.</p>
    <div className="maDieList">{m.bends.map(q=>{
       const setup=memberSetting(shop,m,q)
       return <div key={q.ordinal}>
        <strong>{q.ordinal} · {setup.tool?.name??'Custom R'+compact(q.geometry.radius,3)}</strong>
        <span>Single · {feedPlace(q.stripeClock)}<br/>{clockLabel(q.stripeClock)}</span>
        {setup.warning?<b className="flagged">{setup.warning}</b>:setup.pointer!=null&&setup.advance!=null?
          <b>Pointer {mm(setup.pointer)} · stop {deg(setup.advance)}</b>:<small>Nominal only</small>}
       </div>
    })}</div>
    <small>Only matched local test settings supply a corrected pointer and stop. Confirm both on scrap. Verify room for the tool, clamps and already bent sections.</small></>}
    {!detail&&warnings.map(q=><Hint key={q} warning>{q}</Hint>)}
   </>}
   </>}
 </div>
}

function EndTable({m}:{m:Arm}){
 const v=useV(),[marks,label]=useState(false),[clear,hide]=useState(false)
 const [inspect,view3D]=useState(false)
 const off=v.prefs.shop.angle==='off'
 if(m.developed==null)return <Hint warning>Mill setup on hold. Resolve the bend path to calculate the end tangents.</Hint>
 return <>
   <div className="motionPaper maCard">
     <div className="maFlex"><h3>Vertical spindle · {m.side}{!m.wrapReady&&' · Layout only'}</h3>
       <Segment value={off?'off':'included'} label="Angle reference" options={[['included','Included'],['off','Off square']]} onChange={angle=>v.setShop({angle})}/>
     </div>
     {(!inspect||!m.wrapReady)&&<p>{millHint}</p>}
     <div className="maFlex">
      <Segment label="Stripe reference" options={[['faces','Faces'],['clock','Clock']]} value={marks?'clock':'faces'} onChange={x=>label(x==='clock')}/>
      {m.wrapReady&&<Segment label="End setup view" options={[['draw','Drawings'],['model','3D check']]} value={inspect?'model':'draw'} onChange={v=>view3D(v==='model')}/>}
      {m.wrapReady&&!inspect&&<Button onClick={()=>hide(!clear)}>{clear?'Show hole saw':'Hide hole saw'}</Button>}
     </div>
   </div>
   {inspect&&m.wrapReady?<MemberInspect m={m} offSquare={off} marks={marks}/>:<div className="maCards">{ends.map(i=>{
      const c=m.cuts[i],d=c.contact,view=memberSpindle(m,i,clear),[single,double]=clockText(c,marks)
      return <div className="motionPaper maCard" key={i}>
       <div className="maFlex"><h3>{joinName(m,i)}</h3><b>{d?(m.wrapReady?'Hole saw Ø':'Target Ø')+mm(d.diameter,3):'Check target'}</b></div>
       <strong className="maAngle">{angleText(c,off)}</strong>
       <span>{cue(m,i)}</span>
       {view&&<div className="maMill"><SheetPreview sheet={view}/><SheetPreview sheet={stripeArt(c,marks)}/></div>}
       <div className="maStripe"><b>Single</b><span>{single}</span></div>
       <div className="maStripe twin"><b>Double</b><span>{double}</span></div>
       <small>Read from the saw toward the free end. Faces round within 0.5°. Use Clock for the exact angle.</small>
       {d&&<div className="maOffsets">{([['Tip from axis',d.tip],['Root from axis',d.root],['Straight past cut',d.beforeBend],['Inside margin',d.innerRoom],['Outside margin',d.outerRoom]] as const).map(([label,n])=>
          <div key={label}><span>{label}</span><b className={n<-.00001?'flagged':''}>{mm(n)}</b></div>)}</div>}
       {c.holds.map(x=><Hint warning key={x}>{x}</Hint>)}
       {!d&&!c.holds.length&&<Hint>Enter a measured target for the cut profile.</Hint>}
      </div>
   })}</div>}
   <Hint warning={!m.wrapReady}>{m.wrapReady?'Both cut templates run '+m.code[0]+' to '+m.code[1]+'. Leave the print facing out and align the single and double marks. Open Arm PDF for the wraps.':'Both targets and a valid path are required before printing cut lines.'}</Hint>
 </>
}

function Lengths({m,go}:{m:Arm,go:(a:Arm)=>void}){
 const {r}=useStudy(),v=useV()
 return <div className="motionPaper maCard">
   <div className="maFlex"><h3>Arm lengths · mm</h3><small>Select a side to inspect it</small>
     <Button onClick={()=>{v.setSub(pathKey(m));v.setModal('rack')}}>Stock planner</Button></div>
   <div className="maScroll"><table className="motionTable" data-testid="member-lengths">
     <thead><tr><th>Hand</th><th>Status</th><th>Ø × wall</th><th>3D chord</th><th>Developed</th><th>Tip to tip</th><th>Root to root</th><th>Center trim</th><th>Rough cut</th><th>Gross g</th></tr></thead>
     <tbody>{r.armTubes?.map(arm=><tr key={pairName(arm)} className={m===arm?'maThis':''}>
       <td><button onClick={()=>go(arm)}>{pairName(arm)}<ChevronRight size={13}/></button></td>
       <td className={arm.holds.length?'flagged':''} title={armStatus(arm)}>{armState(arm)}</td>
       <td>{compact(arm.od,3)} × {compact(arm.wall,3)}</td>
       {[arm.chord,arm.developed,...arm.wrapReady?[arm.tipSpan,arm.rootSpan,arm.centerTrim]:[null,null,null],arm.roughCut,arm.grams].map((n,i)=><td key={i}>{dim(n)}</td>)}
     </tr>)}</tbody></table></div>
   <p><b>3D chord</b> is the straight distance between the end centers. <b>Developed</b> follows the curved centerline from axis to axis. <b>Rough cut</b> adds lead and tail, rounded up to 0.01 mm at the tail. Keep the first letter at zero.</p>
   <p><b>Tip</b> uses the longest part of each lip. <b>Root</b> uses the deepest part of each cut. <b>Center trim</b> runs between the two contacts on the centerline. These are developed spans. The two tips can fall on different stripes.</p>
   <small>Gross mass uses the developed tube before trimming. Verify the actual stock, supports and hardware separately.</small>
 </div>
}

type Page='Shape'|'Bender'|'Ends'|'Lengths'|'Guides'
export function MovingArms({initial=''}:{initial?:string}){
 const {a,r,change,show}=useStudy(),h=a.hardware
 const chosen=r.armTubes?.find(m=>pathKey(m)===initial)
 const ids=armCodes(a.layout),[code,choose]=useState(()=>chosen?.code||r.armTubes?.[0]?.code||ids[0])
 const [side,hand]=useState<Arm['side']>(chosen?.side||'Drive'),[selection,select]=useState(0)
 const [compare,overlay]=useState(false),[confirm,ask]=useState(''),[page,open]=useState<Page>('Shape')
 const entry=h.members?.[code],title=armTitle(r,code)
 const m=r.armTubes?.find(q=>q.code===code&&q.side===side),other=r.armTubes?.find(q=>q.code===code&&q.side!==side)
 const input=entry&&stockFor(entry,side)
 const selected=Math.min(selection,Math.max(0,(input?.bends.length??0)-1))
 const setPair=(pair:Partial<PairSpec>|null)=>{ask('');change({hardware:{members:{[code]:pair}}})}
 const edit=(s:Partial<Stock>)=>{
    if(!input)return
    setPair({[entry?.left&&side==='Non-drive'?'left':'drive']:{...input,...s}})
 }
 const setBend=(i:number,c:Control)=>{
    if(!input||JSON.stringify(input.bends[i])===JSON.stringify(c))return
    edit({bends:input.bends.map((x,k)=>i===k?c:x)})
 }
 const go=(code:string,s:Arm['side'])=>{ask('');select(0);choose(code);hand(s)}
 const gaps=held(r)
 const plot=m&&input?<div className="motionPaper maCard">
    <div className="maFlex">
       <h3>{code[0]} <ArrowRight size={14}/> {code[1]} · {title} · {side}</h3>
       <button className="maToggle" aria-pressed={compare} onClick={()=>overlay(!compare)}>{compare?'Hide':'Overlay'} other side</button>
    </div>
    <MemberPlot key={pairName(m)} m={m} other={compare?other:undefined} controls={input.bends} selected={selected} select={select} change={setBend}/>
    <div className="maLegend"><span className={m.side==='Drive'?'drive':'nd'}>{side}</span>
      {compare&&<span className="alt">{other?.side}</span>}<span className="tangent">Tangent limits</span>
      <small>{m.controls.length?'Drag a numbered bend point':'All dimensions in mm'}</small></div>
 </div>:null
 return <div className="motionColumns maLayout" data-testid="moving-arms">
   <div className="motionSidebar">
    <Select aria="Moving tube" value={code} set={id=>go(id,'Drive')} options={ids.map(id=>[id,id+' · '+armTitle(r,id)] as const)}/>
    {m&&entry&&input?<>
     <Segment label="Arm side" options={['Drive','Non-drive'].map(x=>[x as Arm['side'],x] as const)} value={side} onChange={s=>go(code,s)}/>
     <Switch label="Independent sides" value={!!entry.left} set={on=>on?setPair({left:structuredClone(entry.drive)}):ask('share')}
       sub={entry.left?'Editing '+side+' only':'Edits apply to both sides'}/>
     {confirm&&<div className="maConfirm">
       <p>{confirm==='share'?'Replace the non-drive settings with the drive inputs? Each side keeps its joint planes.':'Return both '+code+' tubes to the simple linkage layout?'}</p>
       <Button onClick={()=>setPair(confirm==='share'?{left:null}:null)}>{confirm==='share'?'Use drive inputs':'Clear custom pair'}</Button>
       <Button onClick={()=>ask('')}>Cancel</Button>
     </div>}
     {page==='Ends'||page==='Guides'?ends.map(i=><EndInputs key={pairName(m)+i} m={m} i={i} end={i?input.finish:input.start} save={q=>edit(i?{finish:q}:{start:q})}/>):<>
       <BendInputs m={m} stock={input} index={selected} edit={edit} select={select}/>
       <MaterialInputs m={m} stock={input} edit={edit}/>
       <Button onClick={()=>open('Ends')}>Edit ends & shifts <ArrowRight size={13}/></Button>
     </>}
     {!confirm&&<button className="rpLink" onClick={()=>ask('clear')}>Reset {code} pair…</button>}
    </>:<NewArms code={code} key={code} begin={setPair}/>}
    <button className="rpLink" onClick={()=>show('Clearances')}>Joint planes & bridge <ChevronRight size={13}/></button>
   </div>
   <div className="motionScroll maMain" key={page} data-testid="arm-main">
    {!m?<><div className="motionPaper maCard"><h2>Design the {title.toLowerCase()}</h2>
      <p>Keep the pivots in place while you shape the tube between {code[0]} and {code[1]}. Choose shared bends or change the two hands independently. Enter measured round targets for the wraps.</p>
     </div><div className="motionKitArt"><Diagram/></div>
     <Hint>The letters identify the physical joints. Dimensions use {code[0]} as the starting end and {code[1]} as the finish.</Hint>
    </>:<>
     <div className="maFlex maBar">
      <Segment label="Arm view" options={[['Shape','Shape'],['Bender','Bender'],['Ends','Ends & wraps'],['Guides','Guides'],['Lengths','Lengths']]} value={page} onChange={open}/>
      <button className={m.holds.length?'maToggle flagged':'maToggle'} onClick={()=>open('Ends')}>{visibility(m)} <ChevronRight size={13}/></button>
     </div>
     <Summary m={m}/>
     {m.holds.map(q=><Hint key={q} warning>{q}</Hint>)}
     {m.missing.length>0&&page!=='Ends'&&<button className="maPrompt" onClick={()=>open('Ends')}>{armStatus(m)} Set up ends <ArrowRight size={13}/></button>}
     {page==='Shape'?<>{plot}<Schedule m={m} detail={false}/></>:page==='Bender'?<><Schedule m={m} index={selected} select={select}/>{plot}</>:page==='Ends'?<EndTable m={m}/>:page==='Guides'?<MemberGuide key={pairName(m)} m={m}/>:<Lengths m={m} go={row=>go(row.code,row.side)}/>}
     <div className="maFlex"><small>{limits}</small>
       <button className={gaps.length?'rpLink flagged':'rpLink'} onClick={()=>show('Clearances')}>{gaps.length?gaps.length+' gaps to review':'Inspect sweep'} <ArrowRight size={13}/></button>
     </div>
    </>}
   </div>
 </div>
}
