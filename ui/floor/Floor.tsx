import React,{useMemo,useState,useRef} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronRight,Drill,FileDown,NotebookPen,QrCode,Route,Scissors,TriangleAlert,X} from 'lucide-react'
import {Button,IconButton,ModalBox,Segment} from '../Controls'
import {useV} from '../studio'
import {journal} from '../bench'
import {shopName} from '../types'
import {useShopCuts} from '../Notching'
import {useSchedule} from '../Bends'
import {saveOutput} from '../bridge'
import {cardPages} from '../print/cards'
import {pdfFile} from '../print/pdf'
import type {Batch} from '../print/book'
import type {End} from '../passPlan'
import {allCards,byFile,issueCards,tubeCards,type Card,type Issued} from './cards'
import {Phone,RecordPanel,Review} from './Records'
import {Station} from './Station'
import './floor.css'

const name={mill:'Bridgeport',bend:'Bender',square:'Square cut'}
const symbol={mill:Drill,bend:Route,square:Scissors}
const tools={phone:'Phone card',log:'Measurements',review:'Older cards'}
type Tab=keyof typeof tools
function orderFrom(ctx:Batch,stamps:Issued[]){
 // Start with the most recently printed order if it still matches this tube.
 const orders:Record<string,End>={}
 for(const id of new Set(stamps.filter(s=>/\.B/.test(s.card)).map(s=>s.card.split('.')[0]))){
   if(!Object.hasOwn(ctx.s.tubes,id))continue
   const b=tubeCards(ctx,id,'B').find(c=>c.kind==='mill'&&c.step.startsWith('B')&&!c.held)
   if(b&&stamps.some(s=>s.card===b.key&&s.code===b.code))orders[id]='B'
 }
 return orders
}
type Session={selection?:string,order?:Record<string,End>}
function FloorBody({ctx,session}:{ctx:Batch,session:Session}){
 const v=useV(),{doc,prefs}=v,book=journal(prefs)
 const project=v.path?byFile(v.path,doc):''
 const issued=(book.issued||[]).filter(r=>r.project===project)
 const [orders,setOrders]=useState(()=>session.order??orderFrom(ctx,issued))
 const all=useMemo(()=>allCards(ctx,orders),[ctx,orders])
 const initial=v.page==='Notching'?v.notch:v.page==='Stays'?v.stay:v.id
 const [choice,choose]=useState(()=>session.selection||all.find(c=>c.id===initial&&(v.page!=='Notching'||c.kind!=='bend'&&c.step.startsWith(v.end)))?.key||all.find(c=>c.id===initial)?.key||'')
 const [tab,open]=useState<Tab>(),[busy,work]=useState(false)
 const [status,say]=useState('')
 const ids=Array.from(new Set(all.map(c=>c.id)))
 const card=all.find(c=>c.key===choice)||all[0]
 if(!card)return <div className="pending">No setup cards for this design. Open the tube drawing or use Build tools.</div>
 const {id}=card,group=all.filter(c=>c.id===id),index=group.indexOf(card)
 const change=issued.filter(s=>!all.some(c=>!c.held&&c.key===s.card&&c.code===s.code))
 const current=change.find(r=>r.card===card.key)
 const recorded=book.floor?.some(r=>r.project===project&&r.card===card.key&&r.code===card.code)
 const differentEnds=['A','B'].every(e=>group.some(c=>c.kind!=='bend'&&c.step.startsWith(e)))
 const pick=(a?:Card)=>{
   if(!a)return
   session.selection=a.key;choose(a.key);say('')
   if(tab==='review'||tab==='phone'&&a.held)open(undefined)
 }
 const first=orders[id]||'A'
 const setFirst=(e:End)=>{
   session.order={...orders,[id]:e};setOrders(session.order)
   pick(group.find(x=>x.kind!=='bend'&&x.step.startsWith(e)))
 }
 function toggle(t:Tab){open(tab===t?undefined:t)}
 const output=async()=>{
  if(busy)return
  work(true);say('')
  try{
    const title=[doc.name,'Rev',doc.revision,card.part,'Shop cards'].join(' ')
    const sheets=cardPages(ctx,group)
    const path=await saveOutput(title,'pdf',await pdfFile(sheets,doc,title))
    if(!path)return
    const refs=group.filter(c=>c.link)
    if(project&&refs.length)v.pref({book:{...book,issued:issueCards(book.issued||[],project,refs,new Date().toISOString())}})
    say(project?'Saved '+sheets.length+(sheets.length===1?' page':' pages'):'Saved · Save your bike first to track changes')
  }catch(e){v.problem(e)}finally{work(false)}
 }
 const detail=()=>{
    if(card.kind==='bend'&&/^(cs|ss)L?$/.test(id)){
      v.setStay(id);v.go('Stays');v.setSub('find-stay/feed')
    }else if(card.kind==='bend'){v.setId(id);v.dismiss();v.inspect('Tubes')}
    else{v.setNotch(id);v.setEnd(card.step[0] as End);v.go('Notching');v.setSub('find-notch/mill')}
 }
 return <div className={'flStage'+(tab?' flWide':'')}>
  <aside className="flNav">
   <label>Tube<select aria-label="Shop tube" value={id} onChange={e=>pick(all.find(a=>a.id===e.target.value))}>
     {ids.map(t=><option key={t} value={t}>{shopName(t)}</option>)}
   </select></label>
   <div className="flSequence">
    {group.map((a,i)=>{
      const Icon=symbol[a.kind]
      return <button key={a.key} className={a===card?'selected':''} aria-current={a===card?'step':undefined} onClick={()=>pick(a)}>
       <Icon size={17}/><span><small>{i+1} · {name[a.kind]}</small><b>{a.title}</b></span>
       {a.held||change.some(r=>r.card===a.key)?<TriangleAlert size={16}/>:a===card?<ChevronRight size={16}/>:null}
      </button>
    })}
   </div>
   {differentEnds&&<div className="flSwitch"><span>Cut order</span>
    <Segment label="First cut end" value={first} onChange={setFirst} options={[['A','A first'],['B','B first']]}/></div>}
   {group.some(c=>c.kind==='bend')&&<div className="flSwitch"><span>Feed end · All bends</span>
    <Segment label="Bender feed end" value={prefs.shop.schedule.reverse?'B':'A'} onChange={n=>v.setShop({schedule:{...prefs.shop.schedule,reverse:n==='B'}})} options={[['A','From A'],['B','From B']]}/></div>}
   <div className="flLinks">
    <Button onClick={detail}>Open full drawing</Button>
    <Button icon={FileDown} onClick={output} disabled={busy}>Tube cards PDF</Button>
    {status&&<small role="status">{status}</small>}
    {!!change.length&&<Button className="flStale" icon={TriangleAlert} onClick={()=>toggle('review')}>{change.length} older {change.length===1?'card':'cards'}</Button>}
    {!project&&<small>Save the bike to track exported cards and readings.</small>}
    {doc.design.linkage&&<small>For moving rear tubes, use Suspension → Arms.</small>}
   </div>
  </aside>
  <div className="flWork">
   <div className="flTop">
    <div><span className="overline">{name[card.kind]} · {card.part}</span><h2>{card.title}</h2></div>
    <div className="flActions">
     {card.link&&<code>{card.code}</code>}
     <Button icon={QrCode} aria-pressed={tab==='phone'} disabled={!card.link} onClick={()=>toggle('phone')}>Phone card</Button>
     <Button icon={NotebookPen} aria-pressed={tab==='log'} onClick={()=>toggle('log')}>Measurements{recorded&&<Check size={14}/>}</Button>
    </div>
   </div>
   <div className="flScroll scroll" key={card.key}>
    <div className="flCenter">
     {current&&<div className="flAlert" role="alert"><b>Older card {current.code}</b> · The printed setup has changed. Retire the previous copy.</div>}
     <Station card={card} key={card.code}/>
    </div>
   </div>
   <div className="flFoot">
    <Button icon={ArrowLeft} disabled={index===0} onClick={()=>pick(group[index-1])}>Previous</Button>
    <span>Step {index+1} of {group.length}</span>
    <Button kind="primary" onClick={()=>index+1===group.length?v.dismiss():pick(group[index+1])}>{index+1===group.length?'Close':'Next step'}<ArrowRight size={17}/></Button>
   </div>
  </div>
  {tab&&<aside className="flPanel scroll">
    <div className="flPanelTitle"><h3>{tools[tab]}</h3><IconButton title="Close panel" icon={X} onClick={()=>open(undefined)}/></div>
    {tab==='phone'?<Phone key={card.code} card={card}/>:tab==='review'?<Review changed={change} pick={key=>{
      const found=all.find(a=>a.key===key)
      if(found)pick(found)
      else say('This step is no longer in the drawing.')
    }}/>:<RecordPanel key={card.code} project={project} card={card} all={all}/>}
  </aside>}
 </div>
}
export function Floor(){
 const v=useV(),{prefs}=v
 const cuts=useShopCuts(),runs=useSchedule(),session=useRef<Session>({})
 const ctx=useMemo<Batch|undefined>(()=>cuts&&runs.st?
  {...v.data,shop:prefs.shop,print:prefs.print,...cuts,runs}:undefined,[v.data,prefs.shop,prefs.print,cuts,runs])
 return <ModalBox title="Shop floor" tag={v.doc.name+'  /  Rev '+v.doc.revision} wide extra="floorModal">
   {ctx?<FloorBody ctx={ctx} session={session.current}/>:<div className="pending">Preparing the shop drawings…</div>}
 </ModalBox>
}
