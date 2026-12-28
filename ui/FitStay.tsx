import React,{useEffect,useMemo,useState} from 'react'
import {RefreshCcw,ArrowRight,ChevronRight,Route,ScanLine,AlertTriangle,Check} from 'lucide-react'
import {useV} from './studio'
import {Doc,Scene,Tube,TubeModel,Solution,profile,tubeLabel,Schedule,Pattern,V} from './types'
import {localViews,stayEnd,bendOrder,pair,plane,ang} from './shop'
import {Button,IconButton,Num,Segment,Select,Stat,NumberBox,ModalBox,Hint,Section,Metric} from './Controls'
import {fmt,fmtU,compactU,linePath,pt,sub,clamp,dot} from './math'
import {solveDesign,rpc,errorText} from './bridge'

function Sketch({candidate,id}:{candidate:Scene,id:string}){
 const v=useV(),m=candidate.s.tubes[id],t=v.s.tubes[id]
 const prev=localViews(t),next=localViews(m)
 const points=[...prev.topOutline,...next.topOutline]
 const lo=Math.min(0,...points.map(q=>q.y)),hi=Math.max(0,...points.map(q=>q.y))
 const k=Math.min(570/Math.max(next.run,1),116/Math.max(hi-lo,1))
 const map=(p:V)=>pt(322+(p.x-next.run/2)*k,82+((hi+lo)/2-p.y)*k)
 const cross=next.side(v.s.p.rear)
 const rad=v.g.rearDia/2-v.g.rearTire/2
 const tire=map(pt(cross.x+Math.sqrt(Math.max(0,rad*rad-cross.y*cross.y)),0))
 const coords=next.z.map(map),a=coords[0],b=coords.at(-1)!
 return <div className="trialDrawing"><svg viewBox="0 0 644 164">
  <path d={'M21 '+map(pt(0,0)).y+'H620'} stroke="#b5c3d5" strokeWidth=".9" strokeDasharray="7 4"/>
  <circle cx={tire.x} cy={tire.y} r={k*v.g.rearTire/2} stroke="#a5b7ce" fill="#f2f6fb"/>
  <path d={linePath(prev.topOutline.map(map),true)} stroke="#afb8c6" strokeDasharray="5 3" fill="none" strokeWidth="1.5"/>
  <path d={linePath(next.topOutline.map(map),true)} stroke="#2463cc" strokeWidth="1.5" fill="#bdd7ff" fillOpacity=".72"/>
  <path d={linePath(coords)} stroke="#3668b1" strokeDasharray="4 3" fill="none"/>
  <text x={a.x-16} y={a.y+4} fill="#203449">A</text><text x={b.x+9} y={b.y+4} fill="#203449">B</text>
  {m.bends.map((r,i)=>{const p=map(next.plan(r.start));return <circle cx={p.x} cy={p.y} r="4.6" fill="#2060c6" stroke="white" key={i}/>})}
 </svg></div>
}
type Trial=Scene&{tail:number,id:string}
export function FitStay(){
 const v=useV(),{doc,stay:id,g,s,prefs}=v
 const key=id.endsWith('L')&&!g.asymmetric?id.slice(0,2):id
 const [tail,set]=useState(Math.max(35,prefs.shop.guide.body+5)),[alt,show]=useState<Trial>(),[error,fail]=useState('')
 const input=profile(doc.design,id)
 useEffect(()=>{
  let active=true
  fail('');show(undefined)
  const trial=async()=>{
   const result=await rpc<Tube>('fit_tail',{design:doc.design,id,tail})
   if(!active)return
   const next=await rpc<Doc>('update',{doc,patch:{tubes:{[key]:result}}})
   if(!active)return
   const s=await solveDesign(next)
   if(active)show({doc:next,s,tail,id})
  }
  const task=setTimeout(()=>trial().catch(e=>{if(active)fail(errorText(e))}),120)
  return()=>{active=false;clearTimeout(task)}
 },[tail,id,doc])
 const now=alt&&tail===alt.tail&&alt.id===id?alt:undefined
 const next=now?.s,t=next?.tubes[id],b=t?.bends.at(-1)
 const proposed=now&&profile(now.doc.design,id)
 const feed=input.mode==='feed'
 const gap=next?.m[id+'Gap']??0,cs=id.startsWith('cs')
 const ring=next?.m.ringGap??999,crank=next?.m.crankGap??999
 const affected=next?.issues.filter(i=>i.area===id||i.area===id.slice(0,2)||!g.asymmetric&&i.area===pair(id)).slice(0,3)||[]
 const {unit:u,digits}=prefs,level=(val:number)=>val===999?'—':val
 return <ModalBox units title={'Adjust '+tubeLabel[id].toLowerCase()+' bends'} tag="Preview · original stays unchanged" extra="adjustbend" foot={<>
   <Button onClick={v.dismiss}>Cancel</Button><Button icon={Check} kind="primary" disabled={!now||!t?.form_ok} onClick={async()=>{if(now&&t?.form_ok&&await v.commit({doc:now.doc,s:now.s})){v.dismiss();v.say('Applied bend changes. Undo restores the previous profile.','ok')}}}>Apply to {g.asymmetric?'this stay':'both stays'}</Button>
 </>}>
 <div className="formstack">
  <p>{feed?'Change the straight feed to the final bend. Keep die radii, bend angles and rotations.':'Move corner stations to leave enough straight stock. Keep the radii and corner offsets. Bend angles can change.'}</p>
  <NumberBox label={feed?'Straight after final bend':'Minimum final straight'} v={tail} set={set} min={0} max={2000}/>
  <small>Measured to the B joint, before notching. Confirm die clearance and the straight length after trimming.</small>
  {error?<Hint warning>{error}</Hint>:!t||!now||!proposed||!next?<div className="pending">Checking the proposed bend positions…</div>:<>
   <Sketch candidate={now} id={id}/>
   <div className="flexrow"><small>Leveled top · drive below · dashed original</small><span className="grow"/><small>Blue · proposed shape</small></div>
   <div className="shopmetrics">
     <Metric name="Final straight" value={b?t.length-b.run-b.arc:t.length} digits={digits}/>
     <Metric name="Tire gap" value={level(gap)} digits={digits}/>
     {cs?<><Metric name="Ring gap" value={level(ring)} digits={digits}/><Metric name="Crank gap" value={level(crank)} digits={digits}/></>:<Metric name="Developed length" value={t.length} digits={digits}/>}
   </div>
   <table className="table">
    <thead><tr><th>Bend</th><th>{feed?'Old straight':'Old position'}</th><th>Proposal</th><th>Radius</th><th>New angle</th></tr></thead>
    <tbody>{proposed.bends.map((b,i)=><tr key={i}><td>{i+1}</td><td>{feed?fmtU(input.bends[i].straight,u,digits)+' '+u:fmt(input.bends[i].at,2)+'%'}</td><td><b>{feed?fmtU(b.straight,u,digits)+' '+u:fmt(b.at,2)+'%'}</b></td><td>{compactU(b.radius,u,digits)} {u}</td><td>{t.bends[i]?fmt(t.bends[i].turn,2)+'°':'—'}</td></tr>)}</tbody>
   </table>
   {affected.map((item,i)=><Hint warning key={i}>{item.text}</Hint>)}
   {!t.pattern_ok&&<Hint warning>This end still needs review. No verified wrap is available.</Hint>}
   {gap>=g.minGap&&!affected.length&&t.pattern_ok&&<Hint>These bends fit between the joints. The estimated tire gap meets the {compactU(g.minGap,u,digits)} {u} target. Check actual tooling before cutting.</Hint>}
  </>}
 </div>
 </ModalBox>
}

