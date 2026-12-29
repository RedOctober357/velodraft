import React,{useState,useMemo,useEffect,useRef} from 'react'
import {Plus,Printer,Trash2,SlidersHorizontal,Check,CircleDot,Copy,MoveHorizontal,ArrowRight,ScanLine,ExternalLink} from 'lucide-react'
import {useV} from './studio'
import {Section,Switch,Segment,Select,NumberBox,Stat,Hint,ModalBox,Button,IconButton,Metric} from './Controls'
import {Mount,MountPlan,Scene,Solution,shopName,references} from './types'
import {solveDesign,rpc,errorText} from './bridge'
import {compactU,fmtU,clamp} from './math'
import {mountDefault,mountEnds,mountTitle,bottleRows,face,mountRisk,loadName,Trial,loadTypes,presetLoad,railRange,mountFaces,bladeMount} from './mountModel'
import {MountFrame} from './BossView'
import {useRemoval} from './Removal'

const tubeName=(id:Mount['tube'])=>id==='fb'?'Right blade · drive side':id==='fbL'?'Left blade · non-drive side':shopName(id)
const bladePair:Mount['tube'][]=['fb','fbL']
const spareBlade=(rows:Mount[])=>bladePair.find(id=>!rows.some(r=>r.tube===id))??'fb'

export function MountControls(){
 const v=useV(),rows=v.s.mounts,on=rows.filter(q=>q.spec.enabled),held=on.filter(q=>q.holds.length)
 const installed=on.filter(q=>!q.spec.mockup),drafts=on.length-installed.length
 const st=installed.some(q=>q.spec.tube==='st')
 const clashes=on.filter(r=>!r.holds.length&&r.gap!=null&&r.gap<Math.max(.01,v.g.minGap))
 return <Section name="Bottle & cargo bosses">
   <Button icon={Plus} kind="primary" disabled={rows.length>=24||!!v.doc.setups?.locked} onClick={()=>v.setModal('bottle')}>Add water bottle</Button>
   <Button icon={Plus} disabled={rows.length>=24||!!v.doc.setups?.locked} onClick={()=>v.setModal('accessory')}>Add accessory</Button>
   <Button icon={on.length?SlidersHorizontal:Plus} onClick={()=>v.setModal('mounts')}>{rows.length?'Edit layout':'Place bosses'}</Button>
   {on.some(q=>q.spec.cargo)&&<Switch label="Show water bottles & cargo" disabled={v.doc.design.loadout==='bike'} sub={v.doc.design.loadout==='bike'?'Choose Empty or Packed to show loads.':'Visibility only. Bosses and clearance checks stay in place.'} value={v.layer.bottles!==false&&(v.view==='spatial'||v.layer.extras)} set={bottles=>v.layers(bottles?{bottles,extras:true}:{bottles})}/>}
   {!rows.length&&<Hint>Mock up bottles, B-RAD accessories or pumps. Use Place bosses for measured attachment points.</Hint>}
   {!!drafts&&<Hint>{drafts} {drafts===1?'mock-up':'mock-ups'} · Open Edit layout to insert bottle bosses. Mock-ups stay off shop sheets.</Hint>}
   {rows.map((r,i)=><Switch key={i} label={mountTitle(r.spec,i,r).replace(' · off','')} value={r.spec.enabled}
     disabled={!!v.doc.setups?.locked} sub={(r.spec.cargo?loadName(r.spec)+' · ':'')+(r.spec.mockup?'Mock-up':r.spec.count+(r.spec.count===1?' boss':' bosses'))+' · '+compactU(r.spec.offset,v.prefs.unit,v.prefs.digits)+' '+v.prefs.unit+' from '+(bladeMount(r.spec.tube)?mountEnds(r.spec.tube)[+r.spec.fromB]:r.spec.fromB?'B':'A')} set={enabled=>v.patch({mounts:rows.map((q,j)=>i===j?{...q.spec,enabled}:q.spec)})}/>)}
   {!!rows.length&&!on.length&&<Hint>Stored rows are off. Enable the rows you intend to build.</Hint>}
   {st&&<><Stat label="Post room left" n={v.m.postMargin} warn={v.m.postMargin<0}/>
     <button className="textlink" onClick={()=>v.setTopic('Seatpost')}>Review seatpost <ArrowRight size={14}/></button></>}
   {!!clashes.length&&<Hint warning>Check clearance in Edit layout. {clashes.length} {clashes.length===1?'row is':'rows are'} below the target.</Hint>}
   {!!held.length&&<Hint warning>{held.length} boss {held.length===1?'row needs':'rows need'} review before marking.</Hint>}
   {!!installed.length&&<Button icon={Printer} onClick={()=>{v.setSub('Mounts');v.setModal('export')}}>Boss placement sheet</Button>}
   {!!on.length&&!v.layer.extras&&<Button onClick={()=>v.layers({extras:true})}>Show accessories</Button>}
   <button className="textlink" onClick={()=>v.go('Frame Bags')}>Strap-mounted bags <ArrowRight size={14}/></button>
 </Section>
}
type Preview={scene:Scene,trial?:Trial,index:number}
export function MountDialog({bottle=false,accessory=false}:{bottle?:boolean,accessory?:boolean}={}){
 bottle=bottle||accessory
 const v=useV(),{g,doc}=v
 const u=v.prefs.unit,fmt=(n:number,_d?:number)=>fmtU(n,u,v.prefs.digits),compact=(n:number)=>compactU(n,u,v.prefs.digits)
 const hosts:Mount['tube'][]=[...g.downPresent?['dt' as const]:[], 'st',...g.topPresent?['tt' as const]:[],...g.brace?['brace' as const]:[],...(doc.design.extraTubes??[]).map(t=>t.id as Mount['tube'])]
 const [rows,change]=useState<Mount[]>(()=>{
    const saved=v.s.mounts.map(p=>p.spec)
    if(bottle&&saved.length<24){
      const list=bottleRows(saved,hosts)
      if(accessory)Object.assign(list.at(-1)!,presetLoad('brad'))
      return list
    }
    return saved.length?saved:[mountDefault(hosts[0])]
 })
 const proposal=useRef(bottle&&v.s.mounts.length<24?rows.at(-1):undefined)
 const [close,zoom]=useState(false)
 const requested=/^mount\/(\d+)$/.exec(v.sub)
 useEffect(()=>{if(requested)v.setSub('')},[])
 const [i,pick]=useState(()=>bottle?rows.length-1:requested?Math.max(0,Math.min(rows.length-1,Number(requested[1])-1)):Math.max(0,rows.findIndex(m=>m.enabled&&m.mockup))),[tab,select]=useState(bottle?'cargo':'position'),[target,seek]=useState(Math.max(0,g.minGap))
 const [preview,show]=useState<Preview>(),[busy,wait]=useState(true),[error,fail]=useState('')
 const q=rows[i]
 const initial=useRef(rows).current
 const firstRow=rows===initial&&!v.s.mounts.length&&!bottle
 const blade=!!q&&bladeMount(q.tube)
 const paired:Mount['tube']=q?.tube==='fb'?'fbL':'fb'
 const firstAt=(r:Mount)=>r.fromB?(v.s.tubes[r.tube]?.length??0)-r.offset-(r.count-1)*r.pitch:r.offset
 const opposite=rows.findIndex(r=>q&&r.tube===paired&&r.count===q.count&&r.pitch===q.pitch
    &&(r.azimuth??0)===(q.azimuth??0)&&Math.abs(firstAt(r)-firstAt(q))<.01)
 const choices=doc.design.forkBuild&&!q?.mockup&&(!q?.cargo||firstRow)?[...hosts,...bladePair]:hosts
 const [saving,lock]=useState(false),[reason,explain]=useState(''),[all,setAll]=useState(false)
 const design=useMemo(()=>({...doc.design,g:{...g,bottleDt:false,bottleSt:false},mounts:rows}),[doc.design,rows])
 useEffect(()=>{
    let valid=true
    wait(true);fail('');explain('')
    const timer=setTimeout(async()=>{
      try{
        const s=await solveDesign(doc,design)
        const trial=rows.length?await rpc<Trial>('boss_layout',{design,row:i+1,target}):undefined
        if(valid){
          // Only seed the new row. Never move an existing boss when a user changes a field.
          if(q&&proposal.current===q){
            proposal.current=undefined
            if(trial?.suggestion&&Math.abs(q.offset-trial.suggestion.offset)>.01){
              change(rows.map((item,k)=>k===i?{...item,offset:trial.suggestion!.offset}:item))
              return
            }
          }
          show({scene:{doc:{...doc,design},s},index:i,trial})
        }
      }catch(e){if(valid)fail(errorText(e))}
      finally{if(valid)wait(false)}
    },55)
    return ()=>{clearTimeout(timer);valid=false}
 },[design,i,target])
 const scene=preview?.scene??v.data,plan=scene.s.mounts[i],trial=preview?.trial,prop=trial?.suggestion
 const current=!busy&&!!preview&&preview.index===i&&scene.doc.design===design&&!error
 const active=rows.filter(m=>m.enabled).length
 const held=scene.s.mounts.filter(m=>m.spec.enabled&&m.holds.length).length
 const conflicts=scene.s.mounts.filter(m=>m.spec.enabled&&!m.holds.length&&m.gap!=null&&m.gap<Math.max(.01,target)).length
 const choose=(k:number)=>{if(k<rows.length){setAll(false);pick(k);select('position')}}
 const addRow=(a:Mount,load=false)=>{setAll(false);proposal.current=load?a:undefined;pick(rows.length);change([...rows,a]);select(load?'cargo':'position')}
 const remove=()=>{setAll(false);change(rows.filter((_,j)=>i!==j));pick(Math.max(0,i-1));select('position')}
 const update=(item:Partial<Mount>,k=i)=>{if(item.enabled!==undefined)setAll(false);proposal.current=undefined;change(current=>current.map((a,j)=>j===k?{...a,...item}:a))}
 const addBlade=()=>{
    // Place bosses opens with an implicit row. Do not save that default
    // down-tube row when the first thing the builder adds is a blade row.
    const item=mountDefault(spareBlade(rows))
    if(firstRow){change([item]);select('position')}
    else addRow(item)
    proposal.current=item
 }
 const setHost=(tube:Mount['tube'])=>{
    const t=mountDefault(tube)
    if(bladeMount(tube)){
      if(blade)update({tube})
      else{
        update({...t,enabled:q.enabled,count:q.count,pitch:q.pitch,diameter:q.diameter,height:q.height,
          mockup:false,azimuth:0,load:'bottle',slide:0,rail:0,grams:0,contentsGrams:0})
        select('position')
      }
      return
    }
    update({tube,below:t.below,offset:t.offset,fromB:false,azimuth:0})
 }
 const setRef=(fromB:boolean)=>{
    if(q.fromB===fromB)return
    // Keep the physical group in place when changing end references.
    const tube=scene.s.tubes[q.tube]
    if(!tube)return
    const offset=tube.length-q.offset-(q.count-1)*q.pitch
    if(offset<0){v.say('Move the row inside the tube before changing ends.');return}
    update({fromB,offset})
 }
 const field=(key:keyof Mount,label:string,min:number,max:number,help?:string)=>
  <NumberBox v={q[key] as number} label={label} convert={v.prefs.unit} set={n=>update({[key]:n})} min={min} max={max} help={help}/>
 const tube=q&&scene.s.tubes[q.tube],names=q?mountEnds(q.tube):['',''],idx=Number(q?.fromB)
 const span=q&&tube?Math.max(1,Math.floor(tube.length-(q.count-1)*q.pitch)):1
 const drafts=rows.filter(m=>m.enabled&&m.mockup)
 const selected=!!q?.mockup&&q.enabled
 const only=selected&&!all
 const canInsert=only||(all&&drafts.length>0)
 const count=only?1:drafts.length
 const save=async(insert=false)=>{
   if(!current||saving||doc.setups?.locked||(insert&&!canInsert))return
   lock(true);explain('')
   try{
     const proposal=insert?await rpc<{patch:{mounts:Mount[]},added:number,reused:number}>('insert_bottle_bosses',{design,...only?{row:i+1}:{}}):undefined
     if(!await v.tryPatch(proposal?.patch??{mounts:rows},true,doc))return
     if(rows.some(m=>m.enabled&&bladeMount(m.tube)))v.layers({extras:true,fork:true})
     if((bottle||insert||rows.length>v.s.mounts.length)&&rows.some(m=>m.cargo&&m.enabled)){
       v.layers({extras:true,bottles:true})
       if(v.view!=='spatial'){v.setModel('bike');v.setView('side')}
     }
     v.dismiss()
     if(proposal)v.say(proposal.added+' bosses inserted'+(proposal.reused?' · '+proposal.reused+' matching rows reused':'')+'. Undo restores the previous layout.')
   }catch(e){explain(errorText(e))}
   finally{lock(false)}
 }
 const marker=scene.s.m
 const spacers=!!(blade&&plan?.spec.tube===q?.tube&&plan.marks.some(m=>(m.shim??0)>.01))
 const gap=plan?.gap,bad=plan?mountRisk(plan,scene.s,target):false
 const limit=railRange(q?.rail),locked=!!doc.setups?.locked
 const source=(key:'bradMount'|'bradBases'|'lezyneHV')=><button type="button" className="source" title={references[key].note} onClick={()=>rpc('openReference',{key}).catch(v.problem)}><ExternalLink size={12}/>{references[key].title}</button>
 const pump=q?.load==='pump'||q?.load==='pockethv'
 const pull=useRemoval(scene,current,i,q,target,extract=>update({extract}))
 return <ModalBox units wide cycleTab x={!saving} extra="mountDialog" title="Bottle & cargo layout" tag="Components · Cargo" foot={<>
   <span className="minor" aria-live="polite">{error|| (busy?'Checking positions…':locked?'Frame locked · trial edits are discarded':active+' active '+(active===1?'row':'rows')+(held?' · '+held+' on hold':'')+(conflicts?' · '+conflicts+' below gap':''))}</span>
   <div className="grow"/>
   <Button disabled={saving} onClick={v.dismiss}>{locked?'Done':'Cancel'}</Button>
   {!locked&&<Button icon={Check} kind={drafts.length?'':'primary'} onClick={()=>save()} disabled={!current||saving}>Apply layout</Button>}
   {!locked&&!!drafts.length&&<Button icon={Plus} kind="primary" onClick={()=>save(true)} disabled={!current||saving||!canInsert}>Insert Bottle Bosses</Button>}
 </>}>
 <div className="mountGrid">
  <div className="mountSetup">
   <div className="mountRow">
     {q&&<Select aria="Boss row" accent value={String(i)} set={k=>choose(+k)} options={rows.map((a,j)=>[String(j),mountTitle(a,j,scene.s.mounts[j])])}/>}
     {q&&<IconButton title="Delete boss row" icon={Trash2} onClick={remove}/>}
   </div>
   <div className="mountRow">
      <Button icon={Plus} onClick={()=>addRow(mountDefault(hosts.find(t=>!rows.some(a=>a.tube===t))??hosts[0]))} disabled={rows.length>=24}>Add row</Button>
      <Button icon={Plus} onClick={()=>addRow(bottleRows(rows,hosts).at(-1)!,true)} disabled={rows.length>=24}>Add bottle</Button>
   </div>
   {doc.design.forkBuild&&<Button icon={Plus} disabled={rows.length>=24} onClick={addBlade}>Add blade bosses</Button>}
   {q&&<>
     <Switch label="Use this row" value={q.enabled} set={enabled=>update({enabled})}/>
     <Select aria="Mount tube" value={q.tube} set={tube=>setHost(tube as Mount['tube'])} options={Array.from(new Set([...choices,q.tube])).map(t=>[t,tubeName(t)])}/>
     {blade?<><NumberBox label="Blade angle" v={q.azimuth??0} set={azimuth=>update({azimuth})} min={-90} max={90} unit="°"/>
       <small>0° points outboard. Positive angles turn forward, negative angles rearward.</small>
       {opposite>=0?<Button kind="subtle" icon={ArrowRight} onClick={()=>choose(opposite)}>View matching {paired==='fb'?'right':'left'} row</Button>:
        <Button icon={Copy} disabled={rows.length>=24} kind="subtle" onClick={()=>addRow({...q,tube:paired})}>Copy to {paired==='fb'?'right':'left'} blade</Button>}
     </>:<>
       <Segment label="Mount face" value={q.below?'below':'above'} onChange={t=>update({below:t==='below'})} options={q.tube.startsWith('x')?[['above',mountFaces(q,plan)[0]],['below',mountFaces(q,plan)[1]]]:q.tube==='st'?[['below','Forward'],['above','Rearward']]:[['above','Above tube'],['below','Below tube']]}/>
       <Button icon={Copy} disabled={rows.length>=24} kind="subtle" onClick={()=>addRow({...q,below:!q.below,mockup:q.cargo})}>Copy to opposite face</Button>
     </>}
     <Segment label="Fitting settings" value={tab} onChange={select} options={blade?[['position','Placement'],['stock','Boss']]:[['position','Placement'],['cargo',q.load&&q.load!=='bottle'?'Load':'Bottle'],['stock','Boss']]}/>
     {tab==='position'?<>
       <NumberBox label="Boss count" v={q.count} set={n=>update({count:Math.round(n)})} min={1} max={8} digits={0} unit=""/>
       {q.count>1&&field('pitch','Center spacing',1,1000)}
       <Select aria="Measure boss row from" inline label="From" value={q.fromB?'B':'A'} set={n=>setRef(n==='B')} options={[['A','A · '+names[0]],['B','B · '+names[1]]]}/>
       {field('offset','First center',0,10000,'Measured along the formed tube centerline. Switching ends keeps the row in place.')}
       {!blade&&<NumberBox label="Trial gap" min={0} max={500} v={target} set={seek} convert={v.prefs.unit} help="Requested gap for the position search. This does not change your design clearance setting."/>}
       {q.tube==='st'&&<Stat label="Post room left" n={marker.postMargin} warn={marker.postMargin<0}/>}
     </>:tab==='cargo'?<>
       {!q.mockup&&<Switch label="Bottle envelope" value={q.cargo} set={cargo=>update({cargo})} sub="Use these bosses for a bottle, pump or accessory."/>}
       {q.cargo&&<>
         <Select aria="Load type" value={q.load||'bottle'} set={load=>update(presetLoad(load))} options={loadTypes}/>
         {q.load==='brad'&&<Hint>Medium strap · 50–80 mm load diameter. Plate and strap add 42 g. Check your strap length and mounting slots.</Hint>}
         {q.load==='brad'&&source('bradMount')}
         {q.load==='pockethv'&&source('lezyneHV')}
         {pump&&<Hint>{q.load==='pockethv'?(Math.abs(q.width-30)<.001&&Math.abs(q.length-145)<.001?'Stock pump · 145 × 30 mm, 93 g.':'Custom pump size · enter the measured weight.'):'Generic frame pump · edit to the measured size.'} Check the clip position and full handle clearance.</Hint>}
         {(!q.load||q.load==='bottle')&&<Select aria="Bottle size" value={q.width===74&&[180,215,250].includes(q.length)?String(q.length):''} set={n=>{if(n)update({width:74,length:+n})}} options={[...q.width!==74||![180,215,250].includes(q.length)?[['','Custom dimensions'] as const]:[],['180','Short · 74 × 180 mm'],['215','Regular · 74 × 215 mm'],['250','Tall · 74 × 250 mm']]}/>}
         {field('width','Diameter',1,500)}
         {field('length',pump?'Pump length':'Overall height',1,2000)}
         {field('base','Bottom to boss',-500,1000,'From the load base to the first mounting point on the cage or carrier, measured toward the top.')}
         {field('lift','Cage lift',0,500,'Tube skin to load, including the boss. A B-RAD base adds another 6 mm.')}
         {field('extract','Slide out',0,1000,'Additional straight room beyond the cap for removal.')}
         <Select aria="Cap direction" value={q.reverse?'A':'B'} set={a=>update({reverse:a==='A'})} options={[['A','Top toward '+names[0]],['B','Top toward '+names[1]]]}/>
         <Select aria="Relocation base" label="Base" inline value={String(q.rail??0)} options={[['0','Direct mount'],['2','B-RAD 2 · 27 g'],['3','B-RAD 3 · 41 g'],['4','B-RAD 4 · 75 g']]} set={n=>{const lim=railRange(+n),slide=clamp(q.slide??0,-lim,lim);update({rail:+n,slide:n==='2'&&Math.abs(slide)<10?10:slide})}}/>
         {!!limit&&<>
           {source('bradBases')}
           <NumberBox label="Load shift" convert={v.prefs.unit} min={-limit} max={limit} v={q.slide??0} set={slide=>update({slide})} help="Moves only the load. Boss centers stay fixed."/>
           <Hint>{(q.slide??0)===0?'Centered':compact(Math.abs(q.slide!))+' '+u+' toward '+names[(q.slide??0)>0?1:0]}. Check slots and bolt access. Base outline is approximate.</Hint>
         </>}
         <NumberBox label={q.load==='brad'?'Payload':'Load weight'} v={q.grams??0} unit="g" min={0} max={100000} set={grams=>update({grams})} help="Counts after insertion. Includes what you enter plus any selected B-RAD hardware. Editing the stock pump size or weight replaces its 93 g estimate."/>
         {!pump&&<NumberBox label="Packed contents" v={q.contentsGrams??0} unit="g" min={0} max={100000} set={contentsGrams=>update({contentsGrams})} help="Optional additional mass for the Packed loadout. For bottles, enter the empty assembly above and the water here."/>}
         <Hint>{pump?'':'Weigh the empty carrier above and the contents separately. '}{!q.load||q.load==='bottle'||q.load==='keg'?'Use Check removal to test a straight pull.':'The dashed box includes removal space.'}</Hint>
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
   {reason&&<div role="alert" className="mountStatus alert">{reason}</div>}
   {!!drafts.length&&!locked&&<div className="mountDraft">
     <div><b>{!q?.enabled?'Row disabled':q.mockup?'Mock-up · no holes':'Installed boss row'}</b>
       <small>{canInsert?`Apply layout saves previews. Insert Bottle Bosses fits ${only?'row '+(i+1):count===1?'one active preview':'all '+count+' active previews'} and reuses matching bosses.`:'Choose an active mock-up or check All previews to insert bosses. Apply layout keeps previews separate.'}</small>
     </div>
     {(!selected||drafts.length>1)&&<label><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/> All previews</label>}
   </div>}
   <div className="mountViz">
    <MountFrame pull={pull} scene={scene} selected={i} pick={choose} move={(k,offset)=>update({offset},k)} close={close}/>
    <button className="mountZoom" onClick={()=>zoom(!close)}><ScanLine size={14}/>{close?(blade?'Whole blade':'Whole triangle'):'Focus row'}</button>
    <div className="mountStamp"><CircleDot size={14}/> {q?tubeName(q.tube)+' · '+face(q,plan):'No rows'}</div>
    {pull.button}
    <div className="mountFootnote">{pull.selected?'Straight pull':blade?'Drag bosses along the blade':'Drag a load along its tube'} · {u}</div>
   </div>
   {pull.controls}
   {q&&<>
    <div className="mountInfo">
      <div className="mountRow"><MoveHorizontal size={15}/><b>{names[idx]} → first center</b><div className="grow"/><strong>{compact(q.offset)} {u}</strong></div>
      <div className="mountBar">
       {trial?.ranges.map(([a,b])=><span key={a} style={{left:a/span*100+'%',width:Math.max((b-a)/span*100,.3)+'%'}}/>)}
       <input aria-label="Move boss row" type="range" min={0} max={span} value={Math.min(span,q.offset)} step={1} onChange={ev=>update({offset:+ev.target.value})}/>
      </div>
      <div className="mountRow"><small>{names[idx]}</small><div className="grow"/><small>{names[1-idx]}</small></div>
    </div>
    <div className={'mountStatus'+(bad&&q.enabled?' alert':'')}>
      <div>
        <b>{pull.selected?'Current layout · ':''}{!q.enabled?'Row disabled':plan?.holds.length?plan.holds[0]:q.tube==='st'&&!q.mockup&&marker.postMargin<0?'Seatpost short by '+fmt(-marker.postMargin)+' '+u:gap!=null?(gap<.01?'Contact with ':fmt(gap)+' '+u+' to ')+plan.nearest+(gap<target?' · target '+fmt(target)+' '+u:''):'Boss centers only'}</b>
        <small>{prop?'Teal ranges in '+u+' · '+trial!.ranges.map(([a,b])=>compact(a)+'–'+compact(b)).join(', '):blade?'No positions found. Check bends, end cuts and spacing.':'No positions found. Check cage lift, bottom offset and available post depth.'}</small>
      </div>
      {!q.enabled?<Button onClick={()=>update({enabled:true})}>Enable</Button>:prop&&Math.abs(q.offset-prop.offset)>.01&&<Button disabled={!current} onClick={()=>update({offset:prop.offset})}>Try {compact(prop.offset)} {u}</Button>}
    </div>
    <table className="table mountTable"><thead><tr><th>{q.mockup?'Proposed':'Boss'}</th><th>{blade?'A · Tip':'From A'}</th><th>{blade?'B · Crown':'From B'}</th><th>Wall</th>{blade&&<th>Spacer</th>}<th>Face</th></tr></thead>
     <tbody>{(plan?.proposed??plan?.marks)?.map((b,k)=><tr key={k}><td>{i+1}.{b.number}</td><td>{fmt(b.a,2)}</td><td>{fmt(b.b,2)}</td><td>{fmt(b.wall,2)}</td>{blade&&<td>{fmt(b.shim??0,2)}</td>}<td>{face(q,plan)}</td></tr>)}</tbody>
    </table>
    {blade?<>{spacers&&<Hint warning>Tapered blade. Spacers in {u} above equal-height bosses level this row. Check plate seating and bolt engagement.</Hint>}
      <small>Dimensions in {u} from the blade tip and crown along the formed centerline. Check clearance to the tire, rotor and brake hardware.</small></>:
      <small>Side view only. Check cage and bolt depth, steering, suspension motion and removal with the actual parts.</small>}
   </>}
  </div>
 </div></ModalBox>
}
