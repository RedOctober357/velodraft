import React,{useState,useEffect,useRef} from 'react'
import {ChevronRight,Download,FileText,ClipboardCheck,Trash2,X,Layers} from 'lucide-react'
import {Button,Hint,IconButton,Segment,Select} from '../Controls'
import {useV} from '../studio'
import {rpc,saveOutput,errorText} from '../bridge'
import {csv,DataTable} from '../output/csv'
import type {Doc} from '../types'
import {compact} from '../math'
import {nodeName,Pair,LinkCard,val} from './model'
import {useStudy} from './session'
import {boardStops,boardBounds,boardTable,bounds,cardPath,boardPalette,pinPairs,paperWarnings,PinResult,readingTable} from './board'
import {Ref,readAt,readPin,pastePins,references} from './boardChecks'
import './board.css'

type ReaderLog=WeakMap<Doc,PinResult[]>
function useWriter(){
 const {say,problem,doc}=useV()
 return async(t:DataTable)=>{
   try{
     const path=await saveOutput(doc.name+' - '+t.title,'csv',csv(t,9))
     if(path)say('Saved '+path,'ok')
   }catch(e){problem(e)}
 }
}
export function BoardOutputs(){
 const v=useV(),{busy,r}=useStudy(),save=useWriter()
 return <>
   <Button disabled={busy} icon={Download} title="Export board, rigid link and checkpoint coordinates" onClick={()=>save(boardTable(r))}>Pin CSV</Button>
   <Button disabled={busy} icon={FileText} kind="primary" onClick={()=>{v.setSub('Board');v.setModal('export')}}>Board PDF</Button>
 </>
}
function usePanelSize(){
 const ref=useRef<SVGSVGElement>(null)
 const [size,set]=useState<Pair>([620,350])
 useEffect(()=>{
   if(!ref.current)return
   const ob=new ResizeObserver(([{contentRect:b}])=>{if(b.width&&b.height)set([b.width,b.height])})
   ob.observe(ref.current)
   return()=>ob.disconnect()
 },[])
 return {ref,size}
}
function CardView({card,index,point,pick}:{card?:LinkCard,index:number,point:string,pick:(id:string)=>void}){
 const {ref,size:[w,h]}=usePanelSize()
 const {r,row}=useStudy()
 let content:React.ReactNode
 if(card){
    const pts=card.pins.map(k=>card.centers[k]),m=bounds(pts,12)
    const k=Math.max(.02,Math.min((w-56)/m.w,(h-113)/m.h))
    const x=(w-m.w*k)/2-k*m.left,y=(h-m.h*k)/2+m.top*k-8
    const dimY=(h+m.h*k)/2+21
    const ink=boardPalette[index]
    const focus=card.centers[point]??pts[0]
    const place=(n:number,low:string,high:string)=>Math.abs(n)<.005?'0':val(Math.abs(n),2)+' '+(n<0?low:high)
    const label=point===card.pins[0]?'Origin':place(focus[0],'left','right')+'   /   '+place(focus[1],'down','up')
    const end=x+k*pts[1][0],mid=(x+end)/2
    content=<>
      <path d={cardPath(pts,12,x,y,k)} fill={ink} fillOpacity=".075" stroke={ink} strokeWidth="1.8"/>
      <line x1={x} y1={y} x2={end} y2={y} stroke="#8b9eb8" strokeDasharray="6 4"/>
      <path d={`M${x} ${y}V${dimY+4} M${end} ${y}V${dimY+4} M${x} ${dimY}H${end}`} stroke="#8b9eb8" fill="none"/>
      <path d={`M${x} ${dimY}l7 -3v6Z M${end} ${dimY}l-7 -3v6Z`} fill="#637c9c"/>
      <rect x={mid-44} y={dimY-10} width="88" height="19" fill="white"/>
      <text textAnchor="middle" x={mid} y={dimY+4} fontSize="12.6" fontWeight="600" fill={ink}>{val(pts[1][0],2)} mm</text>
      {card.pins.map(id=>{
       const [u,v]=card.centers[id]
       return <g key={id} className="pbPin" role="button" tabIndex={0} aria-label={'Inspect paper pin '+id} aria-pressed={point===id}
           transform={`translate(${x+u*k},${y-v*k})`} onClick={()=>pick(id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(id)}}}>
          <circle className="pbPick" r="14" fill="transparent" stroke={id===point?'#df6229':'transparent'} strokeWidth="2"/>
          <circle r="10" stroke={ink} fill="white" strokeWidth="1.7"/>
          <text fill={ink} textAnchor="middle" fontSize="12.2" fontWeight="640" y="4.1">{id}</text>
       </g>
      })}
      <text x="16" y="24" fontSize="12" fontWeight="600" fill={ink}>{point} · {label}</text>
    </>
 }else{
    const x=28,y=h/2-23,k=(w-2*x)/r.eye
    const step=k<1.5?10:5
    content=<>
     <text x="18" y="25" fontWeight="620" fontSize="13" fill="#22354e">E to F · {val(row.eye,2)} mm</text>
     <rect x="12" y={y-37} width={w-24} height={78} fill="#f2f6fb" stroke="#b1c2d3" rx="7"/>
     <line x1={x} y1={y} x2={x+k*r.eye} y2={y} stroke="#607490"/>
     {Array.from({length:Math.floor(r.eye/step)+1},(_,i)=>{
       const d=i*step,u=x+k*d
       return <g key={d}><line x1={u} y1={y} x2={u} y2={y-(d%50===0?14:d%10===0?8:4)} stroke="#7b93b2"/>
          {d%50===0&&<text x={u} y={y-20} textAnchor="middle" fill="#5b6f84" fontSize="11">{d}</text>}</g>
     })}
     {boardStops(r).map(({name,code,color,row},i)=>{
       const u=x+k*row.eye,v=y+26+i*23
       return <g key={code}>
          <path d={`M${u} ${y}V${v}h-6`} fill="none" stroke={color} strokeWidth="1.2"/>
          <text x={u-10} y={v+4} fill={color} fontSize="11.8" textAnchor="end" fontWeight="620">{name} · {compact(row.eye,2)}</text>
       </g>
     })}
     {[0,row.eye].map((d,i)=><g key={i} transform={`translate(${x+d*k},${y})`}>
       <circle r="10" fill="white" stroke="#b34815" strokeWidth="2"/><text textAnchor="middle" y="4" fontSize="12" fill="#a04a1e" fontWeight="650">{i?'F':'E'}</text>
     </g>)}
    </>
 }
 return <svg ref={ref} className="pbMotion" aria-label="Paper piece view" viewBox={`0 0 ${w} ${h}`}>{content}</svg>
}
function AssemblyView({point,select,card,choose}:{point:string,select:(id:string)=>void,card:string,choose:(id:string)=>void}){
 const {r,row,a}=useStudy(),bounds=boardBounds(r,34)
 const {w,h,left,top}=bounds,pts=row.points
 const {ref,size:[pw,ph]}=usePanelSize()
 const unit=Math.min(1.62,Math.max(w/pw,h/ph))
 const stops=boardStops(r)
 const axis=(p:Pair)=>[p[0]-left,top-p[1]]
 const path=(id:string)=>r.rows.map(q=>axis(q.points[id]).join(',')).join(' ')
 const key=r.board.cards.find(c=>c.key===card)
 return <svg ref={ref} className="pbMotion" role="group" aria-label="Moving pivot board" viewBox={`0 0 ${w} ${h}`}>
   <defs><pattern id="pbGrid" width={50} height={50} x={-left} y={top} patternUnits="userSpaceOnUse">
     <path d="M0 50V0H50" fill="none" stroke="#8295b5" strokeOpacity=".21" strokeWidth=".95"/>
   </pattern></defs>
   <rect width="100%" height="100%" fill="url(#pbGrid)"/>
   <path d={`M${-left} 6V${h-6} M5 ${top}H${w-5}`} stroke="#acb9cb" strokeWidth="1.25" strokeDasharray="4 3"/>
   <g transform={`translate(${-left},${top}) scale(${unit})`}>
    <circle r="9" fill="white" stroke="#526981" strokeWidth="1.6"/><path d="M-5 0H5 M0 -5V5" stroke="#526981" strokeWidth="1.3"/>
    <text x="14" y="4.4" fontSize="12" fontWeight="600" fill="#526981">BB</text>
   </g>
   <polyline points={path('R')} fill="none" stroke="#13845e" strokeWidth={2.45*unit} strokeDasharray="4 3"/>
   {point!=='R'&&<polyline points={path(point)} fill="none" stroke="#d96427" strokeWidth="1.6" strokeDasharray="3 3"/>}
   {stops.map(t=>{
     const [x,y]=axis(t.row.points.R)
     return <g key={t.code} transform={`translate(${x},${y}) scale(${unit})`}>
       <circle r="3.6" fill="white" stroke={t.color} strokeWidth="1.4"/>
       <text x="-18" y="4" fontWeight="640" fontSize="11" fill={t.color} textAnchor="end">{'R'+t.code}</text>
     </g>
   })}
   {r.board.cards.map((c,i)=>{
     const ink=boardPalette[i],hot=!card||key===c
     return <path key={c.key} aria-label={c.name} onClick={()=>choose(c.key)} className="pbBody" opacity={hot?1:.34}
       d={cardPath(c.pins.map(k=>pts[k]),12,-left,top)} stroke={ink} fill={ink} strokeWidth={hot?2.05:1.5} fillOpacity={key===c ? .3 : .14} />
   })}
   <line x1={axis(pts.E)[0]} x2={axis(pts.F)[0]} y1={axis(pts.E)[1]} y2={axis(pts.F)[1]} stroke="#bb541f" strokeWidth={3.3*unit} strokeDasharray="8 4"/>
   {Object.keys(pts).sort((j,k)=>+(j===point)-+(k===point)).map(k=>{
     const [x,y]=axis(pts[k]),fixed=r.board.fixed.includes(k),hot=point===k,color=fixed?'#2454af':'#263b53'
     return <g key={k} transform={`translate(${x},${y}) scale(${unit})`} className="pbPin" role="button" tabIndex={0}
       aria-pressed={hot} aria-label={'Inspect '+k+' '+nodeName(a,k)} onClick={()=>select(k)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(k)}}}>
       <title>{k} · {nodeName(a,k)} · {fixed?'Fixed':'Moving'}</title>
       <circle className="pbPick" r="14.3" stroke={hot?'#ed692c':'transparent'} strokeWidth="2.4" fill="transparent"/>
       <circle r="10.4" strokeWidth="1.8" stroke={color} fill={fixed?color:'white'}/>
       <text fill={fixed?'white':color} y="4.45" textAnchor="middle" fontSize="12.6" fontWeight="690">{k}</text>
     </g>
   })}
 </svg>
}
function PinList({points,pins,point,pick}:{points:Record<string,Pair>,pins:string[],point:string,pick:(s:string)=>void}){
 return <div className="pbPins"><div><span>Pin</span><span>X · mm</span><span>Y · mm</span></div>
   {pins.map(id=><button key={id} aria-label={'Select pin '+id} aria-pressed={point===id} onClick={()=>pick(id)}><b>{id}</b>
    <span>{val(points[id][0],2)}</span><span>{val(points[id][1],2)}</span></button>)}
 </div>
}

const history:ReaderLog=new WeakMap()
function PinChecks({point,select,close}:{point:string,select:(s:string)=>void,close:()=>void}){
 const {r,scene:{doc},row,play,a}=useStudy(),write=useWriter()
 // A reading remains separate from the design. It follows the exact
 // document object through tab changes, never a different revision.
 const [list,put]=useState<PinResult[]>(()=>history.get(doc)??[])
 useEffect(()=>{put(history.get(doc)??[])},[doc])
 const change=(rows:PinResult[])=>{history.set(doc,rows);put(rows)}
 const [ref,setRef]=useState<Ref>('eye')
 const [position,setAt]=useState(String(readAt(ref,r,row))),[x,setX]=useState(''),[y,setY]=useState('')
 const [batch,table]=useState(false),[raw,text]=useState('')
 const [err,fail]=useState(''),[running,work]=useState(false)
 const selected=useRef(doc)
 selected.current=doc
 const live=useRef(true),resultBox=useRef<HTMLDivElement>(null)
 useEffect(()=>{if(list.length)resultBox.current?.scrollIntoView({block:"nearest"})},[list])
 useEffect(()=>{setX('');setY('')},[point,doc])
 useEffect(()=>{live.current=true;return()=>{live.current=false}},[])
 const compare=async()=>{
   if(running)return
   fail('')
   work(true)
   play(false)
   try{
     const readings=batch?pastePins(r,raw):[readPin(r,point,ref,position,x,y)]
     if(list.length+readings.length>64)throw Error('Up to 64 readings. Save a CSV and remove earlier rows.')
     const result=await rpc<{checks:PinResult[]}>('pivot_board',{design:doc.design,readings})
     if(!live.current||selected.current!==doc)return
     inspect(undefined);change([...list,...result.checks])
     setX('');setY('');text('');table(false)
   }catch(e){if(live.current)fail(errorText(e))}finally{if(live.current)work(false)}
 }
 const [review,inspect]=useState<PinResult>()
 const latest=review&&list.includes(review)?review:list.at(-1)
 const dir=(n:number,t:string,l:string)=>Math.abs(n)<.005?'On target':val(Math.abs(n),2)+' '+(n>0?t:l)
 return <div className="pbChecks" data-testid="pivot-measure">
   <div className="pbBetween"><h3>Check a pin</h3><IconButton title="Close pin checks" icon={X} onClick={close}/></div>
   <p>Keep the front triangle fixed. Enter signed millimeters from BB. Forward and up are positive.</p>
   <Segment label="Reading entry" value={batch?'paste':'one'} options={[['one','One pin'],['paste','Paste table']]} onChange={v=>{fail('');table(v==='paste')}}/>
   <fieldset disabled={running}>
   {batch?<>
      <p>Point, Axis, At, X, Y. Use eye, shock, travel, shockPercent or travelPercent. Include headings or paste a previous readings CSV.</p>
      <textarea aria-label="Pivot readings table" rows={6} placeholder={'Point,Axis,At,X,Y\nR,shock,0,-455,12'} value={raw} onChange={e=>text(e.target.value)}/>
   </>:<>
     <Select label="Measured pin" value={point} options={r.nodes.map(n=>[n.id,n.id+' · '+nodeName(a,n.id)] as const)} set={select}/>
     <Select label="Match by" value={ref} options={Object.entries(references) as [string,string][]} set={k=>{setRef(k as Ref);setAt(String(readAt(k as Ref,r,row)))}}/>
     <label className="pbAt"><span>At</span><input aria-label="Measured position" value={position} inputMode="decimal" onChange={e=>setAt(e.target.value)}/><button onClick={()=>setAt(String(readAt(ref,r,row)))}>Use view</button></label>
     <div className="pbBetween pbMeasured"><label>X from BB<input aria-label="Measured X from BB" placeholder="mm" value={x} onChange={e=>setX(e.target.value)}/></label>
       <label>Y from BB<input aria-label="Measured Y from BB" placeholder="mm" value={y} onChange={e=>setY(e.target.value)}/></label></div>
   </>}
   <Button disabled={running} kind="primary" icon={ClipboardCheck} onClick={compare}>{batch?'Compare rows':'Compare reading'}</Button>
   {err&&<div role="alert" className="flagged">{err}</div>}
   </fieldset>
   {latest?.delta&&<div ref={resultBox} className="pbResult" role="status"><div className="pbBetween"><b>{latest.point} · Difference</b><strong>{val(latest.distance,2)} mm</strong></div>
     {latest.usedAt!=null&&Math.abs(latest.usedAt-latest.at)>1e-8&&<p>Rounded gauge limit · used {val(latest.usedAt,5)} mm</p>}
     <p>At {val(latest.length,2)} mm eye</p><p>Expected X {val(latest.expected[0],2)} · Y {val(latest.expected[1],2)}</p>
     <span>X {dir(latest.delta[0],'forward','back')}</span><span>Y {dir(latest.delta[1],'up','down')}</span>
   </div>}
   {list.length>0&&<>
      <div className="pbBetween"><b>{list.length} recorded</b><Button icon={Download} onClick={()=>write(readingTable(list))}>Save CSV</Button></div>
      <p>Temporary list for this revision. Save before editing or closing the bike.</p>
      {list.map((q,i)=><div className="pbEntry" key={i}><button className="pbRecall" aria-label={'Review reading '+(i+1)} aria-pressed={latest===q} onClick={()=>{inspect(q);resultBox.current?.scrollIntoView({block:'nearest'})}}><b>{q.point} · {val(q.length,2)} eye</b><small>X {q.measured?.[0]} · Y {q.measured?.[1]}</small></button>
          <span>{val(q.distance,2)} mm</span><IconButton disabled={running} title={'Remove reading '+(i+1)} icon={Trash2} size={14} onClick={()=>change(list.filter((_,j)=>i!==j))}/></div>).reverse()}
   </>}
 </div>
}

export function PivotBoard(){
 const {r,a,row,seek,play}=useStudy()
 const [piece,open]=useState(''),[pin,setPin]=useState('R'),[inspect,show]=useState(false),[measure,check]=useState(false)
 const {cards,fixed}=r.board,index=cards.findIndex(c=>c.key===piece),selected=cards[index]
 const warnings=paperWarnings(r)
 const select=(key:string)=>{setPin(key);play(false)}
 const choose=(id:string)=>{
    play(false);open(id)
    const c=cards.find(v=>v.key===id)
    setPin(id==='EF'?'F':c?.pins.includes('R')?'R':c?.pins[1]??'R')
    if(!id)show(false)
 }
 const pins=piece==='EF'?['E','F']:selected?.pins??r.nodes.map(k=>k.id)
 const current=inspect&&selected?selected.centers:row.points
 const stops=boardStops(r)
 const needsGauge=piece==='EF'
 const startCheck=()=>{show(false);play(false);check(true)}
 return <div className="pbDesk" data-testid="pivot-board">
   <aside className="motionScroll pbLeft">
    <div><h3>Paper model</h3><p>Pivot centers in mm</p></div>
    <div className="pbLinks">
     <button aria-pressed={!piece} onClick={()=>choose('')}><Layers size={17}/><span><b>Whole assembly</b><small>{cards.length} moving pieces</small></span></button>
     {cards.map((c,i)=><button key={c.key} aria-pressed={c.key===piece} onClick={()=>choose(c.key)}>
       <i style={{background:boardPalette[i]}}/><span><b>{c.name}</b><small>{c.pins.join(' · ')}</small></span><ChevronRight size={14}/></button>)}
     <button aria-pressed={needsGauge} onClick={()=>choose('EF')}><i className="pbGauge"/><span><b>Shock gauge</b><small>E to F</small></span><ChevronRight size={14}/></button>
    </div>
    <div className="pbSideNote">
      <h3>Fixed to the board</h3>
      <div className="pbAnchors">{fixed.filter(k=>k!=='I').map(k=><button title={nodeName(a,k)} key={k} onClick={()=>{choose('');select(k)}}>{k}</button>)}</div>
      <p>Use BB as zero. Keep the front triangle still and the drive side facing you.</p>
      {row.points.I&&<p>Mark I for the idler. It does not pin two pieces together.</p>}
    </div>
    {warnings.map(t=><Hint warning key={t}>{t}</Hint>)}
   </aside>
   <main className="motionScroll pbMain">
    <div className="motionPaper pbPicture">
     <div className="pbBetween">
       <h3>{selected?.name??(needsGauge?'Eye distance':'Pivot board')}</h3>
       <Segment label="Board view" value={inspect?'part':'motion'} options={[['motion','Assembly'],['part','Paper piece']]}
        onChange={key=>{if(key==='part'&&!piece)choose(cards.find(c=>c.pins.includes(pin))?.key??'EF');show(key==='part');play(false)}}/>
     </div>
     {inspect?<CardView card={selected} index={index} point={pin} pick={select}/>:
       <AssemblyView point={pin} card={piece} choose={choose} select={key=>{setPin(key);if(piece&&!pins.includes(key))open('');play(false)}}/>}
     <div className="pbBetween pbInfo">
      {inspect?<><b>Printed face toward you</b><span>Use Board PDF for 1:1</span></>:<>
       <span><i/>Fixed</span><span><i/>Moving</span><span><i/>Axle path</span><b>Front wheel →</b>
      </>}
     </div>
    </div>
    <div className="pbStops">
     {stops.map(t=><button key={t.code} aria-pressed={Math.abs(row.s-t.row.s)<.00001} onClick={()=>{seek(t.code==='1'?0:t.code==='2'?a.sag:100);show(false)}}>
       <span><b style={{color:t.color}}>R{t.code}</b>{t.name}</span>
       <strong>{compact(t.row.eye,2)} <small>mm eye</small></strong>
       <small>X {val(t.row.points.R[0],2)} · Y {val(t.row.points.R[1],2)}</small>
     </button>)}
    </div>
   </main>
   <aside className="motionScroll pbRight">
    {measure?<PinChecks point={pin} select={k=>{select(k);if(!pins.includes(k))open('');show(false)}} close={()=>check(false)}/>:<>
     <div className="pbBetween"><h3>{inspect&&selected?'Card centers':'Board centers'}</h3><span className="pbUnit">mm</span></div>
     {inspect&&selected?<p>Zero on {pins[0]}. Point {pins[1]} to the right. Positive Y is up.</p>:
       <p>From BB · X forward and Y up</p>}
     <PinList pins={pins} point={pin} pick={select} points={current}/>
     <Button icon={ClipboardCheck} kind="primary" onClick={startCheck}>Check a pin</Button>
     <div className="pbSideNote">
       <div className="pbBetween"><h3>{pin} · {nodeName(a,pin)}</h3></div>
       <p>{fixed.includes(pin)?'Fixed to the frame':cards.filter(c=>c.pins.includes(pin)).map(c=>c.name).join(' / ')}</p>
       <div className="pbBetween"><span>Eye distance</span><b>{val(row.eye,2)} mm</b></div>
       <div className="pbBetween"><span>Wheel rise</span><b>{val(row.travel,2)} mm</b></div>
     </div>
     {selected&&<div className="pbSideNote"><h3>Center distances</h3>
       {pinPairs(selected).map(t=><div className="pbBetween" key={t.pair}><span>{t.pair}</span><b>{val(t.length,2)} mm</b></div>)}</div>}
     <p className="pbScope">For a paper mock-up. Use Rockers for plate outlines, bearing seats and spacer stacks.</p>
    </>}
   </aside>
 </div>
}
