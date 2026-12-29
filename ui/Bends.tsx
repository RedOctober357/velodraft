import {roughLength} from './stockFit'
import React,{useState,useEffect} from 'react'
import {Box,ChevronRight,Plus,Trash2,LibraryBig,Settings2,Radius,SlidersHorizontal,CopyPlus,ArrowUpDown,Printer,ArrowLeftRight,Check,Bookmark,Star,Undo2} from 'lucide-react'
import {IconButton,Button,NumberBox,Num,Stat,Section,Hint,Select,Segment,Switch,ModalBox} from './Controls'
import {makerDie,Tube,profile,tubeLabel,Die,Bend,Shop,Row,Schedule,ScheduleOpt} from './types'
import {useV} from './studio'
import {linked} from './tooling'
import {rpc} from './bridge'
import {compactU,clamp,fmt,fmtU,len,sub,along} from './math'
import {namePlane,plane,wrap,ang,dieDefault,dieInfo,blankAlert,extension,markDescription,turnWords,bendOrder} from './shop'

export function BendEditor({id,active=0,choose=()=>{},bars=false}:{id:string,active?:number,choose?:(n:number)=>void,bars?:boolean}){
 const v=useV(),{prefs,doc,tube,setModal}=v,shop=prefs.shop,model=v.s.tubes[id]
 const t=profile(doc.design,id),list=t.bends
 const stay=/^(cs|ss)/.test(id),seat=id==='st'
 const mode=t.mode||'feed',feed=mode==='feed'
 const proposed=linked(shop,id,t)
 const changes=proposed.some((b,i)=>b.radius!==list[i].radius||b.die!==list[i].die)
 const setMode=async(next:string)=>{
  try{
   const updated=await rpc<Tube>('convert',{design:doc.design,id,mode:next})
   await tube(id,updated);choose(0)
  }catch(e){v.problem(e)}
 }
 const save=(i:number,value:Partial<Bend>)=>{tube(id,{bends:list.map((b,j)=>i===j?{...b,...value}:b)})}
 const remove=(index:number)=>{tube(id,{bends:list.filter((b,i)=>i!==index)});choose(Math.max(0,index-1))}
 const add=()=>{
  const die=dieDefault(shop,id,list.length)
  const i=list.length,odd=i%2===1
  const tail=model.length-(model.bends.length?model.bends.at(-1)!.run+model.bends.at(-1)!.arc:0)
  const last=list.at(-1)
  const b:Bend={at:(100+(last?last.at:0))/2,angle:6,roll:odd?180:0,radius:die?.radius??last?.radius??114.3,die:die?.id??last?.die,straight:Math.floor(clamp(tail*.35,5,150)),rise:stay?0:odd?8:-8,side:stay?odd?-8:8:0}
  tube(id,{mode,bends:[...list,b]});choose(i)
 }
 const i=Math.min(active,Math.max(0,list.length-1))
 const nav=<div className="bendnav">{list.map((b,j)=><button key={j} title={`Edit bend ${j+1}`} className={i===j?'sel':''} onClick={()=>choose(j)}>Bend {j+1}</button>)}{list.length<3&&<IconButton icon={Plus} size={16} title="Add bend" onClick={add}/>}</div>
 const item=(i:number)=>{
  const b=list[i]
  if(!b)return null
  const planeAngle=plane(b),custom=Math.abs(planeAngle-Math.round(planeAngle/90)*90)>.00001
  const current=b.die&&shop.dies.find(x=>x.id===b.die)
  const valid=current&&Math.abs(b.radius-current.radius)<.001
  const update=(value:Partial<Bend>)=>save(i,value)
  const pick=(id:string)=>{
    const q=shop.dies.find(d=>d.id===id)
    update(q?{die:q.id,radius:q.radius}:{die:''})
  }
  const pos=(r:number)=>update({angle:Math.abs(b.angle),roll:wrap(r)})
  return <div className="benditem" key={i}>
   <div className="flexrow">
    <b className="subcap">{feed?i?'After bend '+i:'From end A':'Corner '+(i+1)}</b>
    <span className="grow"/><IconButton icon={Trash2} size={14} title={'Remove bend '+(i+1)} onClick={()=>remove(i)}/>
   </div>
   {feed?<><NumberBox label={i?'Straight between':'Start distance'} v={b.straight} set={straight=>update({straight})} min={0} max={2500} convert={prefs.unit}/>
    <NumberBox label="Bend angle" unit="°" v={Math.abs(b.angle)} set={angle=>update({angle,roll:planeAngle})} min={.01} max={165}/>
    <Select label="Direction" inline value={custom?'custom':String(Math.round(planeAngle)%360)} set={r=>pos(r==='custom'?45:+r)} options={[...[0,180,90,270].map(q=>[String(q),namePlane(q,stay)] as const),['custom','Compound']]}/>
    {custom&&<NumberBox label="Bend plane" v={planeAngle} unit="°" set={pos} min={0} max={360}/>}
    </>:<>
    <NumberBox label={seat?'Along post axis':'Along chord'} unit="%" v={b.at} min={.01} max={99.99} set={at=>update({at})}/>
    <NumberBox label={seat?'Rearward offset':'Rise'} v={b.rise} min={-600} max={600} set={rise=>update({rise})} convert={prefs.unit}/>
    {!seat&&<NumberBox label={stay?'Outward offset':'Drive offset'} v={b.side} min={-600} max={600} set={side=>update({side})} convert={prefs.unit}/>}
   </>}
   <Select label="Die" inline value={valid?b.die!:''} set={pick} options={[['','Custom radius'],...shop.dies.filter(d=>!d.window?.retired||d.id===b.die).map(d=>[d.id,d.name+(d.window?.retired?' · retired':'')] as const)]}/>
   <NumberBox label="Bend radius" v={b.radius} min={1} set={radius=>update({radius,die:''})} convert={prefs.unit} help="Radius to the tube centerline"/>
   {b.die&&!valid&&<Hint warning>Die not found at this radius. The design radius is unchanged.</Hint>}
   {seat&&custom&&feed&&<Hint warning>Compound seat bends can move the post axis. Check the final tangent.</Hint>}
  </div>
 }
 return <>
  <Segment label="Bend input" value={mode} onChange={setMode} options={[[ 'feed','Straights + angles'],[seat?'seatOffset':'points',seat?'Post offsets':'Corner offsets']]}/>
  {list.length>0?<>{nav}{item(i)}</>:<Button icon={Plus} onClick={add}>Add first bend</Button>}
  {!feed&&<small>Offsets locate the intersections of extended straights. Corners are solved in order from A.</small>}
  {feed&&list.some(b=>Math.abs(plane(b)%90)>.0001)&&<small>Planes are absolute. 0° is {stay?'outward':'up'}, 90° is {stay?'down':'toward the drive side'}. Use the stock turns in the schedule at the bender.</small>}
  {v.s.issues.filter(i=>i.area===id&&i.level==='error').map((i,j)=><Hint warning key={j}>{i.text}</Hint>)}
  {changes&&<Button kind="subtle" icon={Star} title={proposed.map((b,i)=>'Bend '+(i+1)+'  R'+compactU(b.radius,prefs.unit,prefs.digits)+' '+prefs.unit).join(' · ')} onClick={()=>tube(id,{bends:proposed})}>Use my dies · {proposed.map(b=>'R'+compactU(b.radius,prefs.unit,prefs.digits)).join(' / ')} {prefs.unit}</Button>}
  {!stay&&list.length>0&&model.form_ok&&<Button icon={Box} kind="subtle" onClick={()=>{v.setSub(id);setModal('rehearse')}}>Rehearse bends</Button>}
  <Button icon={LibraryBig} onClick={()=>setModal('dies')}>Manage dies</Button>
 </>
}



export function useSchedule(){
 const v=useV(),{doc,prefs,problem}=v
 const [schedules,update]=useState<{doc:typeof doc,opt:ScheduleOpt,map:Record<string,Schedule>}>()
 const opt=prefs.shop.schedule
 useEffect(()=>{
  let valid=true
  rpc<Record<string,Schedule>>('schedules',{design:doc.design,options:opt}).then(map=>{if(valid)update({doc,opt,map})}).catch(problem)
  return()=>{valid=false}
 },[doc.design,opt])
 return schedules?.doc.design===doc.design&&schedules.opt===opt?schedules.map:{}
}
export function FeedSettings(){
 const {setShop,prefs}=useV(),shop=prefs.shop,opt=shop.schedule
 const set=(patch:Partial<ScheduleOpt>)=>setShop({schedule:{...opt,...patch}})
 return <>
 <Segment label="Feed from" value={opt.reverse?'B':'A'} onChange={n=>set({reverse:n==='B'})} options={[['A','From A'],['B','From B']]}/>
 <Select label="Measure from" value={opt.fromTips?'tips':'datum'} set={n=>set({fromTips:n==='tips'})} options={[['datum','Joint datum'],['tips','Longest miter tip']]}/>
 <NumberBox label="Lead allowance" v={opt.lead} min={0} max={2000} set={lead=>set({lead})}/>
 <NumberBox label="Tail allowance" v={opt.extra} min={0} max={2000} set={extra=>set({extra})}/>
 <Select label="Die center at" value={String(shop.dieClock)} set={n=>setShop({dieClock:+n})} options={[['0','12 o’clock · above stock'],['90','3 o’clock · right'],['180','6 o’clock · below stock'],['270','9 o’clock · left']]}/>
 {!opt.fromTips&&<small>Joint allowances are minimums. Blank edges extend to cover projecting tips. Allow extra stock for your tooling.</small>}
 <small>Look into the first end along the feed. Begin with the single reference stripe at the top. Each turn is relative to the previous setting with the die held fixed.</small>
 </>
}
export function ScheduleTable({schedule:sc,active=0,choose=()=>{},quiet=false}:{schedule?:Schedule,active?:number,choose?:(n:number)=>void,quiet?:boolean}){
 const v=useV(),shop=v.prefs.shop,{unit:u,digits}=v.prefs
 if(!sc)return <div className="pending">Calculating the developed length…</div>
 if(sc.error)return <Hint warning>{sc.error}</Hint>
 const t=profile(v.doc.design,sc.id)
 const rows=sc.rows.map(b=>({...b,...dieInfo(shop,t,b,v.s.tubes[sc.id],sc,u,digits)}))
 const row=rows.findIndex(r=>r.index===active),focus=rows[row<0?0:row]
 const n=(val:number)=>fmtU(val,u,digits),extra=extension(sc,u,digits)
 return <div className={'runTable'+(quiet?' small':'')}>
   <div className="runTitle"><h3>Bender sequence</h3><span>{markDescription(sc,u,digits)}</span><div className="grow"/><span className="badge">{u}</span>
   {rows.length>0&&!v.doc.design.linkage&&['cs','csL','ss','ssL','tt','dt'].includes(sc.id)&&<Button icon={Undo2} kind="subtle" onClick={()=>{v.setSub(sc.id);v.setModal('recover-bends')}}>Recover bends</Button>}
   {rows.length>0&&<Button icon={Box} kind="subtle" onClick={()=>{v.setSub(sc.id+'|'+Math.max(0,row));v.setModal('rehearse')}}>Rehearse bends</Button>}</div>
   {blankAlert(sc)&&<Hint warning>{blankAlert(sc)}</Hint>}
   {extra&&!sc.provisional&&<Hint>Blank extended to cover the tip. <b>{extra} {u}</b> from the joint. Marks start at the blank edge. Add stock for holding and cleanup.</Hint>}
   {rows.length>0?<><div className="tscroll">
   <table className="table bendtable">
    <thead><tr><th>Order</th><th>Feed straight</th><th>Start mark</th><th>End mark</th><th>Turn stock</th><th>Bend</th><th>Radius</th><th>Arc</th></tr></thead>
    <tbody>{rows.map(b=><tr tabIndex={0} className={b.index===active?'hot':''} key={b.i} onClick={()=>choose(b.index)} onKeyDown={e=>{if(e.key==='Enter')choose(b.index)}}>
      <td><span className="orderdot">{b.i}</span></td><td>{n(b.feed)}</td>
      <td><strong>{n(b.mark)}</strong></td><td>{n(b.finish)}</td><td><strong>{b.rotation}</strong></td><td>{fmt(b.turn)}°</td><td>{compactU(b.radius,u,digits)}</td><td>{n(b.arc)}</td>
    </tr>)}</tbody>
   </table></div>
   <div className="runNotes"><span>Look from <b>{sc.from}</b> toward <b>{sc.to}</b>. Start stripe up, die at <b>{[12,3,6,9][shop.dieClock/90]} o’clock</b>. Turn stock as shown.</span><span><span>Tail</span> <b>{n(sc.remaining)} {u}</b></span></div>
   {focus?.die&&!focus.warn&&(focus.adjusted!==focus.turn||focus.mark!==focus.pointer)&&<Hint>Step {focus.i} · {focus.die.name} calibration. Set pointer to <b>{n(focus.pointer)} {u}</b> and bend to <b>{fmt(focus.adjusted,2)}°</b> for a finished {fmt(focus.turn)}°.</Hint>}
   {rows.filter(r=>!r.warn&&r.review).map(r=><Hint warning key={r.i}>Bend {r.i} · {r.review}. Check on scrap before using the correction.</Hint>)}
   {rows.filter(r=>r.warn).map(r=><Hint warning key={r.i}>Bend {r.i} · {r.warn}. Use the design numbers above until corrected.</Hint>)}
   </>:!sc.provisional&&<Hint>Straight tube · no bends. Blank length {n(roughLength(sc))} {u} including allowances.</Hint>}
  </div>
}

