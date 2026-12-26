import React,{useMemo,useState} from 'react'
import {ArrowDownRight,ArrowRight,ArrowUpRight,Box,ChevronRight,Eye,RotateCw,RotateCcw} from 'lucide-react'
import {Segment} from '../Controls'
import {useV} from '../studio'
import {fmt,sin,cos} from '../math'
import {faceCue,sawNote,sawRange,sawSize} from '../shop'
import {actionAt,labelAt,type Pass} from '../passPlan'
import {passDrawing} from '../print/passes'
import {SheetPreview} from '../print/svg'
import {Flip} from './Flip'
import {swing} from './motion'
import type {Card} from './cards'
import {describe,num,clockAt,markSide,type Bend,type Square,type Mill} from './wire'

function Value({name,children,sub}:{name:string,children:React.ReactNode,sub?:React.ReactNode}){
 return <div className="flVal"><span>{name}</span><b>{children}</b>{sub&&<small>{sub}</small>}</div>
}
function MillSetup({card,pass,d}:{card:Card,pass:Pass,d:Mill}){
 const v=useV(),{shop}=v.prefs
 const {s,p}=pass,info=describe(d),marks=markSide(card.id)
 const off=shop.angle==='off',c=sawSize(p,s).split(' · '),prior=card.prior
 const [mode,set]=useState<'mill'|'move'>('mill')
 const motion=useMemo(()=>prior&&swing(prior,pass),[prior,pass])
 const art=useMemo(()=>passDrawing(pass,174,62,off),[pass,off])
 const Dir=pass.level?ArrowRight:s.rise?ArrowUpRight:ArrowDownRight
 const clock=(n:number)=>clockAt(n)+' · '+faceCue(n)
 return <>
  <div className="flValues">
   <Value name={(p.trial?.diameter?'Effective · ':'')+(off?'Off square':'Included angle')} sub={fmt(off?d[3]:d[4],2)+'° '+(off?'included':'off square')}>{fmt(off?d[4]:d[3],2)}°</Value>
   <Value name={info.focus} sub={info.subtitle}><Dir strokeWidth={2.5}/>{labelAt(pass)}</Value>
   <Value name={sawRange(s)?'Hole saw · Taper':'Hole saw'} sub={[...c.slice(1),sawRange(s)].filter(Boolean).join(' · ')||'Round receiver'}>{num(d[6],4)}<em>mm</em></Value>
  </div>
  {sawRange(s)&&<p className="flAlert">{sawNote(p,s)}</p>}
  {p.approximation&&<p className="flAlert">Local section estimate. Check the finished contour against the part.</p>}
  <div className="flTool">
   {motion?<Segment label="Setup view" value={mode} onChange={set} options={[[ 'mill','Mill setup',Eye],['move','Move from '+prior!.code,Box]]}/>:<b>Vertical spindle</b>}
   <Segment value={shop.angle} label="Read angles as" onChange={angle=>v.setShop({angle})} options={[['included','Included'],['off','Off square']]}/>
  </div>
  {motion&&mode==='move'?<Flip scene={v.data} prior={prior!} pass={pass} move={motion}/>:<div className="flMill"><SheetPreview sheet={art}/></div>}
  <div className="flChecks">
   <div><b>{pass.move==='start'?'Start at '+p.end:pass.move==='same'?'Keep '+p.end+' at saw':'Swap ends'}{pass.flip?' · Tilt reverses':''}</b><p>{actionAt(pass)}</p></div>
   <div><b className="flSingle">Single · {marks.single}</b><p>{clock(d[7])}</p></div>
   <div><b className="flDouble">Double · {marks.double}</b><p>{clock(d[8])}</p></div>
  </div>
  <p>{info.notes[2]}{pass.bent?' Check the tilt on this straight only.':''}</p>
 </>
}
function TurnDial({d}:{d:Bend}){
 const angle=d[10],die=d[11]
 return <svg viewBox="0 0 182 172" role="img" aria-label={'Single stripe at '+clockAt(angle)+', die at '+clockAt(die)}>
  <circle cx="91" cy="86" r="58" fill="#f0f5fb" stroke="#9cafc9"/>
  <circle cx="91" cy="86" r="43" fill="white" stroke="#ccd7e5"/>
  {Array.from({length:12},(_,i)=>
   <g key={i} transform={'translate(91 86) rotate('+i*30+')'}><path d="M0 -58V-52" stroke="#536175" strokeWidth="1.2"/></g>)}
  {[12,3,6,9].map((n,i)=><text key={i} x={91+74*sin(i*90)} y={91-74*cos(i*90)} textAnchor="middle" fill="#273950" fontSize="12">{n}</text>)}
  <path transform={'translate(91 86) rotate('+die+')'} d="M-7 -68H7L0 -58Z" fill="#bc4b1d"/>
  <path transform={'translate(91 86) rotate('+angle+')'} d="M0 -57V-34" stroke="#175bd9" strokeWidth="5"/>
  <text x="91" y="91" textAnchor="middle" fill="#132238" fontSize="19" fontWeight="700">{d[2]}</text>
 </svg>
}
function BendSetup({card,d}:{card:Card,d:Bend}){
 const {run}=card,info=describe(d)
 const Icon=d[9]<0?RotateCcw:RotateCw
 const next=run?.rows[d[1]]
 return <>
  <div className="flValues">
   <Value name="Bend start" sub={'Pointer '+fmt(d[5],2)+' mm'}>{fmt(d[4],2)}<em>mm</em></Value>
   <Value name={d[1]===1?'Initial rotation':'Rotate from previous'} sub={info.focus}>{Math.abs(d[9])>.005&&Math.abs(d[9])<179.995&&<Icon/>}{info.lead}</Value>
   <Value name={d[14]?'Loaded bend':'Loaded · Nominal'} sub={'Released '+fmt(d[8],2)+'°'}>{fmt(d[7],2)}°</Value>
  </div>
  <p className={d[14]?'':'flAlert'}>{info.notes[2]}</p>
  <div className="flBend">
   <div className="flFeed">
    <h3>{info.subtitle} <ChevronRight size={19}/> {d[3]?'Longest tip':'Joint datum'}{d[12]!==0?' + '+num(d[12])+' mm lead':''}</h3>
    <p>Mark from the feed edge of the blank.</p>
    <div className="flBar">
     <b>{d[2]}</b><div>{run?.rows.map(r=><i key={r.i} className={r.i===d[1]?'active':''} style={{left:r.mark/run.total*100+'%',width:r.arc/run.total*100+'%'}} title={'Bend '+r.i+' · '+num(r.mark)+' mm'}><span>{r.i}</span></i>)}</div><b>{run?.to}</b>
    </div>
    <p>Blank <strong>{fmt(d[13],2)} mm</strong>{next&&<> · Next mark <strong>{fmt(next.mark,2)} mm</strong></>}</p>
    <div className="flDie"><span>{card.die||'Nominal die'}</span><b>{fmt(d[6],2)} mm CLR</b></div>
   </div>
   <div className="flDial"><TurnDial d={d}/><span><b>Single {clockAt(d[10])}</b> · Die {clockAt(d[11])}</span></div>
  </div>
  <div className="flChecks"><div><b>{info.focus}</b><p>{info.notes[1]}</p></div><div><b>Arc length</b><p>{fmt(card.row!.arc,2)} mm</p></div><div><b>End of bend</b><p>{fmt(card.row!.finish,2)} mm</p></div></div>
 </>
}
function SquareSetup({card,d}:{card:Card,d:Square}){
 const v=useV(),info=describe(d)
 const f=v.s.stayJoints?.find(j=>j.spec.id===card.id&&j.spec.end===d[1])
 return <>
  <div className="flValues">{info.values.map(m=><Value key={m.name} name={m.name}>{fmt(m.value,m.digits)}<em>{m.unit}</em></Value>)}</div>
  <div className="flSquare">
   <h3>{info.focus} · {info.lead}</h3>
   <p>{f?.spec.name}</p>
   <p>{info.notes.join(' ')}</p>
   {f&&<p>Tube OD {fmt(f.tubeOd,3)} mm · ID {fmt(f.tubeId,3)} mm · Straight available {fmt(f.straight,2)} mm</p>}
   {f?.notes.map((n,i)=><p className="flAlert" key={i}>{n}</p>)}
  </div>
 </>
}
export function Station({card}:{card:Card}){
 const d=card.data
 if(card.held||!d)return <div className="flHeld"><h3>Review before machining</h3><p>{card.held}</p><p>Resolve the setup on the full drawing before using this step. Machine values and phone card withheld.</p></div>
 if(d[0]==='M')return <MillSetup card={card} pass={card.pass!} d={d}/>
 return d[0]==='B'?<BendSetup card={card} d={d}/>:<SquareSetup card={card} d={d}/>
}
