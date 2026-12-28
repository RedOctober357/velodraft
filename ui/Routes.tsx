import React,{useState,useEffect,useMemo} from 'react'
import {Rows3,Cable,Plus,ArrowRight,Trash2,Check,Copy,FileDown,Printer,SlidersHorizontal,TriangleAlert,Repeat2,ChevronRight} from 'lucide-react'
import {useV} from './studio'
import {Section,Switch,Button,IconButton,Segment,Select,NumberBox,Stat,Hint,ModalBox,Metric} from './Controls'
import {FittingPlan,Scene,Fitting,shopName,shortName,Solution} from './types'
import {compact,fmt,clamp,clock} from './math'
import {solveDesign,saveOutput,rpc,errorText} from './bridge'
import {SheetPreview} from './print/svg'
import {fittingLayout,fittingBands,fittingDial} from './print/fittings'
import {pdfFile} from './print/pdf'
import {fittingDxf} from './output/dxf'
import {FittingView,StationStrip} from './FittingView'
import {listed,display,styles,lines,colorFor,fitting,defaults,ends,tubeOptions,time,bandOK,repeatFitting,mirrorFitting,mirrorable} from './fittings'
import './fittings.css'

export function FittingControls(){
 const v=useV(),rows=v.s.routes,on=listed(v.data),held=on.filter(q=>q.p.holds.length),can=on.filter(q=>bandOK(q.p))
 const see=(name:string)=>{v.setSub(name);v.setModal('export')}
 return <>
  <Section name="Cable guides & ports">
   <Button icon={Cable} onClick={()=>v.go('Cable routing')}>Route cables on bike</Button>
   <Button kind="primary" icon={rows.length?SlidersHorizontal:Plus} onClick={()=>v.setModal('routes')}>{rows.length?'Edit cable layout':'Place cable guides'}</Button>
   <Button disabled={rows.length>62} icon={Rows3} onClick={()=>{v.setSub('bottleRow');v.setModal('routes')}}>Add a bottle boss row</Button>
   <Hint>Set a guide, port or boss from either end. Use Repeat row to space several marks on a tube or mirror them onto the other stay.</Hint>
   {rows.map((q,i)=><Switch key={i} label={'#'+(i+1)+' · '+shortName(q.spec.tube)+' · '+display(q.spec)}
      sub={compact(q.spec.offset)+' from '+(q.spec.fromB?'B':'A')+' · '+clock(q.spec.clock)+' facing A'+(q.holds.length?' · Check':'')}
      value={q.spec.enabled} set={enabled=>v.patch({routes:rows.map((p,j)=>j===i?{...p.spec,enabled}:p.spec)})}/>)}
   {held.length>0&&<Hint warning>{held.length} {held.length===1?'fitting needs':'fittings need'} review. Check the holds before marking.</Hint>}
   {on.length>0&&!v.layer.extras&&<Button onClick={()=>v.layers({extras:true})}>Show accessories</Button>}
  </Section>
  {on.length>0&&<Section name="Placement sheets">
     <Button icon={Printer} onClick={()=>see('Fittings')}>Fitting schedule</Button>
     <Button disabled={!can.length} icon={Printer} onClick={()=>see('Bands')}>1:1 bands · {can.length} of {on.length}</Button>
     <Hint>Band center marks indicate locations. Confirm port and boss sizes on the hardware.</Hint>
  </Section>}
  <Section name="Related parts">
    <Button icon={ArrowRight} onClick={()=>v.setTopic('Cargo')}>Bottle and cargo bosses</Button>
    <Button icon={ArrowRight} onClick={()=>v.setTopic('Seatpost')}>Post insertion</Button>
  </Section>
 </>
}
export function FittingDialog(){
 const v=useV(),{doc,prefs}=v
 const options=tubeOptions(v.data)
 const first=()=>({...fitting(),tube:options.some(([k])=>k==='dt')?'dt':options[0]?.[0]||'st'})
 const [shift]=useState(()=>v.sub==='shiftStart'&&v.s.routes.length<64&&v.g.drive==='derailleur'&&v.g.shiftControl!=='wireless')
 const [bottle]=useState(()=>v.sub==='bottleRow'&&v.s.routes.length<=62)
 const [base,change]=useState<Fitting[]>(()=>{
   const saved=v.s.routes.map(r=>r.spec)
   if(shift)return [...saved,{...first(),service:'shift',clock:135}]
   if(bottle)return [...saved,{...fitting('boss'),tube:first().tube,service:'bottle',fromB:false,offset:160,clock:0}]
   return saved.length?saved:[first()]
 })
 const [i,pick]=useState(()=>bottle||shift?base.length-1:v.sub.startsWith('fitting/')?clamp(Number(v.sub.slice(8))-1,0,base.length-1):0)
 const [blank,showBlank]=useState(false),[pitch,space]=useState(bottle?64:130)
 const [repeat,setRepeat]=useState(bottle),[count,number]=useState(2),[sign,direction]=useState(1),[both,mirror]=useState(false)
 const rows=useMemo(()=>repeat?repeatFitting(base,i,count,pitch*sign,both):base,[base,i,count,pitch,sign,both,repeat])
 const blocked=rows.length>64?'This pattern exceeds the 64 fitting limit.':rows.some(f=>f.offset<0||f.offset>10000)?'One or more stations fall outside the allowed range. Adjust the pitch or start.':''
 useEffect(()=>{if(v.sub.startsWith('fitting/')||bottle||v.sub==='shiftStart')v.setSub('')},[])
 const select=(n:number)=>{if(!repeat){pick(n);space(base[n]?.kind==='boss'?64:130)}}
 const done=()=>{change(rows);setRepeat(false);mirror(false);direction(1)}
 const begin=()=>{setRepeat(true);number(2);direction(1);mirror(false)}
 const [preview,set]=useState<Scene>(),[error,fail]=useState(''),[saving,lock]=useState(false)
 const design=useMemo(()=>({...doc.design,routes:rows}),[doc.design,rows])
 const busy=saving||preview?.doc.design!==design
 useEffect(()=>{
   let live=true
   fail('')
   if(blocked)return
   const timer=setTimeout(()=>solveDesign(doc,design).then(s=>{if(live)set({doc:{...doc,design},s})}).catch(e=>{if(live)fail(errorText(e))}),45)
   return()=>{live=false;clearTimeout(timer)}
 },[design,doc,blocked])
 const scene=preview??v.data
 const f=base[i],row=scene.s.routes[i],mark=row?.mark
 const newPlans=scene.s.routes.filter((_,n)=>n===i||n>=base.length)
 const outOfBounds=repeat&&!busy&&newPlans.some(p=>p.spec.offset>(p.spec.side?p.projected:p.length)+.0001)
 const prevent=!!blocked||outOfBounds||!!error||busy
 const seriesHolds=newPlans.filter(p=>p.holds.length).length
 const stations=rows.slice(base.length,base.length+count-1)
 const center=()=>{if(length)update({offset:(length-sign*pitch*(count-1))/2})}
 const on=listed(scene),bands=on.filter(({p})=>bandOK(p)),held=on.filter(({p})=>p.holds.length)
 const update=(patch:Partial<Fitting>)=>change(rs=>rs.map((p,j)=>j===i?{...p,...patch}:p))
 const length=f?.side?row?.projected:row?.length
 const duplicate=(copy:Fitting)=>{change([...rows,copy]);pick(rows.length)}
 const remove=()=>{change(rows.filter((_,j)=>j!==i));pick(Math.max(0,i-1))}
 const next=()=>duplicate({...first(),tube:f?.tube||first().tube,offset:f?Math.min((length||500)*.5,225):95})
 const changeReference=(fromB:boolean,side:boolean)=>{
   if(!mark){update({fromB,side});return}
   const offset=side?(fromB?mark.sideB:mark.sideA):(fromB?mark.b:mark.a)
   update({fromB,side,offset})
 }
 const ref=f?ends(scene,f.tube):[]
 const save=async(mode:'all'|'dxf'|'one')=>{
   if(prevent)return
   lock(true)
   try{
     const ctx={...scene,shop:prefs.shop,print:prefs.print}
     const name=doc.name+' - '+(mode==='one'?'fitting '+(i+1):'cable layout')
     if(mode==='dxf'){
       if(await saveOutput(name,'dxf',fittingDxf(scene).file()))v.say('Saved fitting band DXF.','ok')
     }else{
       const pages=mode==='one'?fittingBands(ctx,i):[...fittingLayout(ctx),...fittingBands(ctx)]
       if(!pages.length)throw Error('Enable a fitting before printing.')
       if(await saveOutput(name,'pdf',await pdfFile(pages,doc,'Cable fitting layout')))v.say('Saved '+pages.length+(pages.length===1?' page.':' pages.'),'ok')
     }
   }catch(e){v.problem(e)}finally{lock(false)}
 }
 const commit=async()=>{
   if(prevent)return
   const action=v.patch({routes:rows})
   v.dismiss()
   await action
 }
 return <ModalBox units wide extra="fittingModal" title="Cable guides & ports" tag="Frame fittings  /  Millimeters" foot={<>
   <Button icon={FileDown} disabled={prevent||!on.length} onClick={()=>save('all')}>Layout PDF</Button>
   <Button icon={Printer} disabled={prevent||!row||!bandOK(row)} onClick={()=>save('one')}>Selected band</Button>
   <Button icon={Cable} disabled={prevent||!bands.length} onClick={()=>save('dxf')}>Bands DXF</Button>
   <span className="grow"/>
   <span className="minor">{bands.length} bands{held.length?' · '+held.length+' on hold':''}</span>
   <Button onClick={v.dismiss}>Cancel</Button>
   <Button kind="primary" icon={Check} disabled={prevent} onClick={commit}>Apply layout</Button>
 </>}>
 <div className="fittingGrid">
  <aside className="fittingList">
   <div className="fittingHead"><strong>Fittings · {rows.length}</strong><IconButton title="Add fitting" icon={Plus} onClick={next} disabled={repeat||rows.length>=64}/></div>
   <div className={`fittingMenu${repeat?" patternList":""}`}>
    {rows.map((p,j)=><button key={j} className={j===i?'current':''} disabled={repeat} onClick={()=>select(j)}>
      <span className="fittingId" style={{background:p.enabled?colorFor(p):'#99a1a9'}}>{j+1}</span>
      <span>{shortName(p.tube)} · {p.service==='bottle'?'Bottle boss':styles.find(a=>a[0]===p.kind)?.[1]}<small>{p.enabled?compact(p.offset)+' from '+(p.fromB?'B':'A')+' · '+clock(p.clock):'Off'}</small></span>
      {p.enabled&&scene.s.routes[j]?.holds.length?<TriangleAlert size={15} color="#b24b1f"/>:j===i?<ChevronRight size={15}/>:null}
    </button>)}
   </div>
   {!!f&&<div className="fittingClones">
     <div className="overline">{repeat?'Row preview':'Repeat on tube'}</div>
     {repeat&&<NumberBox label="Per side" v={count} set={n=>number(Math.round(n))} min={2} max={12} step={1} digits={0} unit=""/>}
     <NumberBox label="Pitch" v={pitch} set={space} min={1} max={4000}/>
     {repeat?<>
       <Segment label="Spacing direction" options={[['1','Add'],['-1','Subtract']]} value={String(sign)} onChange={x=>direction(+x)}/>
       <Button disabled={!length||pitch*(count-1)>length} onClick={center}>Center on tube</Button>
       {mirrorable(f)&&<Switch label={/^(ss|cs)/.test(f.tube)?'Both stays':'Both sides'} value={both} set={mirror}/>}
       <p className="stationPreview">{[f,...stations].map(p=>compact(p.offset)).join(' · ')} mm {f.side?'projected':'along tube'} from {f.fromB?'B':'A'}</p>
       {blocked||outOfBounds||seriesHolds>0&&!busy?<p role="alert" className="rowAlert">{blocked||(outOfBounds?'Beyond the tube. Change direction, pitch or start.':seriesHolds+' on hold. Inspect the marks before printing.')}</p>:<p>{rows.length-base.length} new marks. Each stays editable.</p>}
       <Button kind="primary" icon={Check} onClick={done} disabled={prevent}>Keep row</Button>
       <Button onClick={()=>setRepeat(false)}>Single fitting</Button>
     </>:<>
       <Button icon={Rows3} onClick={begin} disabled={rows.length>=64}>Repeat row</Button>
       <Button icon={Copy} onClick={()=>duplicate({...f,offset:pitch+f.offset})} disabled={busy||rows.length>=64||pitch+f.offset>(length||0)}>Copy +{compact(pitch)} mm</Button>
       <Button icon={Repeat2} title="Copy across the frame centerline" disabled={busy||rows.length>=64||!mirrorable(f)} onClick={()=>duplicate(mirrorFitting(f))}>Mirror side</Button>
       <Button icon={Trash2} onClick={remove}>Remove fitting</Button>
     </>}
   </div>}
  </aside>
  <div className="fittingBody">
    <div className="fittingHead">
      <strong>{f?'#'+(i+1)+' · '+shopName(f.tube)+' · '+display(f):'Cable layout'}</strong>
      <span>Right view · front →</span>
    </div>
    <FittingView scene={scene} pick={select} sel={i}/>
    {rows.some(f=>f.tube.endsWith('L'))&&<p className="stayIndex">● Drive stay　○ Non-drive stay　·　Select a row to see its clock.</p>}
    {blocked||error?<Hint warning>{blocked||error}</Hint>:f&&row?<>
       <StationStrip scene={scene} r={row} select={select} move={a=>update({offset:f.fromB?Math.max(0,row.length-a):a,side:false})}/>
       <div className="fittingHead">
        <strong>Clock reference</strong>
        <Segment label="Clock reference" value={blank?'blank':'installed'} options={[['installed','Installed'],['blank','On blank']]} onChange={n=>showBlank(n==='blank')}/>
       </div>
       {mark&&<>
        <div className="fittingClocks">
         {[false,true].map(fromB=><SheetPreview key={String(fromB)} sheet={fittingDial(row,fromB,blank)}/>)}
         <div className="fittingNums">
           <div><span>Along tube</span><span>From A</span><b>{fmt(mark.a,2)}</b><span>From B</span><b>{fmt(mark.b,2)}</b></div>
           <div><span>From long tip</span><span>Tip A</span><b>{mark.tipA===null||row.holds.length?'—':fmt(mark.tipA,2)}</b><span>Tip B</span><b>{mark.tipB===null||row.holds.length?'—':fmt(mark.tipB,2)}</b></div>
           <small>Wall {fmt(mark.wall,2)} mm</small>
         </div>
        </div>
        <p>{blank?'Use the clock for your feed end. Start the stripe at that end and include your extra lead.':'Look into the named end. Single stripe up, rear on the seat tube. The double stripe marks the drive side.'}</p>
       </>}
       {!f.enabled?<Hint>Stored but off. This mark is left out of shop sheets.</Hint>:row.holds.length>0?<Hint warning>Hold · {row.holds.join(' ')}</Hint>:row.wrapIssue?<Hint warning>{row.wrapIssue}</Hint>:
         <Hint>1:1 band available for this straight. The dashed envelope shows the fitting size. Check the actual hardware before cutting.</Hint>}
    </>:!rows.length?<Button icon={Plus} onClick={next}>Add first guide</Button>:<p>Solving the layout…</p>}
  </div>
  <aside className="fittingForm">
   {f&&<>
     <Switch label="Include fitting" value={f.enabled} set={enabled=>update({enabled})}/>
     <Select label="Tube" aria="Fitting tube" inline value={f.tube} options={options} set={tube=>{mirror(false);update({tube,side:false,flush:false})}}/>
     <Segment label="Fitting type" value={f.kind} options={styles} onChange={kind=>{space(kind==='boss'?64:130);update({kind,service:kind==='boss'?'bottle':f.service==='bottle'?'brake':f.service,...defaults(kind),flush:false})}}/>
     <Select label={f.kind==='boss'?'Use':'Line'} aria="Cable line" inline value={f.service} options={lines.filter(a=>f.kind==='boss'||a[0]!=='bottle')} set={service=>update({service})}/>
     {f.service==='shift'&&f.enabled&&(v.g.drive!=='derailleur'||v.g.shiftControl==='wireless')&&<Hint warning>This drive uses no rear shift cable. This location will still print until turned off.</Hint>}
     {f.kind==='boss'&&f.service==='bottle'&&<p>Boss positions only. Check cage clearance and fit across any bend on the actual tube.</p>}
     <div className="overline">{repeat?'First mark':'Center position'}</div>
     <Select inline label="From" aria="Measure fitting from" disabled={busy} value={f.fromB?'B':'A'} options={[['A','A · '+ref[0]],['B','B · '+ref[1]]]} set={n=>changeReference(n==='B',f.side)}/>
     <Segment label="Position method" value={f.side?'side':'tube'} options={[['tube','Along tube'],['side','Side view']]} onChange={n=>{if(!busy)changeReference(f.fromB,n==='side')}}/>
     <NumberBox label={f.side?'Side offset':'Along tube'} v={f.offset} min={0} max={10000} set={offset=>update({offset})}/>
     {f.side&&<p>Projected side distance. Moving the station slider switches to developed distance.</p>}
     <div className="overline">Facing A · local</div>
     <NumberBox label="Clockwise" v={f.clock} min={0} max={360} unit="°" set={clock=>update({clock:clock%360})}/>
     <input type="range" min={0} max={359} aria-label="Turn fitting" value={f.clock} step={1} onChange={e=>update({clock:+e.target.value})}/>
     <div className="fittingDirections">{[['12',f.tube==='st'?'Rear':'Upper'],['3','Drive'],['6',f.tube==='st'?'Front':'Lower'],['9','Left']].map(([h,face],j)=>
       <button key={j} aria-pressed={f.clock%360===90*j} onClick={()=>update({clock:90*j})}><b>{h}</b>{face}</button>)}</div>
     <div className="overline">Fitting envelope</div>
     {f.kind!=='boss'&&<NumberBox label="Length" v={f.length} min={1} max={160} set={length=>update({length})}/>}
     <NumberBox label={f.kind==='port'?'Width':'Diameter'} v={f.width} min={1} max={100} set={width=>update(f.kind==='boss'?{width,length:width}:{width})}/>
     {f.tube==='st'&&f.kind!=='guide'&&<>
       <Switch label="Verified clear inside" sub="Fitting and cable clear the inserted post" value={f.flush} set={flush=>update({flush})}/>
       <Stat label="Post room left" n={scene.s.m.postMargin} warn={scene.s.m.postMargin<0}/>
     </>}
   </>}
  </aside>
 </div>
 </ModalBox>
}
