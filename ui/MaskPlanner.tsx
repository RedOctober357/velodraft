import React,{useEffect,useMemo,useRef,useState} from 'react'
import {ArrowDown,ArrowUp,Copy,FlipVertical,FolderDown,Plus,ScanLine,Trash2,FileDown} from 'lucide-react'
import {useV} from './studio'
import {Button,IconButton,Section,NumberBox,Select,Segment,Switch,Hint,ModalBox} from './Controls'
import {activeIds,shopName,type Style,type TubeModel} from './types'
import {compact,compactU,clamp} from './math'
import {ColorField} from './ColorField'
import {colorEnd,finishRows,finishTube,maskKinds,maskRows,maxMasks,openBand,paintLayers,placement,type Mask} from './paintPlan'
import {finishArt,TransferArt} from './FinishArt'
import {finishFile} from './print/finish'
import {saveOutput,errorText} from './bridge'
import './finishPlan.css'

function maskPreview(k:Style,t:TubeModel){
 const {stops}=paintLayers(t,k,true)
 return 'linear-gradient(90deg,'+stops.map(x=>x.c+' '+100*x.d/t.length+'%').join(',')+')'
}
function Station({index,t,mask,ends,move}:{index:number,t:TubeModel,mask:Mask,ends:string[],move:(at:number)=>void}){
 const {doc,prefs}=useV()
 const [trial,preview]=useState<number>()
 const reverse=mask.from==='B',d=trial??clamp(placement(t,mask).at,0,t.length)
 const rows=maskRows(doc.style),at=reverse?t.length-d:d
 const paint={...doc.style,paintMasks:rows.map((m,i)=>i===index?{...m,at}:m)}
 const display=compactU(at,prefs.unit,prefs.digits)+' '+prefs.unit
 const apply=()=>{
   if(trial!=null){move(at);preview(undefined)}
 }
 useEffect(()=>{preview(undefined)},[index,mask.from,mask.tube,t.length])
 return <div className="maskStation">
   <div><span>A · {ends[0]}</span><span>B · {ends[1]}</span></div>
   <div className="maskSlide">
    <div style={{background:maskPreview(paint,t)}}/>
    <input type="range" aria-label="Paint station" aria-valuetext={display+' from '+mask.from} min="0" max={t.length} step="any" value={d} onChange={e=>preview(Number(e.target.value))}
      onPointerUp={apply} onPointerCancel={()=>preview(undefined)} onBlur={apply} onKeyUp={apply} onKeyDown={e=>{if(e.key==='Escape')preview(undefined)}}/>
   </div>
   <small>{trial==null?'Drag to position · '+compactU(t.length,prefs.unit,prefs.digits)+' '+prefs.unit:display+' from '+mask.from}</small>
 </div>
}
export function MaskPlanner(){
 const v=useV(),{doc,s}=v,k=doc.style
 const container=useRef<HTMLDivElement>(null)
 const [visit,open]=useState(0),[selected,focus]=useState(0)
 const pending=useRef<Mask[]|undefined>(undefined)
 const rows=maskRows(k),choices=activeIds(doc.design,s).filter(finishTube)
 const index=clamp(selected,0,Math.max(0,rows.length-1)),m=rows[index],r=m?finishRows(v.data)[index]:undefined
 const t=r?.t,full=rows.length>=maxMasks
 const name=(j:number)=>String(j+1)+' · '+shopName(rows[j].tube)+' · '+maskKinds[rows[j].kind]
 const edit=(operation:(previous:Mask[])=>Mask[])=>{
   const next=operation(pending.current??rows)
   pending.current=next
   void v.paint({paintMasks:next}).finally(()=>{if(pending.current===next)pending.current=undefined})
 }
 const change=(patch:Partial<Mask>)=>edit(list=>list.map((old,i)=>i===index?{...old,...patch}:old))
 const create=(source?:Mask,other=false)=>{
   if(full||!choices.length)return
   const tube=source&&other?source.tube.endsWith('L')?source.tube.slice(0,-1):source.tube+'L':
    (t?.id??(choices.includes('dt')?'dt':choices[0]))
   const length=s.tubes[tube].length,width=Math.min(25,Math.max(1,Math.floor(length/4)))
   const next:Mask=source?{...source,tube,at:other?source.at:clamp(source.at+source.width+5,0,length)}:
    {tube,kind:'band',from:'A',at:openBand(s.tubes[tube],k,width,finishArt(v.data).find(r=>r.id===tube)),width,color:k.accent}
   edit(list=>[...list,next]);focus(rows.length)
   if(v.model==='print')v.setModel('bike')
 }
 const swap=(delta:number)=>{
   edit(list=>{const next=[...list];next[index]=list[index+delta];next[index+delta]=list[index];return next})
   focus(index+delta)
 }
 useEffect(()=>{
   if(!v.sub.startsWith('finish-layer'))return
   const part=v.sub.split('-')[2]
   if(part&&Number.isInteger(Number(part)))focus(Number(part))
   open(n=>n+1);v.setSub('')
   requestAnimationFrame(()=>container.current?.scrollIntoView({block:'start'}))
 },[v.sub])
 const changeTube=(tube:string)=>change({tube,at:Math.round(s.tubes[tube].length*5)/10})
 const measureFrom=(from:Mask['from'])=>{
   // Segment buttons can be clicked again. Reverse the measurement only
   // when the datum really changes and preserve the existing paint side.
   if(!m||from===m.from)return
   change({from,...(m.kind==='band'?{}:{toward:colorEnd(m)}),at:t&&m.at<=t.length?t.length-m.at:m.at})
 }
 return <div ref={container} className="decalGroup maskPanel">
   <Section name="Paint & masking" key={visit}>
    {m&&r?<><div className="maskTools">
      <Select accent value={String(index)} aria="Paint layer" set={n=>focus(Number(n))} options={rows.map((_,j)=>[String(j),name(j)] as const)}/>
      <IconButton icon={Trash2} title="Remove paint layer" onClick={()=>{edit(list=>list.filter((_,i)=>i!==index));focus(Math.max(0,index-1))}}/>
    </div>
    <Select label="Mask tube" value={m.tube} set={changeTube} options={[...(!t?[m.tube]:[]),...choices].map(id=>[id,shopName(id)+(choices.includes(id)?'':' · off')] as const)}/>
    <Segment label="Paint type" value={m.kind} onChange={kind=>change({kind})} options={[['band','Band'],['split','Split'],['fade','Fade']]}/>
    {t&&<Station index={index} t={t} mask={m} ends={r.ends} move={at=>change({at})}/>}
    <div className="fieldpair"><label>Measure from</label><Segment label="Measure paint from" value={m.from} onChange={measureFrom} options={[['A','A'],['B','B']]}/></div>
    <NumberBox label={m.kind==='split'?'Paint break':'Mask center'} v={m.at} min={0} max={t?.length??20000} set={at=>change({at})}/>
    {m.kind!=='split'&&<NumberBox label={m.kind==='fade'?'Fade length':'Mask width'} v={m.width} min={.1} max={600} set={width=>change({width})}/>}
    <ColorField label="Mask color" color={m.color} change={color=>change({color})}/>
    {m.kind!=='band'&&<div className="fieldpair"><label>Color toward</label><Segment label="Color toward" value={colorEnd(m)} onChange={toward=>change({toward})} options={[['A','A'],['B','B']]}/></div>}
    {r.check?<Hint warning>{r.check}. {r.check==='Outside tube'?'Move the layer onto the tube.':r.check==='Tube off'?'Choose another member.':'Only placement dimensions are available here.'}</Hint>:
      <p>1:1 wrap · {compactU(r.around!,v.prefs.unit,v.prefs.digits)} {v.prefs.unit} around</p>}
    <div className="maskCommands">
      <IconButton icon={Copy} title="Duplicate paint layer" disabled={full||!t} onClick={()=>create(m)}/>
      {/^(cs|ss)L?$/.test(m.tube)&&<IconButton icon={FlipVertical} title="Copy to opposite stay" disabled={full||!t||!choices.includes(m.tube.endsWith('L')?m.tube.slice(0,-1):m.tube+'L')} onClick={()=>create(m,true)}/>}
      <IconButton icon={ArrowUp} title="Paint earlier" disabled={index===0} onClick={()=>swap(-1)}/>
      <IconButton icon={ArrowDown} title="Paint later" disabled={index===rows.length-1} onClick={()=>swap(1)}/>
      <Button icon={Plus} disabled={full} onClick={()=>create()}>Add layer</Button>
    </div>
    {rows.length>1&&<p>Later layers cover earlier ones.</p>}</>:<>
      <p>Place bands, color breaks and fades by distance from either end of a tube.</p>
      <Button icon={Plus} disabled={!choices.length} onClick={()=>create()}>Add paint layer</Button>
    </>}
    <Button icon={ScanLine} onClick={()=>v.setModal('finishPlan')}>Print masks & decals</Button>
   </Section>
 </div>
}

export function FinishPlan(){
 const v=useV(),{doc,data,prefs}=v
 const [busy,save]=useState(false),[error,report]=useState(''),[black,setBlack]=useState(true)
 const root=useRef<HTMLDivElement>(null)
 const rows=finishRows(data),art=useMemo(()=>finishArt(data),[data])
 const printable=rows.filter(r=>!r.check).length,graphics=art.filter(r=>!r.held).length
 const fmt=(n:number)=>compactU(n,prefs.unit,prefs.digits)
 const station=(n:number)=>fmt(n)+' '+prefs.unit
 const exportFile=async(zip:boolean)=>{
    if(!root.current||busy)return
    save(true);report('')
    try{
       const source=root.current
       const nodes=Array.from(source.querySelectorAll<SVGSVGElement>('svg[data-transfer]'))
       const bytes=await finishFile({...data,shop:prefs.shop,print:prefs.print},art,nodes,zip,black)
       if(root.current!==source)return
       if(await saveOutput(doc.name+' - Finish plan',zip?'zip':'pdf',bytes))v.say('Saved the finish plan.','ok')
    }catch(e){report(errorText(e))}finally{save(false)}
 }
 const navigate=(sub:string)=>{
   v.dismiss();v.inspect('Finish');v.setSub(sub)
 }
 const approve=art.some(r=>r.letters||(r.id==='ht'?doc.style.badgeMode:doc.style.decalMode)==='ink')
 return <ModalBox title="Masks & decals" tag={'Finish / '+doc.name} wide extra="finishPlan" cycleTab units x={!busy}
   foot={<><Button onClick={()=>v.dismiss()} disabled={busy}>Close</Button><span className="grow"/>
     <Button icon={FileDown} disabled={busy||!rows.length&&!graphics} onClick={()=>exportFile(false)}>Save PDF</Button>
     <Button kind="primary" icon={FolderDown} disabled={busy||!rows.length&&!graphics} onClick={()=>exportFile(true)}>{busy?'Preparing…':'Save finish kit'}</Button></>}>
   <div ref={root} className="finishProof">
     <div className="proofStats">
       <div><strong>{printable}</strong><span>1:1 wraps</span></div>
       <div><strong>{graphics}</strong><span>Flat graphics</span></div>
       <div><strong>{prefs.print.paper}</strong><span>Paper · print at 100%</span></div>
     </div>
     <p>The kit includes a PDF, a station list in mm and individual SVGs. Check the 100 mm gauge before wrapping a tube.</p>
     <h3>Mask stations <small>Measured along the centerline from joint datums</small></h3>
     {rows.length?<div className="proofScroll"><table><thead><tr>{['Layer','Tube','Center or break','Type','Template',''].map(h=><th key={h}>{h}</th>)}</tr></thead>
       <tbody>{rows.map(r=><tr key={r.n}>
         <td><i style={{background:r.m.color}}/>{r.n}</td>
         <td>{r.name}<small>A · {r.ends[0]}  /  B · {r.ends[1]}</small></td>
         <td>{station(r.m.at)} from {r.m.from}<small>{r.m.kind==='band'?'':('Color toward '+colorEnd(r.m))}</small></td>
         <td>{maskKinds[r.m.kind]}<small>{r.m.kind==='split'?'':station(r.m.width)}</small></td>
         <td>{r.check?<span className="proofHold">{r.check}</span>:<>1:1 wrap<small>{station(r.around!)} around</small></>}</td>
         <td><button className="textlink" disabled={busy} onClick={()=>navigate(r.n.startsWith('S')?'find-decal':'finish-layer-'+r.i)}>Edit</button></td>
       </tr>)}</tbody>
     </table></div>:<Button icon={Plus} onClick={()=>navigate('finish-layer')} disabled={busy}>Plan paint layers</Button>}
     {printable<rows.length&&<Hint warning>Only straight sections with a constant profile and clear ends get a full wrap. Transfer the other stations by hand.</Hint>}
     <h3>Flat artwork <small>Actual-size SVGs keep their original colors</small></h3>
     <div className="proofGraphics">{art.map(r=><div className="proofTile" key={r.id}>
       <div style={{background:paintLayers(data.s.tubes[r.id],doc.style).at(r.at)}}><TransferArt row={r} k={doc.style}/></div>
       <b>{r.name} · {r.kind}</b>
       <span>{r.held?'Check artwork':fmt(r.w)+' × '+station(r.h)+' · '+compact(r.angle)+'°'}</span>
       <span>{r.face} face</span>
       <span>A · {r.ends[0]} · {station(r.at)}</span>
       <span>B · {r.ends[1]} · {station(r.fromB)}</span>
       {r.check&&<span className="proofHold">{r.check}</span>}
     </div>)}</div>
     {art.length===0?<Button onClick={()=>navigate('find-decal')} disabled={busy}>Add graphics</Button>:<p>Check artwork on the actual tube. Original white ink may disappear on white paper. A photo stays a bitmap inside its SVG.</p>}
     {approve&&<Switch label="Print lettering and one-color artwork in black" value={black} set={setBlack} disabled={busy}/>}
     {error&&<div role="alert"><Hint warning>{error}</Hint></div>}
   </div>
 </ModalBox>
}
