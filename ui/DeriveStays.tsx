import React,{useState,useMemo,useRef,useEffect} from 'react'
import {Check,Search,LoaderCircle,Route,AlertTriangle,SlidersHorizontal,ArrowDown,ArrowUp} from 'lucide-react'
import {useV} from './studio'
import {Button,Hint,ModalBox,NumberBox,Select,Segment} from './Controls'
import type {Die,Doc,Patch,Row,Schedule,Solution,V,Unit} from './types'
import {profile,shopName} from './types'
import {compactU,fmt,fmtU} from './math'
import {rpc,errorText} from './bridge'
import {savedDie} from './tooling'
import {feedPlace,turnWords,stayEnd} from './shop'
import {hardwareLabel,installedPart,nameOf} from './rearPartsData'
import './derive.css'

type Trial={tire:number,arm:number,ring:number,endStraight:number,between:number,maxTurn:number,rise:number,count:number}
type Point=[number,number,number,number,number]
type Gap={id:string,kind:'tire'|'arm'|'ring',index:number,station:number,measured:boolean,gap:number,goal:number,surface:V,target:V}
type Step=Row&{machine?:{die:string,name:string,pointer:number|null,scale:number|null,warnings:string[],outsideTestAngles:boolean}}
type Hand={id:string,fromA:number,fromB:number,provisional:boolean,points:Point[],length:number,schedule:Omit<Schedule,'rows'>&{rows:Step[]}}
type Plan={matches:boolean,bends:number,radius:number,die:string,review:string[],reasons:string[],patch?:Patch,gaps:Gap[],hands:Hand[],reserve:number,totalTurn:number}
type Result={options:Plan[],key:string,tested:number,checked:number,matches:number,original:Gap[],note:string}
const handName=(s:string)=>s.endsWith('L')?'Non-drive':'Drive'
const name=(g:Gap)=>g.kind==='tire'?'Tire':g.kind==='arm'?'Crank arm':'Ring '+(g.index+1)
const gapKey=(g:Gap)=>g.id+'/'+g.kind+'/'+g.index
const lengthLabel=(u:Unit,digits:number)=>(n:number)=>fmtU(n,u,digits)+' '+u
const unitName=(u:Unit)=>u==='in'?'inches':'millimeters'
const label=(g:Gap)=>g.kind==='tire'?'Tire envelope':g.measured?'Measured':'Estimate'
const at=(p:V):Point=>[p.x,p.y,p.z,0,0]
const xy=(ps:number[][])=>'M'+ps.map(p=>p.join(',')).join(' L')
function Plot({current,hand,gaps,side,end}:{current:Solution,hand:Hand,gaps:Gap[],side:boolean,end:string}){
 const tube=current.tubes[hand.id],thickness=side?3:4,{unit,digits}=useV().prefs,length=lengthLabel(unit,digits)
 const before:Point[]=tube.stations.map(q=>[q.p.x,q.p.y,q.p.z,q.h,q.w])
 const points=hand.points,all=[...points,...before,...gaps.flatMap(g=>[at(g.target),at(g.surface)])]
 const ext=all.map(p=>side?p[1]:p[2])
 const lo=Math.min(...all.map(p=>p[0])),hi=Math.max(...all.map(p=>p[0]))
 const y0=Math.min(...ext),y1=Math.max(...ext)
 const h=side?220:174
 const scale=Math.min(574/Math.max(1,hi-lo),(h-48)/Math.max(1,y1-y0+Math.max(...all.map(p=>p[thickness]))))
 const pos=(p:Point)=>[326+(p[0]-(lo+hi)/2)*scale,h/2+7+(side?-1:1)*((side?p[1]:p[2])-(y0+y1)/2)*scale]
 const outline=(pts:Point[])=>{
    const edge=(sign:number)=>pts.map((p,i)=>{
       const a=pos(pts[Math.max(i-1,0)]),b=pos(pts[Math.min(i+1,pts.length-1)]),c=pos(p)
       const x=b[0]-a[0],y=b[1]-a[1],f=sign*.5*scale*p[thickness]/Math.max(.0001,Math.hypot(x,y))
       return [c[0]-y*f,c[1]+x*f]
    })
    return xy([...edge(1),...edge(-1).reverse()])+' Z'
 }
  return <svg className="derivePlot" aria-label={handName(hand.id)+' stay comparison · '+(side?'side':'top')+' view, front to the right'} role="img" viewBox={'0 0 650 '+h}>
   <text x="15" y="18">{side?'SIDE · FRONT →':'TOP · FRONT →'}</text>
   <text x="635" y="18" textAnchor="end">{handName(hand.id)} side</text>
   <path d={outline(before)} stroke="#778ba5" strokeDasharray="5 4" strokeWidth="1.4" fill="#8da4ba" fillOpacity=".065"/>
   <path d={outline(points)} stroke="#096d72" fill="#28ad9d" strokeWidth="1.6" fillOpacity=".24" strokeLinejoin="round"/>
   <path d={xy(points.map(pos))} fill="none" stroke="#11736c" strokeDasharray="8 3 2 3" strokeWidth="1"/>
   {hand.schedule.rows?.map(b=>{
     const [x,y]=pos(at(b.start))
     return <g key={b.i} transform={'translate('+x+' '+y+')'}><circle r="8" fill="#126d6b" stroke="white" strokeWidth="1.5"/>
       <text className="deriveWhite" y="3.5" textAnchor="middle">{b.i}</text><title>Bend {b.i} start</title></g>
   })}
   {gaps.map(g=>{
     const [x,y]=pos(at(g.surface)),[x2,y2]=pos(at(g.target))
     return <g key={gapKey(g)} stroke={g.gap+.00001<g.goal?'#ce3f13':'#bc7715'} strokeWidth="1.8">
       <title>{name(g)} · {length(g.gap)} at {length(g.station)} from A</title>
       <line x1={x} y1={y} x2={x2} y2={y2}/><circle fill="white" cx={x2} cy={y2} r="2.6"/>
     </g>
   })}
   {[points[0],points.at(-1)!].map((q,i)=>{
     const [x,y]=pos(q)
     return <text key={i} x={x+(i?15:-15)} y={y+4} textAnchor="middle">{i?'B':'A'}<title>{i?end:'Dropout'}</title></text>
   })}
 </svg>
}
// A usable shape may still have an unresolved cut, blank or die correction.
// Review both hands before showing either feed sheet for a linked pair.
const applicable=(p:Plan)=>!!p.patch&&p.matches&&!p.reasons.length
function hold(p:Plan,hand?:Hand){
 const first=(items:string[])=>hand&&items.find(r=>r.startsWith(handName(hand.id)))||items[0]
 if(!applicable(p))return first(p.reasons)||'Adjust the clearance targets, straight lengths or die.'
 for(const h of hand?[hand,...p.hands.filter(h=>h!==hand)]:p.hands){
    const s=h.schedule
    if(s.error)return s.error
    if(h.provisional||s.provisional||s.stockWarning||s.cropWarning||!s.cutLength||s.cutLength<=0||!s.rows?.length)
       return p.review.find(r=>r.startsWith(handName(h.id)+' ·'))||handName(h.id)+' · Check end cuts and stock placement.'
    if(p.die)for(const row of s.rows){
       const c=row.machine
       if(c?.outsideTestAngles)return handName(h.id)+' bend '+row.i+' is outside your test angles.'
       if(!c||c.die!==p.die||c.warnings.length||!Number.isFinite(c.scale)||!Number.isFinite(c.pointer))
         return c?.warnings[0]||'Check the selected die and its corrections.'
    }
 }
 return first(p.review)
}
function Run({hand,die,end}:{hand:Hand,die?:Die,end:string}){
 const run=hand.schedule,{unit:u,digits}=useV().prefs
 const corrected=!!(die?.test||die?.window||die?.comp||die?.percent||die?.adjust)
 const lead=run.from+' ('+(run.reverse?end:'Dropout')+')'
 return <section className="deriveFeed">
    <div className="deriveLabel"><strong>Bender preview · {handName(hand.id)} · {run.from} → {run.to}</strong><b>Cut blank {fmtU(run.cutLength!,u,digits)} {u}</b></div>
    <div>Look from <b>{lead}</b> toward {run.to}. Die position · <b>{feedPlace(run.dieClock)}</b>. Start with the single stripe up. Roll from there for bend 1, then from the previous bend.</div>
    <table className="table" aria-label={handName(hand.id)+' bender preview'}><thead><tr><th>#</th><th>Start</th><th>Feed</th><th>Roll stock</th><th>Released</th>{corrected&&<><th>Pointer</th><th>Scale</th></>}</tr></thead>
    <tbody>{run.rows.map(b=>{
      return <tr key={b.i}><td>{b.i}</td><td>{fmtU(b.mark,u,digits)}</td><td>{fmtU(b.feed,u,digits)}</td><td>{turnWords(b.stockTurn,2)}</td><td>{fmt(b.turn,2)}°</td>
         {corrected&&<><td>{fmtU(b.machine!.pointer!,u,digits)}</td><td>{fmt(b.machine!.scale!,2)}°</td></>}</tr>
    })}</tbody></table>
    <div><b>Start</b> is the mark in {unitName(u)} from the lead edge. <b>Feed</b> is the straight distance in {unitName(u)} from that edge for bend 1, then from the end of the previous bend. CW means clockwise. CCW means counterclockwise.</div>
    <small>Released is the angle after springback. {corrected?'Pointer ('+unitName(u)+' from the lead edge) and scale use your saved die corrections.':'Design marks only. No machine corrections applied.'} Verify on scrap before bending.</small>
 </section>
}

export function DeriveStays(){
 const v=useV(),{g,doc,prefs,s}=v
 const shop=prefs.shop,locked=!!doc.setups?.locked,{unit:u,digits}=prefs,length=lengthLabel(u,digits)
 const [id,pick]=useState(v.stay),stock=profile(doc.design,id)
 const chain=id.startsWith('cs'),paired=!g.asymmetric
 const initial=Math.max(0,Math.min(100,g.minGap))
 const [trial,edit]=useState<Trial>({tire:initial,arm:initial,ring:initial,endStraight:25,between:25,maxTurn:40,rise:0,count:0})
 const dies=shop.dies.filter(q=>!q.window?.retired)
 const defaultDie=(tube:string)=>{
    const t=profile(doc.design,tube)
    const linked=dies.find(q=>q.id===t.bends[0]?.die)??savedDie(shop,tube)??dies.find(q=>q.id.startsWith('Cobra')&&(!q.diameter||Math.abs(q.diameter-t.w)<.2))??dies.find(q=>!q.diameter)
    return linked?[linked.id]:[]
 }
 const [selected,select]=useState(()=>defaultDie(id))
 const [manual,type]=useState(!selected.length)
 const [radius,change]=useState(stock.bends[0]?.radius||115)
 const [idx,choose]=useState(0),[left,flip]=useState(id.endsWith('L')),[side,orient]=useState(false)
 const viewed=paired?id.slice(0,2)+(left?'L':''):id
 const [atFeed,scrolled]=useState(false)
 const [answer,show]=useState<{doc:Doc,signature:string,value:Result}>()
 const [error,fail]=useState(''),[busy,wait]=useState(false)
 const live=useRef(0),setup=useRef<HTMLDivElement>(null),preview=useRef<HTMLDivElement>(null)
 useEffect(()=>{
    const previous=document.activeElement
    setup.current?.querySelector('select')?.focus({preventScroll:true})
    return ()=>{
      live.current++
      if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true})
    }
 },[])
 const args={...trial,tube:id,...manual?{radius}:{dieIds:selected}}
 const [revision,revise]=useState(0)
 // Numeric edits commit on blur. Invalidate the previous result as soon
 // as typing starts so a pending edit can never apply the old proposal.
 const invalidate=(e:React.FormEvent<HTMLDivElement>)=>{
    if(answer&&e.target instanceof HTMLInputElement&&e.target.type==='text')revise(k=>k+1)
    fail('')
 }
 const signature=JSON.stringify([revision,args,shop.schedule,shop.dieClock,shop.dies.filter(d=>selected.includes(d.id))])
 const result=answer?.doc===doc&&answer?.signature===signature?answer.value:undefined
 const stale=!!answer&&!result
 const plan=result?.options[idx]
 const hand=plan?.hands.find(h=>h.id.endsWith('L')===left)??plan?.hands[0]
 const gaps=useMemo(()=>plan?.gaps.filter(c=>c.id===hand?.id)??[],[plan,hand])
 const end=stayEnd(v.data,viewed)
 const die=dies.find(a=>a.id===plan?.die)
 const reason=plan&&hold(plan,hand)
 const notes=plan?[...new Set([...plan.reasons,...plan.review])].filter(q=>q!==reason):[]
 const setTube=(t:string)=>{
    if(paired&&t.slice(0,2)===id.slice(0,2)){flip(t.endsWith('L'));return}
    const next=defaultDie(t)
    pick(t);flip(t.endsWith('L'));select(next);type(!next.length);change(profile(doc.design,t).bends[0]?.radius||115);fail('')
 }
 const search=async()=>{
    const key=++live.current
    wait(true);fail('');show(undefined);scrolled(false)
    preview.current?.scrollTo(0,0)
    try{
       const value=await rpc<Result>('derive_stay_bends',{doc,shop,...args})
       if(key===live.current){choose(0);show({doc,signature,value})}
    }catch(e){if(key===live.current)fail(errorText(e))}
    finally{if(key===live.current)wait(false)}
 }
 const apply=async()=>{
    if(!plan?.patch||!applicable(plan)||locked||busy)return
    wait(true)
    if(await v.tryPatch(plan.patch,true,doc)){
       v.setStay(hand?.id??id);v.dismiss()
       v.go('Stays');v.setSub('find-stay/bends')
      v.say(reason?'Trial bends applied. Resolve the review items before cutting. Ctrl+Z restores the old layout.':'Bends applied. Check both end cuts and the feed sheet. Ctrl+Z restores the old layout.')
    }else wait(false)
 }
 const field=(key:keyof Trial,name:string,max:number,degree=false,help?:string)=>
   <NumberBox label={name} v={trial[key]} unit={degree?'°':'mm'} min={degree?1:0} max={max} disabled={busy} help={help} set={n=>{edit(old=>({...old,[key]:n}));fail('')}}/>
 const active=g.bbPresent&&chain
 const yoke=installedPart(doc,'yoke')
 const tags=[compactU(g.rearDia,u,digits)+' × '+compactU(g.rearTire,u,digits)+' '+u+' rear',...active?[g.ring+' T',compactU(g.chainLine,u,digits)+' '+u+' chainline',compactU(g.crank,u,digits)+' '+u+' cranks']:[],compactU(stock.h,u,digits)+' × '+compactU(stock.w,u,digits)+' '+u+' stock']
 const original=(gap:Gap)=>result?.original.find(q=>gapKey(q)===gapKey(gap))
 const valid=!!plan&&applicable(plan)
 const cards=result?.options??[]
 return <ModalBox units title="Derive stay bends" tag={shopName(viewed)+' · Trial layouts in '+unitName(u)} wide cycleTab extra="deriveModal" foot={<>
    <span className={'minor'+(reason?' deriveHeld':'')} role="status">{busy?plan?'Applying bends…':'Checking bend layouts…':reason?valid?'Trial only · cutting on hold':'No match · current stays unchanged':result?result.tested+' trials · '+result.checked+' fully checked · '+result.matches+' matched':stale?'Inputs changed · search again':'Current bike unchanged'}</span>
    <div className="grow"/>
    {valid&&!reason&&<Button kind="subtle" icon={atFeed?ArrowUp:ArrowDown} onClick={()=>{const el=preview.current;if(el)el.scrollTo(0,atFeed?0:el.scrollHeight)}}>{atFeed?'Back to plans':'Bender preview'}</Button>}
    <Button onClick={v.dismiss}>Cancel</Button>
    <Button kind="primary" disabled={!valid||busy||locked} icon={Check} onClick={apply}>{valid&&reason?'Apply trial to ':'Apply to '}{paired?'both stays':handName(id).toLowerCase()+' stay'}</Button>
 </>}>
 <div className="deriveGrid">
   <div className="deriveSetup" ref={setup} onChange={invalidate}>
    <Select aria="Stay to derive" value={viewed} set={setTube} disabled={busy} accent options={['cs','csL','ss','ssL'].map(k=>[k,shopName(k)])}/>
   <div className="deriveHint">{paired?'Linked sides · both must fit':'Independent sides · changes one stay'}</div>
   <h4>Minimum clearance</h4>
   {field('tire','Rear tire',100)}
   {active&&(!g.asymmetric||!id.endsWith('L'))&&field('ring','Chainring',100)}
   {active&&field('arm','Crank arm',100)}
   <h4>Bender</h4>
   <Select label="Bends" inline value={String(trial.count)} disabled={busy} options={[[ '0','Auto · 1 to 3'],['1','One'],['2','Two'],['3','Three']]} set={n=>edit({...trial,count:+n})}/>
    <Segment label="Die selection" value={manual?'manual':'rack'} onChange={t=>{if(!busy){type(t==='manual');fail('')}}} options={[['rack','Saved dies'],['manual','Enter radius']]}/>
   {manual?<NumberBox label="Centerline radius" v={radius} min={1} max={20000} set={change} disabled={busy}/>:<>
     <div className="deriveDies">{dies.map(d=><label key={d.id}>
      <input type="checkbox" checked={selected.includes(d.id)} disabled={busy||selected.length>=5&&!selected.includes(d.id)} onChange={e=>select(e.target.checked?[...selected,d.id]:selected.filter(k=>k!==d.id))}/>
      <span title={d.name}>{d.name}</span><b>R{compactU(d.radius,u,digits)}</b></label>)}</div>
       <div className="deriveHint">{!dies.length?'No saved dies. Enter a radius to continue.':selected.length?selected.length+' of 5 selected. Each plan uses one die.':'Select a die or enter a radius.'}</div>
   </>}
   <details><summary><SlidersHorizontal size={14}/> Straight lengths &amp; limits</summary>
     {field('endStraight','After each cut',200,false,'Minimum straight left beyond the deepest point of each end cut.')}
     {field('between','Between bends',200)}
     {field('maxTurn','Bend limit',85,true)}
     {field('rise','Vertical offset ±',60,false,'Maximum local rise or drop of each bend point relative to the A–B chord. Zero keeps the search in one plane.')}
   </details>
   <Button className="deriveSearch" kind="primary" icon={busy?LoaderCircle:Search} onClick={search} disabled={locked||busy||!manual&&!selected.length}>Find bend plans</Button>
  </div>
   <div className="deriveMain" ref={preview} aria-busy={busy} onScroll={e=>{
      const el=e.currentTarget
      scrolled(el.scrollTop>0&&el.scrollHeight-el.clientHeight-el.scrollTop<10)
   }}>
    <div className="deriveFacts"><strong>{tags.join('  ·  ')}</strong><div>{hardwareLabel(doc)||'Current dropout'} → {end==='Yoke'?yoke?nameOf(yoke):'Custom yoke':end}</div></div>
   {locked?<Hint warning>Unlock the frame in Ride setups to change the stays.</Hint>:error?<Hint warning>{error}</Hint>:!result||!plan||!hand?
     <div className="deriveEmpty">{busy?<LoaderCircle className="deriveSpin" size={28}/>:<Route size={32}/>}
       <strong>{busy?'Checking the formed stays…':stale?'Inputs changed':'Keep the ends fixed'}</strong>
       <p>{busy?'The solver checks the selected die, bend limits, end cuts and clearances.':stale?'Find bend plans again to compare the new settings.':'Choose a die and set the gaps. Compare up to three layouts against the current shape. No changes until you apply a plan.'}</p>
      <small>Static fit at this axle position. Verify hardware, tooling and flex separately.</small>
     </div>:<>
      <div className="deriveCards" role="group" aria-label="Bend plans">{cards.map((p,i)=>{
        const matched=applicable(p),blocked=hold(p)
        return <button key={i} aria-pressed={idx===i} className={!matched?'deriveMiss':blocked?'deriveTrial':''} onClick={()=>choose(i)}>
         <span>{p.bends} {p.bends===1?'bend':'bends'} · R{compactU(p.radius,u,digits)}</span>
         <b>{!matched&&p.reserve>=0?'Limits missed':(p.reserve>0?'+':'')+fmtU(p.reserve,u,digits)+' '+u}</b>
         <small>{!matched?p.reserve<0?'Short of target':'Check constraints':blocked?'Trial only · review':'Minimum spare gap'}</small>
        </button>
      })}</div>
      {reason&&<div className="deriveWarn" role="alert">
        <b><AlertTriangle size={15}/>{!valid?'No match':'Trial only'} · blank and bender settings withheld</b>
        <div>{reason}</div>
        {notes.length>0&&<details key={idx}><summary>Show {notes.length} more {notes.length===1?'check':'checks'}</summary>{notes.map(q=><div key={q}>{q}</div>)}</details>}
      </div>}
     <div className="deriveLabel">
        <strong>{die?.name||'Manual radius'} · {fmt(plan.totalTurn,1)}° total</strong>
       <div className="deriveTabs">
         {paired&&<Segment label="Review side" value={left?'L':'R'} onChange={t=>flip(t==='L')} options={[['R','Drive'],['L','Non-drive']]}/>}
         <Segment label="Projection" value={side?'side':'top'} onChange={t=>orient(t==='side')} options={[['top','Top'],['side','Side']]}/>
       </div>
     </div>
     <div className="deriveDrawing">
       <Plot current={s} hand={hand} gaps={gaps} side={side} end={end}/>
       <div><span>Current</span><span>Proposed · bend starts</span><span>Closest points</span></div>
     </div>
     <div className="deriveDims"><span>A · Dropout <b>{length(hand.fromA)}</b> straight</span><span>Developed <b>{length(hand.length)}</b></span><span>B · {end} <b>{length(hand.fromB)}</b> straight</span></div>
      <table className="table deriveGaps" aria-label={handName(hand.id)+' stay clearance in '+unitName(u)}><thead><tr><th>Clearance · {u}</th><th>Current</th><th>Target</th><th>Proposed</th><th>From A</th></tr></thead>
     <tbody>{gaps.map(g=><tr key={gapKey(g)}><td>{name(g)} <span>{label(g)}</span></td>
      <td>{original(g)?fmtU(original(g)!.gap,u,digits):'Held'}</td><td>{fmtU(g.goal,u,digits)}</td><td className={g.gap<g.goal-.00001?'short':''}>{fmtU(g.gap,u,digits)}</td><td>{fmtU(g.station,u,digits)}</td></tr>)}</tbody></table>
      {!reason&&valid&&<Run hand={hand} die={die} end={end}/>}
     <small>{result.note} Excludes yoke body clearance, chain, tread, frame flex and fixture interference.</small>
   </>}
  </div>
 </div>
 </ModalBox>
}
