import React,{useState,useEffect} from 'react'
import {Box,ChevronRight,Plus,Trash2,LibraryBig,Settings2,Radius,SlidersHorizontal,CopyPlus,ArrowUpDown,Printer,ArrowLeftRight,Check,Bookmark,Star,Undo2} from 'lucide-react'
import {IconButton,Button,NumberBox,Num,Stat,Section,Hint,Select,Segment,Switch,ModalBox} from './Controls'
import {makerDie,Tube,profile,tubeLabel,Die,Bend,Shop,Row,Schedule,ScheduleOpt} from './types'
import {useV} from './studio'
import {rpc} from './bridge'
import {compact,clamp,fmt,len,sub,along} from './math'
import {namePlane,plane,wrap,ang,dieDefault,dieInfo,markDescription,turnWords,bendOrder} from './shop'

export function Dies(){
 const v=useV(),shop=v.prefs.shop
 const [list,update]=useState(shop.dies),[id,choose]=useState(shop.chosen.all||shop.dies[0]?.id),[fav,prefer]=useState(shop.chosen.all)
 const [confirm,ask]=useState(false)
 const d=list.find(a=>a.id===id)||list[0]
 const select=(id:string)=>{choose(id);ask(false)}
 const change=(q:Partial<Die>)=>update(prev=>prev.map(a=>a.id===d.id?{...a,...q}:a))
 const make=(copy=false)=>{
  let entry=copy?{...d,name:d.name+' · copy'}:makerDie('My die',114.3,0)
  entry.id='user-'+Date.now().toString(36);update([...list,entry]);select(entry.id)
 }
 const save=()=>{
  if(list.some(d=>!d.name.trim())){v.say('Give each die a name.','error');return}
  v.setShop({dies:list,chosen:{...shop.chosen,all:fav||''}});v.dismiss()
 }
 return <ModalBox title="Bending dies" tag="Workshop settings" extra="dietool" foot={<><Button icon={Plus} onClick={()=>make()}>Add die</Button><span className="grow"/><Button onClick={v.dismiss}>Cancel</Button><Button kind="primary" icon={Check} onClick={save}>Save dies</Button></>}>
  <div className="diesbody">
   <div className="dieList">{list.map(a=><button className={a.id===d.id?'current':''} key={a.id} onClick={()=>select(a.id)}>
     <span>{a.name}{a.id===fav&&<Star size={12} fill="currentColor"/>}</span><small>R{compact(a.radius,3)} mm {a.diameter?' · Ø'+compact(a.diameter):''}</small>
    </button>)}</div>
   {d&&<div className="formstack" key={d.id}>
    <div className="flexrow"><input className="field" value={d.name} maxLength={48} onChange={e=>change({name:e.target.value})} aria-label="Die name"/>
    <IconButton icon={CopyPlus} title="Duplicate die" onClick={()=>make(true)}/>
    <IconButton icon={Trash2} title="Remove die" onClick={()=>ask(!confirm)}/></div>
    {confirm&&<Button kind="danger" onClick={()=>{update(list.filter(x=>x.id!==d.id));select('');if(d.id===fav)prefer('')}}>Remove from this PC</Button>}
    <NumberBox label="Centerline radius" v={d.radius} set={radius=>change({radius})} min={1} digits={3}/>
    <NumberBox label="Groove OD · 0 for any" v={d.diameter} set={diameter=>change({diameter})} min={0} digits={3}/>
    <Select label="Material" inline value={d.material} set={material=>change({material})} options={['Any','Steel','Titanium','Aluminium','Carbon','Stainless','Custom']}/>
    <Switch value={fav===d.id} set={on=>prefer(on?d.id:'')} label="Default for new bends"/>
    <div className="subcap">Measured corrections</div>
    <NumberBox label="Springback" v={d.comp} set={comp=>change({comp})} unit="°" min={-30} max={30}/>
    <NumberBox label="Angle gain" v={d.percent} set={percent=>change({percent})} unit="%" min={-50} max={80}/>
    <NumberBox label="Pointer offset" v={d.adjust} set={adjust=>change({adjust})} min={-300} max={300}/>
    <Hint>Test on offcuts first. A 10° bend at a 100 mm start would read <b>{compact(10*(1+d.percent/100)+d.comp)}°</b> and <b>{compact(100+d.adjust)} mm</b>. Corrections only apply to explicitly linked dies.</Hint>
   </div>}
  </div>
  <div className="dieNote">Saved on this PC. Use your measured radius when it differs from the nominal size. Your existing bend radii stay as drawn.</div>
 </ModalBox>
}
export function BendEditor({id,active=0,choose=()=>{},bars=false}:{id:string,active?:number,choose?:(n:number)=>void,bars?:boolean}){
 const v=useV(),{prefs,doc,tube,setModal}=v,shop=prefs.shop,model=v.s.tubes[id]
 const t=profile(doc.design,id),list=t.bends
 const stay=/^(cs|ss)/.test(id),seat=id==='st'
 const mode=t.mode||'feed',feed=mode==='feed'
 const setMode=async(next:string)=>{
  try{
   const updated=await rpc<Tube>('convert',{design:doc.design,id,mode:next})
   await tube(id,updated);choose(0)
  }catch(e){v.problem(e)}
 }
 const save=(i:number,value:Partial<Bend>)=>{tube(id,{bends:list.map((b,j)=>i===j?{...b,...value}:b)})}
 const remove=(index:number)=>{tube(id,{bends:list.filter((b,i)=>i!==index)});choose(Math.max(0,index-1))}
 const add=()=>{
  const die=dieDefault(shop,id)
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
   <Select label="Die" inline value={valid?b.die!:''} set={pick} options={[['','Custom radius'],...shop.dies.map(d=>[d.id,d.name] as const)]}/>
   <NumberBox label="Bend radius" v={b.radius} digits={3} min={1} set={radius=>update({radius,die:''})} convert={prefs.unit} help="Radius to the tube centerline"/>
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
 <small>Look into the first end along the feed. Begin with the single reference stripe at the top. Each turn is relative to the previous setting with the die held fixed.</small>
 </>
}
export function ScheduleTable({schedule:sc,active=0,choose=()=>{},quiet=false}:{schedule?:Schedule,active?:number,choose?:(n:number)=>void,quiet?:boolean}){
 const v=useV(),shop=v.prefs.shop
 if(!sc)return <div className="pending">Calculating the developed length…</div>
 if(sc.error)return <Hint warning>{sc.error}</Hint>
 const t=profile(v.doc.design,sc.id)
 const rows=sc.rows.map(b=>({...b,...dieInfo(shop,t,b)}))
 const row=rows.findIndex(r=>r.index===active),focus=rows[row<0?0:row]
 const n=(val:number)=>fmt(val,2)
 return <div className={'runTable'+(quiet?' small':'')}>
   <div className="runTitle"><h3>Bender sequence</h3><span>{markDescription(sc)}</span><div className="grow"/><span className="badge">mm</span>
   {rows.length>0&&<Button icon={Box} kind="subtle" onClick={()=>{v.setSub(sc.id+'|'+Math.max(0,row));v.setModal('rehearse')}}>Rehearse bends</Button>}</div>
   {rows.length>0?<><div className="tscroll">
   <table className="table bendtable">
    <thead><tr><th>Order</th><th>Feed straight</th><th>Start mark</th><th>End mark</th><th>Turn stock</th><th>Bend</th><th>Radius</th><th>Arc</th></tr></thead>
    <tbody>{rows.map(b=><tr tabIndex={0} className={b.index===active?'hot':''} key={b.i} onClick={()=>choose(b.index)} onKeyDown={e=>{if(e.key==='Enter')choose(b.index)}}>
      <td><span className="orderdot">{b.i}</span></td><td>{n(b.feed)}</td>
      <td><strong>{n(b.mark)}</strong></td><td>{n(b.finish)}</td><td><strong>{b.rotation}</strong></td><td>{fmt(b.turn)}°</td><td>{compact(b.radius,3)}</td><td>{n(b.arc)}</td>
    </tr>)}</tbody>
   </table></div>
   <div className="runNotes"><span>Look from <b>{sc.from}</b> toward <b>{sc.to}</b>. Start stripe up, die at <b>{[12,3,6,9][shop.dieClock/90]} o’clock</b>. Turn stock as shown.</span><span><span>Tail</span> <b>{n(sc.remaining)} mm</b></span></div>
   {focus?.die&&!focus.warn&&(focus.adjusted!==focus.turn||focus.mark!==focus.pointer)&&<Hint>Step {focus.i} · {focus.die.name} calibration. Set pointer to <b>{n(focus.pointer)} mm</b> and bend to <b>{n(focus.adjusted)}°</b> for a finished {fmt(focus.turn)}°.</Hint>}
   {rows.filter(r=>r.warn).map(r=><Hint warning key={r.i}>Bend {r.i} · {r.warn}. Use the design numbers above until corrected.</Hint>)}
   </>:<Hint>Straight tube · no bends. Use {n(sc.total)} mm between your selected ends, including allowances.</Hint>}
   {sc.stockWarning&&<Hint warning>The selected stock is short. Allow at least {n(sc.total)} mm of usable length.</Hint>}
  </div>
}

