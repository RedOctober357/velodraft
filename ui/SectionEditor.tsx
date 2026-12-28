import React,{useEffect,useMemo,useState} from 'react'
import {ArrowLeftRight,ArrowRight,BookmarkPlus,Check,FileText,Plus,Trash2,RotateCw} from 'lucide-react'
import {Button,Hint,ModalBox,NumberBox,Select,IconButton} from './Controls'
import {useV} from './studio'
import {rpc,solveDesign,errorText} from './bridge'
import {Cross,crossLoop,crossName,crossSize,reverseRows,stationCross,stockError,wallFlip} from './sections'
import {Doc,Patch,Scene,StockStation,Tube,TubeModel,pairedStock,profile,shopName} from './types'
import {endNames,gageText,strip} from './stock'
import {compact,fmt,linePath,pt,clamp} from './math'
import {references} from './customParts'
import './sections.css'

export type TubeOffer={group:'tube',tube:string,patch:Patch}
const size=(x:number)=>compact(x,3)
const shapes=[['round','Round'],['oval','Oval'],['box','Square / rectangle']] as const
const stockKeys=['sections','sectionRef','stock','loss','crop','spec','wall','wa','wb','la','lb','ta','tb','taperStart','taper','material','customDensity','rawButts']
export function checkedStock(item:TubeOffer){
 const map=item?.patch?.tubes
 if(!map||item.group!=='tube'||Object.keys(item.patch).length!==1||Object.keys(map).length!==1||
    !['tt','dt','st','brace','cs','csL','ss','ssL','fb'].includes(item.tube)&&!/^x[1-8]$/.test(item.tube))return
 const stock=map[item.tube]
 if(!stock?.sectionRef||!Array.isArray(stock.sections)||stock.sections.length<2||
    Object.keys(stock).some(k=>!stockKeys.includes(k))||stockKeys.some(k=>!(k in stock)))return
 return stock
}
function initialRows(t:Tube,m:TubeModel,length:number):StockStation[]{
 if(t.sections?.length)return t.sections
 const at=(x:number,h:number,w:number):StockStation=>({at:x,shape:h===w?'round':'oval',h,w})
 const a=at(0,t.h,t.w),b=at(length,t.h2,t.w2)
 const start=clamp(t.taperStart,0,length),end=t.taper>0?start+t.taper:m.length
 if((a.h===b.h&&a.w===b.w)||start>=length||end>length+.001)return [a,b]
 return [a,...start>.001?[{...a,at:start}]:[],...end>start+.001&&end<length-.001?[{...b,at:end}]:[],b]
}
function crossPath(q:Cross,x:number,y:number,k:number,inset=0){
 return linePath(crossLoop(q,inset).map(([h,w])=>pt(x+w*k,y-h*k)),true)
}
export function SectionBadge({row}:{row:StockStation}){
 const q=stationCross(row),k=21/Math.max(q.h,q.w)
 return <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
  <path d={crossPath(q,14,14,k)} fill="var(--surface)" stroke="var(--blue)" strokeWidth="1.7"/>
 </svg>
}
function ProfileView({rows,i,select,ends,crop,span,wall}:{rows:StockStation[],i:number,select:(n:number)=>void,ends:string[],crop:number,span?:number,wall:number}){
 const length=rows.at(-1)!.at
 const high=Math.max(...rows.flatMap(r=>[r.w,r.h])),k=32/high
 const x=(d:number)=>99+540*d/length
 const q=stationCross(rows[i]),z=89/Math.max(q.h,q.w)
 const finish=span===undefined?undefined:crop+span
 return <div className="profileView">
  <svg viewBox="0 0 850 184" role="img" aria-label="Tube profile in side and plan views and selected cross section">
   <g fontWeight="600"><text x={x(0)} y={19}>A · {ends[0]}</text><text x={x(length)} y={19} textAnchor="end">B · {ends[1]}</text></g>
   {(['h','w'] as const).map((key,n)=>{
    const y=56+n*66
    const edge=(sign:number)=>rows.map(p=>pt(x(p.at),y+sign*p[key]*k*.5))
    return <g key={key}>
     <text x={12} y={y-1} fontWeight="600">{n?'Plan':'Side'}</text>
     <text x={12} y={y+15} className="dim">{n?'Width':'Height'}</text>
     <path d={linePath([...edge(-1),...edge(1).reverse()],true)} className="longSection"/>
     <path d={`M88 ${y}H650`} stroke="var(--muted)" strokeWidth=".7" strokeDasharray="6 3 1 3"/>
    </g>
   })}
   {finish!==undefined&&<g className="trim">
    {[crop,finish].map((d,n)=>d>=0&&d<=length&&<path key={n} d={`M${x(d)} 28V146`} strokeDasharray="3 3" strokeWidth="1.8"/>)}
   </g>}
   {rows.map((row,n)=><g key={n} className={i===n?'activeStation':'stationTarget'} onClick={()=>select(n)}>
     <line x1={x(row.at)} y1="32" x2={x(row.at)} y2="148" strokeWidth={i===n?2:.8}/>
     <line x1={x(row.at)} y1="30" x2={x(row.at)} y2="172" strokeWidth="10" stroke="transparent"/>
     {(i===n||rows.every((r,j)=>j===n||Math.abs(x(r.at)-x(row.at))>12+3.8*(size(r.at).length+size(row.at).length)))&&<text x={x(row.at)} y="168" textAnchor="middle">{size(row.at)}</text>}
    </g>)}
   <path d="M682 12V172" stroke="var(--stroke)"/>
   <text x="762" y="19" textAnchor="middle" fontWeight="600">{crossName(q)} · {i+1}</text>
   <path d={crossPath(q,762,87,z)+' '+crossPath(q,762,87,z,wall)} fillRule="evenodd" className="cutSection"/>
   <path d="M707 87H817 M762 31V139" stroke="var(--muted)" strokeWidth=".65" strokeDasharray="4 3"/>
   <text x="762" y="155" textAnchor="middle" className="dim">H {size(q.h)} × W {size(q.w)}</text>
   {rows[i].shape==='box'&&<text x="762" y="172" textAnchor="middle" className="dim">Outside R {size(rows[i].radius||0)}</text>}
  </svg>
 </div>
}
export function SourceInfo({t}:{t:Partial<Tube>}){
 const r=t.sectionRef
 if(!r)return null
 return <div className="profileSource">
   <b><FileText size={14}/>{references[r.basis]}{r.edited?' · Edited':''} {r.page?' · '+r.page:''}</b>
   <span>{r.name}{t.spec?' · '+t.spec:''}</span>
   <small>{r.source}</small>
   {r.notes&&<p>{r.notes}</p>}
   <span>Drawing zero at {r.from}. {r.from==='B'?'Distances and butt ends have been reversed to read from A.':'Distances below read from A.'}</span>
 </div>
}
export function SectionEditor({offer}:{offer?:TubeOffer}){
 const v=useV(),{doc,prefs}=v
 const id=offer?.tube||v.sub,t=profile(doc.design,id),m=v.s.tubes[id]
 const key=id.endsWith('L')&&pairedStock(id,v.g.asymmetric)?id.slice(0,2):id
 const ends=endNames(v.data,id),part=offer?checkedStock(offer):undefined
 const draft={...t,...part}
 const [length,setLength]=useState(draft.stock>draft.loss?draft.stock:Math.ceil(m.length+draft.loss))
 const [loss,setLoss]=useState(draft.loss)
 const usable=length-loss
 const [crop,setCrop]=useState(draft.crop)
 const [rows,put]=useState(()=>initialRows(draft,m,usable))
 const [i,select]=useState(0),[flipped,flip]=useState(false)
 const [name,rename]=useState([draft.sectionRef?.name||'Tube stock',draft.spec].filter(Boolean).join(' · ').slice(0,90))
 const [pending,setPending]=useState(false),[failure,fail]=useState('')
 const [tested,show]=useState<{scene:Scene,signature:string,original:Doc}>()
 const data=useMemo(()=>{
    if(offer)return part||{}
    const next:Partial<Tube>={stock:length,loss,crop,sections:rows,taperStart:0,taper:0,...flipped?wallFlip(t):{}}
    if(flipped&&t.sectionRef)next.sectionRef={...t.sectionRef,edited:true,from:t.sectionRef.from==='A'?'B':'A'}
    return next
 },[length,loss,crop,rows,flipped,t,offer])
 const signature=JSON.stringify(data)
 const bad=(offer&&!part?'Check the incoming stock profile.':'')||stockError(rows,usable,draft)
 const stale=!!offer&&(!v.shareKey||v.proposal?.token!==v.shareKey)
 const preview=tested?.signature===signature&&tested.original===doc?tested.scene:undefined
 const proposed=preview?.s.tubes[id]
 useEffect(()=>{
   fail('')
   if(bad||stale)return
   let current=true
   const timeout=setTimeout(async()=>{
     try{
       const next=await rpc<Doc>('update',{doc,patch:{tubes:{[key]:data}}})
       const s=await solveDesign(next)
       if(current)show({scene:{doc:next,s},signature,original:doc})
     }catch(e){if(current)fail(errorText(e))}
   },120)
   return()=>{current=false;clearTimeout(timeout)}
 },[signature,doc,bad,stale,key])
 const issues=preview?.s.issues.filter(e=>e.area===id||!v.s.issues.some(old=>old.text===e.text))||[]
 const wrong=stale?'The shared bike has changed. Ask for a fresh preview.':bad||failure
 const disabled=pending||!preview||!!wrong
 const alias=name.trim()
 const duplicate=!!offer&&prefs.parts.some(p=>p.category==='Tube stock'&&p.name.toLowerCase()===alias.toLowerCase())
 const decide=async(save:boolean,apply:boolean)=>{
   if(!preview||disabled||save&&(!alias||duplicate))return
   setPending(true)
   try{
     if(apply&&!await v.commit(preview,true,doc))return
     if(save){
       const values=strip(profile(preview.doc.design,id))
       v.pref({parts:[{category:'Tube stock',name:alias,patch:{tubes:{[key]:values}}},...prefs.parts]})
     }
     if(offer)await v.removeProposal()
     else v.dismiss()
     v.say((save?'Saved to My tube stock. ':'')+(apply?'Profile applied. Bends retained.':'Drawing unchanged.'),'ok')
   }finally{setPending(false)}
 }
 const adjust=(n:number,patch:Partial<StockStation>)=>{
   put(all=>all.map((r,j)=>{
     if(j!==n)return r
     const next={...r,...patch}
     if(next.shape==='round')next.w=next.h
     if(next.shape==='box')next.radius??=0
     else delete next.radius
     return next
   }))
 }
 const extend=(len:number,unusable:number)=>{
   setLength(len);setLoss(unusable)
   adjust(rows.length-1,{at:len-unusable})
 }
 const validRange=rows.length>i+1?i:i-1
 const gap=rows[validRange+1].at-rows[validRange].at
 const insert=()=>{
   const start=rows[validRange],at=Number((start.at+gap/2).toFixed(5))
   const next=rows.slice();next.splice(validRange+1,0,{...rows[i],at});put(next);select(validRange+1)
 }
 const drop=(idx:number)=>{put(rows.filter((_,j)=>j!==idx));select(Math.max(0,idx-1))}
 const turn=()=>{
   put(reverseRows(rows,usable))
   flip(!flipped);select(rows.length-1-i)
 }
 const ref=preview?profile(preview.doc.design,id):draft
 const span=proposed?.pattern_ok?proposed.blank:undefined
 const extra=span===undefined?undefined:usable-crop-span
 const title=offer?'Review tube profile':'Tube sections'
 return <ModalBox units title={title} tag={(offer?'AI proposal  /  ':'')+shopName(id)+'  /  Millimeters'} wide extra="sectionEditor" x={!pending} foot={<>
   <Button kind="quiet" disabled={pending} onClick={()=>offer?v.removeProposal().catch(v.problem):v.dismiss()}>{offer?'Dismiss proposal':'Cancel'}</Button>
   {!offer&&!!t.sections?.length&&<Button kind="quiet" onClick={()=>{
     v.tube(key,{sections:[],sectionRef:null,taper:0,taperStart:0})
     v.dismiss()
   }} title="Remove intermediate stations and connect the two end sizes with a simple round or oval taper. Undo restores the table.">Use simple taper</Button>}
   <span className="grow"/>
   {offer&&<><Button icon={ArrowRight} disabled={disabled} onClick={()=>decide(false,true).catch(v.problem)}>Apply once</Button>
     <Button icon={BookmarkPlus} disabled={disabled||!alias||duplicate} onClick={()=>decide(true,false).catch(v.problem)}>Save to library</Button></>}
   <Button icon={Check} kind="primary" disabled={disabled||!!offer&&(!alias||duplicate)} onClick={()=>decide(!!offer,true).catch(v.problem)}>{offer?'Save & apply':'Apply sections'}</Button>
 </>}>
 <div className="sectionContent">
  <div className="profileHead"><div><h3>{draft.spec||shopName(id)}</h3><span>{draft.material} · {gageText(ref)} mm wall · {rows.length} sections</span></div>
   {!offer&&<Button icon={ArrowLeftRight} onClick={turn} disabled={!!bad}>Flip stock end for end</Button>}
   {offer&&<label className="fieldLabel">Library name<input aria-label="Library name" className="field" maxLength={90} value={name} onChange={e=>rename(e.target.value)}/></label>}
  </div>
  {duplicate&&<Hint warning>Choose another library name or apply once.</Hint>}
  <SourceInfo t={ref}/>
  <div className="stockForm">
   <NumberBox label="Raw length" v={length} set={n=>extend(n,loss)} min={.1} max={50000} digits={3} disabled={!!offer}/>
   <NumberBox label="Total unusable" v={loss} set={n=>extend(length,n)} min={0} max={50000} digits={3} disabled={!!offer}/>
   <NumberBox label="A to finished tip" v={crop} set={setCrop} min={0} max={50000} digits={3} disabled={!!offer}/>
   <div className={'sectionSpare'+(extra!==undefined&&extra<-.00001?' short':'')}><span>{extra!=null&&extra<-.00001?'Short by':'Left at B'}</span><b>{extra==null?(proposed?'Review cut':'…'):fmt(Math.abs(extra),2)+' mm'}</b></div>
  </div>
  {extra!=null&&extra<-.00001&&<Hint warning>Short by {fmt(-extra,2)} mm at B before rough allowances. Check crop or use a longer blank.</Hint>}
  {wrong&&<Hint warning>{wrong}</Hint>}
  {!bad&&<ProfileView rows={rows} i={i} select={select} ends={ends} crop={crop} span={span} wall={draft.wall}/>}
  <div className="stationHeading"><b>From usable end A</b><span>H in side view · W across the bike</span><span className="grow"/>{!offer&&<Button icon={Plus} disabled={rows.length>=32||gap<.002} onClick={insert}>Add section</Button>}</div>
  <div className="stationList">
    <table className="table"><thead><tr><th>Section</th><th>From A</th><th>Shape</th><th>Height</th><th>Width</th><th>Outside R</th>{!offer&&<th>Actions</th>}</tr></thead>
    <tbody>{rows.map((r,n)=>{
      const num=(key:'at'|'h'|'w'|'radius',label:string,disabled=false)=>offer?<b>{size(r[key]!)}</b>:<NumberBox label={label+' '+(n+1)} v={r[key]!} set={a=>adjust(n,{[key]:a})} digits={3} min={key==='h'||key==='w'?2:0} max={key==='at'?50000:300} disabled={disabled} unit=""/>
      return <tr className={i===n?'picked':''} key={n} onMouseDown={()=>select(n)} onFocus={()=>select(n)}>
        <td><button className="stationPick" aria-label={'View section '+(n+1)} aria-pressed={i===n} onClick={()=>select(n)}><SectionBadge row={r}/>{n+1}{n===0?' · A':n===rows.length-1?' · B':''}</button></td>
        <td>{num('at','From A',n===0||n===rows.length-1)}</td>
        <td>{offer?crossName(stationCross(r)):<Select aria={'Section shape '+(n+1)} options={shapes} value={r.shape} set={shape=>adjust(n,{shape:shape as StockStation['shape']})}/>}</td>
        <td>{num('h','Height')}</td><td>{num('w','Width',r.shape==='round')}</td>
        <td>{r.shape==='box'?num('radius','Outside radius'):'—'}</td>
        {!offer&&<td><div className="stationTools"><IconButton icon={RotateCw} title={'Swap height and width '+(n+1)} disabled={r.h===r.w} onClick={()=>adjust(n,{h:r.w,w:r.h})}/><IconButton icon={Trash2} title={'Delete section '+(n+1)} disabled={!n||n===rows.length-1} onClick={()=>drop(n)}/></div></td>}
      </tr>
    })}</tbody></table>
  </div>
  <small>Dimensions change linearly between stations on the straight blank. Repeat a size for a constant section. Dashes mark finished tips.</small>
  {!offer&&!t.sections?.length&&<Hint>Starting values come from this design. Verify the length, wall and transition locations against the stock.</Hint>}
  {flipped&&<Hint>The outside sections and wall ends are reversed. Crop still starts at A. Frame bends stay in place.</Hint>}

  {issues.map((issue,n)=><Hint warning key={n}>{issue.text}</Hint>)}
  {offer&&<small>Confirm the sizes against the source. The library saves the stock profile with its reference. Fitted bends stay with the bike.</small>}
 </div>
 </ModalBox>
}
