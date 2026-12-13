import React,{useState,useMemo,useEffect} from 'react'
import {Plus,Printer,Trash2,SlidersHorizontal,Check,CircleDot,Copy,MoveHorizontal,ArrowRight,ScanLine} from 'lucide-react'
import {useV} from './studio'
import {Section,Switch,Segment,Select,NumberBox,Stat,Hint,ModalBox,Button,IconButton,Metric} from './Controls'
import {Mount,MountPlan,Scene,Solution} from './types'
import {solveDesign,rpc,errorText} from './bridge'
import {compact,fmt,clamp} from './math'
import {mountDefault,mountEnds,mountTitle,face,mountRisk,Trial} from './mountModel'
import {MountFrame} from './BossView'

export function MountControls(){
 const v=useV(),rows=v.s.mounts,on=rows.filter(q=>q.spec.enabled),held=on.filter(q=>q.holds.length)
 const st=on.some(q=>q.spec.tube==='st')
 return <Section name="Bottle & cargo bosses">
   <Button kind="primary" icon={on.length?SlidersHorizontal:Plus} onClick={()=>v.setModal('mounts')}>{rows.length?'Edit layout':'Place bosses'}</Button>
   {rows.map((r,i)=><Switch key={i} label={mountTitle(r.spec,i).replace(' · off','')} value={r.spec.enabled}
     sub={r.spec.count+' bosses · '+compact(r.spec.offset)+' from '+(r.spec.fromB?'B':'A')} set={enabled=>v.patch({mounts:rows.map((q,j)=>i===j?{...q.spec,enabled}:q.spec)})}/>)}
   {!!rows.length&&!on.length&&<Hint>Stored rows are off. Enable the rows you intend to build.</Hint>}
   {st&&<><Stat label="Post room left" n={v.m.postMargin} warn={v.m.postMargin<0}/>
     <button className="textlink" onClick={()=>v.setTopic('Seatpost')}>Review seatpost <ArrowRight size={14}/></button></>}
   {!!held.length&&<Hint warning>{held.length} boss {held.length===1?'row needs':'rows need'} review before marking.</Hint>}
   {!!on.length&&<Button icon={Printer} onClick={()=>{v.setSub('Mounts');v.setModal('export')}}>Boss placement sheet</Button>}
   {!!on.length&&!v.layer.extras&&<Button onClick={()=>v.layers({extras:true})}>Show accessories</Button>}
 </Section>
}
type Preview={scene:Scene,trial?:Trial,index:number}
export function MountDialog(){
 const v=useV(),{g,doc}=v
 const [rows,change]=useState<Mount[]>(()=>v.s.mounts.length?v.s.mounts.map(p=>p.spec):[mountDefault()])
 const [close,zoom]=useState(false)
 const [i,pick]=useState(0),[tab,select]=useState('position'),[target,seek]=useState(Math.max(0,g.minGap))
 const [preview,show]=useState<Preview>(),[busy,wait]=useState(true),[error,fail]=useState('')
 const q=rows[i]
 const design=useMemo(()=>({...doc.design,g:{...g,bottleDt:false,bottleSt:false},mounts:rows}),[doc.design,rows])
 useEffect(()=>{
    let valid=true
    wait(true);fail('')
    const timer=setTimeout(async()=>{
      try{
        const s=await solveDesign(doc,design)
        const trial=rows.length?await rpc<Trial>('boss_layout',{design,row:i+1,target}):undefined
        if(valid)show({scene:{doc:{...doc,design},s},index:i,trial})
      }catch(e){if(valid)fail(errorText(e))}
      finally{if(valid)wait(false)}
    },55)
    return ()=>{clearTimeout(timer);valid=false}
 },[design,i,target])
 const scene=preview?.scene??v.data,plan=scene.s.mounts[i],trial=preview?.trial,prop=trial?.suggestion
 const current=!busy&&!!preview&&preview.index===i&&scene.doc.design===design&&!error
 const active=rows.filter(m=>m.enabled).length
 const held=scene.s.mounts.filter(m=>m.spec.enabled&&m.holds.length).length
 const choose=(k:number)=>{if(k<rows.length){pick(k);select('position')}}
 const addRow=(a:Mount)=>{pick(rows.length);change([...rows,a]);select('position')}
 const remove=()=>{change(rows.filter((_,j)=>i!==j));pick(Math.max(0,i-1));select('position')}
 const update=(item:Partial<Mount>)=>change(rows.map((a,j)=>j===i?{...a,...item}:a))
 const setRef=(fromB:boolean)=>{
    if(q.fromB===fromB)return
    // Keep the physical group in place when changing end references.
    const offset=scene.s.tubes[q.tube].length-q.offset-(q.count-1)*q.pitch
    if(offset<0){v.say('Move the row inside the tube before changing ends.');return}
    update({fromB,offset})
 }
 const field=(key:keyof Mount,label:string,min:number,max:number,help?:string)=>
  <NumberBox v={q[key] as number} label={label} convert={v.prefs.unit} set={n=>update({[key]:n})} min={min} max={max} help={help}/>
 const tube=q&&scene.s.tubes[q.tube],names=q?mountEnds(q.tube):['',''],idx=Number(q?.fromB)
 const span=q?Math.max(1,Math.floor(tube.length-(q.count-1)*q.pitch)):1
 const save=()=>{v.patch({mounts:rows});v.dismiss()}
 const marker=scene.s.m
 const gap=plan?.gap,bad=plan?mountRisk(plan,scene.s):false
 return <ModalBox wide extra="mountDialog" title="Bottle & cargo layout" tag="Frame fittings" foot={<>
   <span className="minor">{error|| (busy?'Checking positions…':active+' active '+(active===1?'row':'rows')+(held?' · '+held+' on hold':''))}</span>
   <div className="grow"/>
   <Button onClick={v.dismiss}>Cancel</Button>
   <Button icon={Check} kind="primary" onClick={save} disabled={!current}>Apply layout</Button>
 </>}>
 <div className="mountGrid">
  <div className="mountSetup">
   <div className="mountRow">
     {q&&<Select aria="Boss row" accent value={String(i)} set={k=>choose(+k)} options={rows.map((a,j)=>[String(j),mountTitle(a,j)])}/>}
     {q&&<IconButton title="Delete boss row" icon={Trash2} onClick={remove}/>}
   </div>
   <div className="mountRow">
      <Button icon={Plus} onClick={()=>addRow(mountDefault((['dt','st','tt'] as const).find(t=>!rows.some(a=>a.tube===t))))} disabled={rows.length>=24}>Add row</Button>
      {q&&<Button icon={Copy} disabled={rows.length>=24} onClick={()=>addRow({...q,below:!q.below})}>Other face</Button>}
   </div>
   {q&&<>
     <Switch label="Use this row" value={q.enabled} set={enabled=>update({enabled})}/>
     <Segment label="Fitting settings" value={tab} onChange={select} options={[['position','Placement'],['cargo','Bottle'],['stock','Boss']]}/>
     {tab==='position'?<>
       <Select aria="Mount tube" value={q.tube} set={tube=>{const t=mountDefault(tube as Mount['tube']);update({tube:t.tube,below:t.below,offset:t.offset,fromB:false})}} options={[['dt','Down tube'],['st','Seat tube'],['tt','Top tube']]}/>
       <Segment label="Mount face" value={q.below?'below':'above'} onChange={t=>update({below:t==='below'})} options={q.tube==='st'?[['below','Forward'],['above','Rearward']]:[['above','Top'],['below','Underside']]}/>
       <NumberBox label="Boss count" v={q.count} set={n=>update({count:Math.round(n)})} min={1} max={8} digits={0} unit=""/>
       {q.count>1&&field('pitch','Center spacing',1,1000)}
       <Select aria="Measure boss row from" inline label="From" value={q.fromB?'B':'A'} set={n=>setRef(n==='B')} options={[['A','A · '+names[0]],['B','B · '+names[1]]]}/>
       {field('offset','First center',0,10000,'Measured along the formed tube centerline. Switching ends keeps the row in place.')}
       <NumberBox label="Trial gap" min={0} max={500} v={target} set={seek} convert={v.prefs.unit} help="Requested gap for the position search. This does not change your design clearance setting."/>
       {q.tube==='st'&&<Stat label="Post room left" n={marker.postMargin} warn={marker.postMargin<0}/>}
     </>:tab==='cargo'?<>
       <Switch label="Bottle envelope" value={q.cargo} set={cargo=>update({cargo})}/>
       {q.cargo&&<>
         {field('width','Diameter',1,500)}
         {field('length','Overall height',1,2000)}
         {field('base','Bottom to boss',-500,1000,'From the bottle bottom to the closest mounting point at that end.')}
         {field('lift','Cage lift',0,500,'Distance from tube skin to bottle side, including the boss.')}
         {field('extract','Slide out',0,1000,'Additional straight room beyond the cap for removal.')}
         <Switch label="Cap toward A" value={q.reverse} set={reverse=>update({reverse})}/>
         <Hint>Dashed box includes removal space. Check your cage and actual exit path.</Hint>
       </>}
     </>:<>
       {field('diameter','Boss OD',1,100,'This is the footprint diameter. Hole sizes depend on the hardware.')}
       {field('height','Proud of tube',0,100)}
       {q.tube==='st'&&<Switch label="Clear bore" value={q.flush} set={flush=>update({flush})} sub="Only if the fitting and bolt stay clear of the seatpost."/>}
       {plan?.stop!=null&&<Stat label="Edge from seat lip" n={plan.stop}/>}
       <Hint>Wall values use the local stock profile. Check placement against butts, other joints and welds.</Hint>
     </>}
   </>}
  </div>

  <div className="mountMain">
   <div className="mountViz">
    <MountFrame scene={scene} selected={i} pick={choose} close={close}/>
    <button className="mountZoom" onClick={()=>zoom(!close)}><ScanLine size={14}/>{close?'Whole triangle':'Focus row'}</button>
    <div className="mountStamp"><CircleDot size={14}/> Drive side · {q?face(q):'No rows'}</div>
    <div className="mountFootnote">Side-view estimate · mm</div>
   </div>
   {q&&<>
    <div className="mountInfo">
      <div className="mountRow"><MoveHorizontal size={15}/><b>{names[idx]} → first center</b><div className="grow"/><strong>{compact(q.offset)} mm</strong></div>
      <div className="mountBar">
       {trial?.ranges.map(([a,b])=><span key={a} style={{left:a/span*100+'%',width:Math.max((b-a)/span*100,.3)+'%'}}/>)}
       <input aria-label="Move boss row" type="range" min={0} max={span} value={Math.min(span,q.offset)} step={1} onChange={ev=>update({offset:+ev.target.value})}/>
      </div>
      <div className="mountRow"><small>{names[idx]}</small><div className="grow"/><small>{names[1-idx]}</small></div>
    </div>
    <div className={'mountStatus'+(bad&&q.enabled?' alert':'')}>
      <div>
        <b>{!q.enabled?'Row disabled':plan?.holds.length?plan.holds[0]:gap!=null?(gap<.01?'Contact with ':fmt(gap)+' mm to ')+plan.nearest:q.tube==='st'&&marker.postMargin<0?'Check seatpost depth':'Boss centers only'}</b>
        <small>{prop?'Teal ranges in mm · '+trial!.ranges.map(([a,b])=>a+'–'+b).join(', '):'No positions found. Check cage lift, bottom offset and available post depth.'}</small>
      </div>
      {!q.enabled?<Button onClick={()=>update({enabled:true})}>Enable</Button>:prop&&Math.abs(q.offset-prop.offset)>.01&&<Button disabled={!current} onClick={()=>update({offset:prop.offset})}>Try {prop.offset} mm</Button>}
    </div>
    <table className="table mountTable"><thead><tr><th>Boss</th><th>From A</th><th>From B</th><th>Wall</th><th>Face</th></tr></thead>
     <tbody>{plan?.marks.map((b,k)=><tr key={k}><td>{i+1}.{b.number}</td><td>{fmt(b.a,2)}</td><td>{fmt(b.b,2)}</td><td>{fmt(b.wall,2)}</td><td>{face(q)}</td></tr>)}</tbody>
    </table>
    <small>Distances follow the tube centerline. The shaded seatpost includes routing room. Check the actual cage and bolt depth.</small>
   </>}
  </div>
 </div></ModalBox>
}
