import {roughLength} from './stockFit'
import React,{useState,useMemo,useEffect} from 'react'
import {ArrowLeft,ArrowRight,Play,Pause,Printer,Check} from 'lucide-react'
import {ModalBox,Button,IconButton,Select,Hint,Segment} from './Controls'
import {useV} from './studio'
import {Schedule,shopName,profile} from './types'
import {carryLine} from './fork/marks'
import {dieInfo,wrap,turnWords,feedPlace,markDescription,blankAlert,extension,stripeWord} from './shop'
import {compactU,fmt,fmtU,clock,sin,cos,times,clamp,O} from './math'
import {useSchedule} from './Bends'
import {bendCamera,bendMesh,Stage} from './scene/forming'
import {Viewer} from './scene/Viewer'
const navy='#33506F',blue='#1263DA',orange='#EB7A19'
export function StockDial({stripe,double,die,target,move}:{stripe:number,double:number,die:number,target:number,move:number}){
 const start=target-move
 const p=(a:number,r:number)=>[102+r*sin(a),91-r*cos(a)]
 const line=(a:number,r:number,to:number,color:string,width:number,dash='')=>{
   const [x,y]=p(a,r),[u,v]=p(a,to)
   return <line x1={x} y1={y} x2={u} y2={v} stroke={color} strokeLinecap="round" strokeWidth={width} strokeDasharray={dash}/>
 }
 const arc=(a:number,b:number,r:number)=>`M${p(a,r).join(' ')} A${r} ${r} 0 0 ${b>a?1:0} ${p(b,r).join(' ')}`
 const dir=move>0?1:-1
 return <svg className="stockDial" aria-label="Looking down the incoming straight" viewBox="-15 0 234 183">
  <circle cx="102" cy="91" r="73" fill="white" stroke="#D6E0EC"/>
  {times(60).map(i=><g key={i}>{line(i*6,71,i%5===0?64:68,i%5===0?navy:'#B7C6D6',i%5===0?1.6:.85)}</g>)}
  {times(4).map(i=>{
    const [x,y]=p(i*90,i%2?95:82)
    return <text key={i} x={x} y={y+4} textAnchor="middle" fontSize={12} fontWeight={680} fill={navy}>{feedPlace(i*90)}</text>
  })}
  <circle cx="102" cy="91" r="44.5" fill="#BDCEE0" stroke={navy}/>
  <circle cx="102" cy="91" r="34.5" fill="#F9FBFE" stroke="#6D879F"/>
  <path d={arc(die-15,die+15,69)} fill="none" stroke={navy} strokeWidth="6" strokeLinecap="round"/>
  {line(die,69,53,navy,1.6,'3 3')}
  {Math.abs(move)>2&&<>
    {line(start,33,60,'#8396AD',1.6,'3 3')}
    <path d={arc(start,target,56)} fill="none" stroke={blue} strokeWidth="2.4"/>
    {Math.abs(move)>10&&<path d={`M${p(target,56)} L${p(target-dir*10,51)} L${p(target-dir*10,61)} Z`} fill={blue}/>}
  </>}
  {line(stripe,32,49,blue,5.5)}
  {[-6,6].map(offset=><g key={offset}>{line(double+offset,33,48,orange,3.7)}</g>)}
  <text x="102" y="91" textAnchor="middle" fontSize="15" fontWeight={690} fill={blue}>{clock(stripe)}</text>
  <text x="102" y="105" textAnchor="middle" fontSize="9" fontWeight="570" fill={navy}>SINGLE</text>
 </svg>
}
function StepView({sc,index,choose,changeTube,tubes}:{sc:Schedule,index:number,choose:(i:number)=>void,changeTube:(k:string)=>void,tubes:string[]}){
 const v=useV(),{doc,s,prefs,dismiss}=v,shop=prefs.shop,die=shop.dieClock
 const tube=s.tubes[sc.id],t=profile(doc.design,sc.id),r=sc.rows[index]
 const [progress,seek]=useState(2),[playing,play]=useState(false)
 const [view,look]=useState<Stage>('angle')
 const d=dieInfo(shop,t,r,tube,sc,prefs.unit,prefs.digits),end=index===sc.rows.length-1
 const mesh=useMemo(()=>bendMesh(tube,sc,index,die,progress),[tube,sc,index,die,progress])
 const framing=useMemo(()=>bendCamera(tube,sc,index,die,view),[tube,sc,index,die,view])
 const state=mesh.state
 const move=(n:number)=>{play(false);seek(n)}
 const step=(i:number)=>{play(false);seek(2);choose(i)}
 const now=progress<.998?'Turning stock':progress<1.002?'Indexed':progress<1.999?'Forming':'After release'
 useEffect(()=>{
   if(!playing)return
   const start=performance.now()-progress*1750
   let request=0,last=0
   const frame=(time:number)=>{
     if(time-last>40){
       const n=clamp((time-start)/1750,0,2)
       seek(n);last=time
       if(n>=2){play(false);return}
     }
     request=requestAnimationFrame(frame)
   }
   request=requestAnimationFrame(frame)
   return()=>cancelAnimationFrame(request)
 },[playing])
 const feed=(from:string)=>{play(false);v.setShop({schedule:{...shop.schedule,reverse:from==='B'}});choose(0)}
 const dbl=wrap(d.stripeClock+90*state.sign)
 const planId=`${sc.id} ${index} ${view} ${sc.from}`
 const {unit:u,digits}=prefs,n=(value:number)=>fmtU(value,u,digits),extended=extension(sc,u,digits)
 const rot=d.stockTurn,side=Math.abs(rot)<.05?'Keep this position':Math.abs(rot)>=179.95?'Either direction':rot>0?'Clockwise':'Counterclockwise'
 const extra=d.die&&!d.warn&&(Math.abs(d.adjusted-r.turn)>.00001||Math.abs(d.pointer-r.mark)>.00001)
 const oval=t.h!==t.w||t.h2!==t.w2||!!t.sections?.some(q=>q.shape!=='round')
 const finalRoll=sc.id.startsWith('fb')?carryLine(sc):Math.abs(sc.farEndRoll)<.05?'Keep the carried stripe.':'Mark the '+stripeWord(sc.id)+' face '+turnWords(sc.farEndRoll,2)+' from the carried stripe.'
 const showMark=view!=='from',main=shopName(sc.id)
 const atEnd=(i:number)=>{if(i>=sc.rows.length){dismiss();return}step(i)}
 return <ModalBox units title="Bender rehearsal" tag="Workshop   /   Straight blank to finished bend" extra="bendLab" foot={<>
   <Button icon={Printer} onClick={()=>{v.setSub('Bends|'+sc.id);v.setModal('export')}}>Bender PDF</Button>
   <Button onClick={()=>{v.setSub('Strips|'+sc.id);v.setModal('export')}}>Marking strips · 1:1</Button>
   <span className="grow"/>
   <Button icon={ArrowLeft} disabled={!index} onClick={()=>step(index-1)}>Previous bend</Button>
   <Button kind="primary" icon={end?Check:ArrowRight} onClick={()=>atEnd(index+1)}>{end?'Done':'Next bend'}</Button>
 </>}>
  <div className="rehearseHead">
   <Select aria="Tube to rehearse" options={tubes.map(id=>[id,shopName(id)] as const)} value={sc.id} set={id=>{play(false);changeTube(id)}}/>
   <Segment label="Starting end" options={[[ 'A','From A'],['B','From B']]} value={sc.from} onChange={feed}/>
   <span className="grow"/>
   <Select label="Die center" inline options={['0','90','180','270'].map(x=>[x,clock(+x)] as const)} value={String(die)} set={v1=>{move(2);v.setShop({dieClock:+v1})}}/>
   <div className="bendTabs">{sc.rows.map((q,i)=><button key={i} aria-pressed={index===i} onClick={()=>step(i)}>Step {q.i}</button>)}</div>
  </div>
  <div className="rehearseBody">
   <div className="rehearseObject">
    <div className="flexrow">
     <b>{main}</b><span className="grow"/>
     <Segment label="Viewing direction" value={view} onChange={look} options={[[ 'angle','3D'],['flat','Bend plane'],['from','Along feed']]}/>
    </div>
    <div className="rehearseCanvas">
     <Viewer key={planId} orientation={planId} camera={framing} parts={mesh.parts} label={main+' at the bender'} markers={showMark?[
       {at:mesh.start,text:sc.from,dx:-21,dy:0},{at:mesh.end,text:sc.to,dx:21,dy:0},
       {at:O,text:'Start  '+n(r.mark),dy:40,ink:'#985313'},
       ...(r.arc>0.01?[{at:mesh.bendEnd,text:'End  '+n(r.finish),dy:-44,ink:'#235A8E'}]:[])
     ]:[]}/>
     <div className="rehearseBadge">{now} · {fmt(state.theta,2)}°</div>
    </div>
    <div className="phaseChange">
      <IconButton title={playing?'Pause':'Replay turn and bend'} icon={playing?Pause:Play} onClick={()=>{if(progress>1.999)seek(0);play(!playing)}}/>
      <div className="phaseBar"><input type="range" min="0" max="2" step=".01" value={progress} onChange={e=>move(+e.target.value)} aria-label="Turn and bend progress"/>
       <div>{['Before turn','Indexed','Bent'].map((n,i)=><button key={n} className={Math.abs(i-progress)<.01?'current':''} onClick={()=>move(i)}>{n}</button>)}</div>
      </div>
    </div>
    <div className="rehearseNote"><b>{end?'At the far end':'Next bend'}</b>{end?('Look into '+sc.to+'. '+finalRoll+' Verify in the fixture.'):'Feed another '+n(sc.rows[index+1].feed)+' '+u+' of straight after the end mark. Keep the current roll until the next turn.'}</div>
   </div>
   <div className="rehearseRead">
     <div className="rTitle">Step {r.i} of {sc.rows.length} <span>{sc.from} → {sc.to} · {u}</span></div>
     <div className="rFields">
       <div><span>Feed straight</span><b>{n(r.feed)}</b></div>
       <div className="hot"><span>Start mark</span><b>{n(r.mark)}</b></div>
       <div><span>End mark</span><b>{n(r.finish)}</b></div>
     </div>
     <div className="rLook">Look along the incoming straight from <b>{sc.from}</b> toward <b>{sc.to}</b>.</div>
     <div className="dialRead">
       <StockDial die={die} stripe={state.stripe} double={state.clockDouble} target={d.stripeClock} move={d.stockTurn}/>
       <div>
        <span>Turn stock</span>
        <strong>{Math.abs(rot)<.05?'Hold':fmt(Math.abs(rot),2)+'°'}</strong>
        <b>{side}</b>
        <div className="dialTargets">After turn</div>
        <div className="single">Single <b>{clock(d.stripeClock)}</b></div><div>{feedPlace(d.stripeClock)}</div>
        <div className="double">Double <b>{clock(dbl)}</b></div><div>{feedPlace(dbl)}</div>
       </div>
     </div>
     <div className="rLook">{index?'Turn from the previous setting.':'Start with the single stripe up.'} Die {feedPlace(die).toLowerCase()} at {clock(die)}.</div>
     <div className="rBottom">
       <div><span>Finished bend</span><b>{fmt(r.turn,2)}°</b></div>
       <div><span>Centerline radius</span><b>{compactU(r.radius,u,digits)} {u}</b></div>
     </div>
     {d.warn?<Hint warning>{d.warn}. Check die settings before use.</Hint>:extra?<Hint warning={!!d.review}>{d.review?d.review+' · ':''}<b>{d.die!.name}</b> · pointer {n(d.pointer)} {u} · set {fmt(d.adjusted,2)}°.</Hint>:<small>{d.die?.name||'Design radius'} · no springback correction.</small>}
   </div>
  </div>
  <div className="rStatus"><b>{markDescription(sc,u,digits)} · {sc.provisional?'Hold':n(roughLength(sc))+' '+u+' blank'}</b> {blankAlert(sc)||(extended?'Extended to tip · '+extended+' '+u+'.':'')} Ideal centerline only. {oval?'Confirm oval orientation. ':''}Check clamping, twist and recovery on scrap.</div>
 </ModalBox>
}

export function BendDialog(){
 const v=useV(),runs=useSchedule()
 const [id,select]=useState(v.sub.split('|')[0]),[index,set]=useState(+(v.sub.split('|')[1]||0))
 const tubes=Object.keys(runs).filter(k=>runs[k].rows?.length)
 const sc=runs[id]??(v.s.motion?runs[tubes[0]]:undefined)
 if(!sc||sc.error||!sc.rows.length)return <ModalBox units title="Bender rehearsal" foot={<Button onClick={v.dismiss}>Close</Button>}>
  <div className="rehearseHead">{!sc?(v.s.motion&&Object.keys(runs).length?'No bent frame tubes on this design. Moving links are reviewed in Suspension.':'Calculating…'):sc.error||'No bends on this tube.'}</div>
  {sc?.error&&<div className="rehearseHead"><Button onClick={()=>{const old=v.prefs.shop.schedule;v.setShop({schedule:{...old,reverse:!old.reverse}});set(0)}}>Switch feed end</Button></div>}
 </ModalBox>
 return <StepView key={id+sc.from} sc={sc} index={Math.min(index,sc.rows.length-1)} choose={set} changeTube={name=>{select(name);set(0)}} tubes={tubes}/>
}

