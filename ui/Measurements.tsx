import React,{useEffect,useMemo,useState} from 'react'
import {ClipboardPlus,Scale,Download} from 'lucide-react'
import {Button,Hint,Select,NumberBox,Segment} from './Controls'
import {useV} from './studio'
import {useSchedule} from './Bends'
import {pairedStock,profile,shopName,Schedule,Die,Patch,Doc} from './types'
import {bendOrder,dieInfo} from './shop'
import {savedDie} from './tooling'
import {compact,fmt,signed} from './math'
import {rpc,solveDesign,errorText,saveOutput} from './bridge'
import {Repeatability} from './Repeatability'
import {BendLog,Rig,ScaleLog,fitRig,fitGroup,lotOf,rigKey,retireBend,badSample,extent,today,uid,journal,correction,frameKey,inclusions} from './bench'

import {Field,Check,Tiles} from './BenchFields'
import {FinishHistory} from './FinishHistory'
import {finishLog,pairsFrom,scalesCsv} from './finishStudy'
export {Field,Check,Tiles}
function Retire({act,title}:{act:()=>void,title:string}){
 const [pending,ask]=useState(false)
 return pending?<div className="benchBtns"><button type="button" className="linkBtn benchBad" onClick={act}>Confirm retirement</button><button className="linkBtn" onClick={()=>ask(false)}>Keep</button></div>:<button type="button" className="linkBtn" aria-label={'Retire '+title} onClick={()=>ask(true)}>Retire</button>
}
const stageNames={metal:'Bare metal',finished:'Finished frame',complete:'Complete bike'}
export function ScaleLogView(){
 const v=useV(),book=journal(v.prefs),w=v.s.weights,frame=frameKey(v.doc)
 const [serial,setSerial]=useState(v.doc.name),[stage,choose]=useState<ScaleLog['stage']>('metal')
 const [date,day]=useState(today),[grams,weigh]=useState(0),[items,set]=useState<string[]>([]),[note,annotate]=useState('')
 const [all,showAll]=useState(false),[checked,accept]=useState(false)
 const [view,pick]=useState(v.sub==='desk-finishes'?'finishes':'serial'),[scale,device]=useState(''),[process,coat]=useState('')
 const rows=book.scale.filter(s=>all||s.serial===serial.trim())
 const log=useMemo(()=>finishLog(book.scale),[book.scale])
 const latest=log.find(({f})=>f.serial===serial.trim()&&f.frame===frame)
 const allowance=w.items.find(i=>i.key==='finish')?.grams??0
 const exportRows=async()=>{
   try{
    if(await saveOutput('Private scale history','csv',scalesCsv(rows)))v.say('Saved private scale history','ok')
   }catch(e){v.problem(e)}
 }
 const est=stage==='complete'?w.complete:stage==='finished'?w.calculatedFrame:w.calculatedFrame-(w.items.find(i=>i.key==='finish')?.grams??0)
 const record=()=>{
    if(!serial.trim()||!date||grams<=0)return
    const row:ScaleLog={serial:serial.trim(),date,grams,stage,key:uid(),bike:v.doc.name,revision:v.doc.revision,frame,items,note,estimate:est,scaleId:scale.trim()||undefined,
       process:stage==='finished'?process.trim()||undefined:undefined,allowance:stage==='finished'?allowance:undefined}
    v.pref({book:{...book,scale:[row,...book.scale]}})
    if(stage==='metal')choose('finished')
    weigh(0);annotate('');accept(false)
 }
 const retire=(key:string)=>{v.pref({book:{...book,scale:book.scale.map(r=>r.key===key?{...r,retired:today()}:r)}});accept(false)}
 const best=latest&&pairsFrom([latest])[0]
 return <div className="deskSplit">
   <aside className="deskRail">
    <h3>New weigh-in</h3>
    <Field label="Frame serial or shop ID" value={serial} set={s=>{setSerial(s);accept(false)}} length={200}/>
    <Field type="date" label="Weigh-in date" value={date} set={day}/>
    <Select label="On the scale" options={Object.entries(stageNames)} value={stage} set={n=>choose(n as ScaleLog['stage'])}/>
    <Field label="Scale ID" value={scale} set={device} length={100} placeholder="Optional · match both readings"/>
    {stage==='finished'&&<Field label="Finish process" value={process} set={coat} length={120} placeholder="e.g. Clear over powder"/>}
    <NumberBox label="Scale reading" unit="g" v={grams} digits={1} min={0} max={100000} set={weigh}/>
    <small>Current estimate · {fmt(est,1)} g {grams>0?' · '+signed(grams-est,1)+' g on the scale':''}</small>
    <hr/><h3>Included hardware</h3>
    <div className="benchOptions">{inclusions.map(k=><Check key={k} label={k} value={items.includes(k)} on={b=>set(b?[...items,k]:items.filter(a=>a!==k))}/>)}</div>
    <Field label="Scale or setup notes" value={note} set={annotate} length={300}/>
    <Button icon={ClipboardPlus} kind="primary" disabled={!date||!serial.trim()||grams<=0} onClick={record}>Record weight</Button>
    <small>Logging a reading leaves the drawing unchanged. Use the same serial and the same checklist before and after paint.</small>
   </aside>
   <div className="deskMain" key={view}>
    <div className="benchHead">
      <Segment label="Scale view" value={view} onChange={pick} options={[[ 'serial','Weigh-ins'],['finishes','Compare finishes']]}/>
      {view==='serial'&&<Button icon={Download} disabled={!rows.length} onClick={exportRows}>Scale CSV</Button>}
    </div>
    {view==='finishes'?<FinishHistory history={log} frame={frame} allowance={allowance}/>:<>
    <section className="benchCard">
      <div className="benchHead"><h3>Finish allowance</h3><Button icon={Scale} onClick={()=>v.setModal('weights')}>Weight breakdown</Button></div>
      <Tiles cells={[[w.weighedFrame?'Frame on scale':'Frame estimate',fmt(w.frame,1)+' g'],['Complete estimate',fmt(w.complete,1)+' g'],['Finish on drawing',fmt(w.items.find(i=>i.key==='finish')?.grams??0,1)+' g'],['Matched finish',best?fmt(best.diff,1)+' g':'—']]}/>
      {best?<><p>{best.a.date} · {fmt(best.a.grams,1)} g bare → {best.f.date} · {fmt(best.f.grams,1)} g finished. {best.f.process&&best.f.process+' · '}{best.f.scaleId||'No scale ID'}. Included hardware · {best.f.items.join(', ')||'None listed'}.</p>
       <Check value={checked} on={accept} label="I confirmed the same frame, hardware and scale conditions."/>
       <div className="benchBtns"><Button disabled={!checked||w.weighedFrame} onClick={()=>v.patch({weights:{finish:best.diff}},true,v.doc)}>Apply finish allowance</Button>
        <Button disabled={!checked} onClick={()=>v.patch({weights:{frame:best.f.grams}},true,v.doc)}>Use finished total</Button></div>
      </>:<Hint warning={!!latest}>{latest?.issue} Match bare and finished readings on this design, with the same serial, scale and hardware. The finished reading must be at least the bare weight. Complete bikes are recorded separately.</Hint>}
      {w.weighedFrame&&<Hint>Whole frame weight replaces individual items including finish. <button type="button" className="linkBtn" onClick={()=>v.patch({weights:{frame:null}},true,v.doc)}>Return to estimate</button></Hint>}
    </section>
    <section className="benchCard">
     <div className="benchHead"><h3>Scale history · {rows.length}</h3><Check label="Show all frames" value={all} on={showAll}/></div>
     {rows.length?<div className="benchRows"><table className="benchTable"><thead><tr><th>Frame / date</th><th>Stage</th><th>Estimate</th><th>Actual</th><th>Difference</th><th/></tr></thead>
     <tbody>{rows.map(r=><tr key={r.key} data-retired={!!r.retired}><td><b>{r.serial}</b> · {r.revision}<small>{r.date} · {r.items.join(', ')||'No hardware listed'}{r.frame!==frame?' · Other design':''}</small><small>{[r.scaleId,r.process,r.note].filter(Boolean).join(' · ')}</small></td>
      <td>{stageNames[r.stage]}</td><td>{fmt(r.estimate,1)} g</td><td>{fmt(r.grams,1)} g</td><td>{signed(r.grams-r.estimate,1)} g</td>
      <td>{r.retired?'Retired '+r.retired:<Retire act={()=>retire(r.key)} title={r.serial+' '+stageNames[r.stage]}/>}</td></tr>)}</tbody></table></div>:
      <p>Record the first weight for this serial to start its history. Only a matched pair can set the finish allowance.</p>}
      <p>Retiring a reading excludes it from future comparisons. Existing drawings and frozen records keep their values.</p>
    </section></>}
   </div>
 </div>
}
import {sectionAt} from './sections'
type Setup={rig:Rig,id:string,at:number}
const round=(n:number)=>Number(n.toFixed(3))
function selection(v:ReturnType<typeof useV>,id:string,idx:number,sc?:Schedule,die?:Die):Setup{
 const {prefs,doc,s}=v,shop=prefs.shop,t=profile(doc.design,id),bend=s.tubes[id]?.bends[idx]
 const pos=bend?bend.run+bend.arc/2:0
 const q=s.tubes[id]?sectionAt(s.tubes[id],pos):t
 const height=round(q.h),width=round(q.w)
 const stock=s.tubes[id]?.stock_plan
 const wall=!stock?t.wall:pos<stock.zone_a?t.wa:pos>s.tubes[id].length-stock.zone_b?t.wb:t.wall
 const form=die??shop.dies.find(d=>d.id===s.tubes[id]?.forkDies?.[idx])??savedDie(shop,id,idx)??shop.dies.find(d=>!d.window&&d.radius===bend?.radius)??shop.dies.find(d=>!d.window)
 const row=sc?.rows?.find(r=>r.index===idx)
 return {id,at:idx,rig:{machine:'Cobra TOOB Bender',die:form?.id??'',groove:'Ø'+compact(form?.diameter||height,3),
   nominal:form?.radius??bend?.radius??115,material:t.material,height,width,wall,clock:shop.dieClock,
   plane:round(row?.blankClock??0)%360,from:shop.schedule.reverse?'B':'A'}}
}
type Trial={token:string,error?:string,patch?:Patch,checks?:string[],turn?:number,mark?:number,pointer?:number,
    set?:number,before?:number,after?:number,blank?:number,change?:number}
function useOffcutPreview(id:string,at:number,die?:Die){
 const v=useV(),{doc,prefs,s}=v,shop=prefs.shop
 const token=JSON.stringify([id,at,die,shop.schedule,shop.dieClock,v.version])
 const [preview,save]=useState<Trial>()
 useEffect(()=>{
   if(!die)return
   let active=true
   const check=async()=>{
     const t=profile(doc.design,id),fork=id.startsWith('fb')?doc.design.forkBuild:undefined
     const b=fork?s.tubes[id]?.bends[at]:bendOrder(t)[at]
     if(!b)throw Error('Add a bend to the drawing to check a profile.')
     const key=id.endsWith('L')&&pairedStock(id,v.g.asymmetric)?id.slice(0,-1):id
     const patch:Patch=fork?{forkBuild:fork.lower&&at===0?{bendDie:die.id,bendRadius:die.radius}:{shoulderDie:die.id,radius:die.radius}}:
       {tubes:{[key]:{bends:t.bends.map(e=>e===b?{...b,die:die.id,radius:die.radius}:e)}}}
     const changed=await rpc<Doc>('update',{doc,patch})
     const [trial,runs]=await Promise.all([solveDesign(changed),rpc<Record<string,Schedule>>('schedules',{design:changed.design,options:shop.schedule})])
     const sc=runs[id],row=sc?.rows?.find(r=>r.index===at)
     if(!row)throw Error(sc?.error||'The bend no longer fits. Check the measured centerline radius.')
     const m=trial.tubes[id],tool=dieInfo({...shop,dies:[...shop.dies,die]},profile(changed.design,id),row,m,sc)
     const checks=trial.issues.filter(i=>i.level==='error'&&(!s.issues.some(orig=>orig.text===i.text&&orig.area===i.area)||i.area===id)).map(i=>i.text)
     if(!m.form_ok||!m.pattern_ok||sc.provisional)checks.push('Bend or cut geometry remains on hold.')
     if(pairedStock(id,v.g.asymmetric)){
        const other=id.endsWith('L')?key:id+'L',mirror=trial.tubes[other]
        if(!mirror?.form_ok||!mirror.pattern_ok)checks.push('The matching tube is held.')
     }
     if(active)save({token,error:tool.warn||undefined,patch,turn:row.turn,set:tool.adjusted,mark:row.mark,pointer:tool.pointer,
        before:b.radius,after:die.radius,checks,blank:m.blank,change:m.blank-s.tubes[id].blank})
   }
   check().catch(e=>{if(active)save({token,error:errorText(e)})})
   return()=>{active=false}
 },[doc,token])
 return preview?.token===token?preview:undefined
}
const emptyReading=()=>({date:today(),loaded:0,released:0,radius:0,pointer:0,lead:0,method:'Digital gauge and chord / rise',lot:'',note:'',check:false})
export function Offcuts(){
 const v=useV(),{prefs,doc,s}=v,shop=prefs.shop,book=journal(prefs),runs=useSchedule()
 const dies=shop.dies.filter(d=>!d.window)
 const ids=['cs','csL','ss','ssL','dt','tt','st','brace',...Object.keys(s.tubes).filter(id=>/^x[1-8]$/.test(id)),'fb','fbL'].filter(id=>s.tubes[id]?.bends.length)
 const [initial,select]=useState(()=>selection(v,ids.includes(v.stay)?v.stay:ids[0]||'cs',0))
 const {id,at,rig}=initial
 const [filled,init]=useState(false),[all,showAll]=useState(false)
 const [agreed,agree]=useState(false),[defaultOn,setDefault]=useState(false)
 const [fields,set]=useState(emptyReading)
 const [page,tab]=useState<'log'|'repeat'>(v.sub==='desk-repeats'?'repeat':'log')
 const [key,assign]=useState(uid)
 const update=(p:Partial<Rig>)=>{select({...initial,rig:{...rig,...p}});agree(false);init(true)}
 const load=(id:string,n:number)=>{select(selection(v,id,n,runs[id]));init(true);agree(false)}
 useEffect(()=>{if(!filled&&runs[id])load(id,at)},[runs[id],id,at,filled])
 const die=dies.find(d=>d.id===rig.die)
 const related=useMemo(()=>{const key=rigKey(rig);return book.bends.filter(r=>rigKey(r)===key)},[book.bends,rig])
 const same=useMemo(()=>{const key=fitGroup(fields);return related.filter(r=>fitGroup(r)===key)},[related,fields.method,fields.lot])
 const rows=all?book.bends:related
 const fit=useMemo(()=>fitRig(same,rig),[same,rig])
 const candidate=die&&fit&&!fit.error?correction(die,rig,fit,key):undefined
 const preview=useOffcutPreview(id,at,candidate)
 const row:BendLog={...rig,...fields,key:'',recorded:''}
 const invalid=badSample(row)||(!die?'Choose a saved die.':die.diameter&&Math.abs(die.diameter-rig.height)>.02&&Math.abs(die.diameter-rig.width)>.02?'Groove OD differs from both stock dimensions. Check this die.':'')
 const linked=pairedStock(id,v.g.asymmetric)
 const missing=!preview?.patch||!!preview.error||!!preview.checks?.length
 const record=()=>{
   if(invalid)return
   v.pref({book:{...book,bends:[{...row,lot:lotOf(row)||undefined,method:row.method.trim(),key:uid(),recorded:new Date().toISOString()},...book.bends]}})
   set({...fields,note:'',loaded:0,released:0,radius:0,check:false});agree(false)
 }
 const adopted=!!fit?.test&&book.calibrations.some(c=>c.samples.includes(fit.test!.key))
 const canSave=!!(fit?.test&&candidate&&die&&!adopted&&agreed&&!fit.error)
 const adopt=(apply:boolean)=>{
   if(!canSave||!fit?.test||!candidate||!die||apply&&missing)return
   const target=id.replace(/L$/,'')+(at?String(at+1):'')
   const prior=savedDie(shop,id,at)??die
   const log={key:uid(),date:today(),prior,profile:candidate,at:target,samples:[...fit.training,fit.test].map(t=>t.key)}
   const chosen=defaultOn&&!missing?{...shop.chosen,[target]:key}:shop.chosen
   v.pref({book:{...book,calibrations:[log,...book.calibrations]},shop:{...shop,chosen,dies:[candidate,...shop.dies]}})
   if(apply&&preview?.patch)v.patch(preview.patch,true,doc)
   agree(false);assign(uid());v.say('Saved a new measured profile. Earlier settings remain in the log.','ok')
 }
 const field=(p:Partial<typeof fields>)=>{
   if(p.lot!==undefined||p.method!==undefined)agree(false)
   set(o=>({...o,...p}))
 }
 const recall=(s:BendLog,repeat=false)=>{
   const {machine,die,groove,nominal,material,height,width,wall,from,plane,clock}=s
   update({machine,die,groove,nominal,material,height,width,wall,from,plane,clock})
   set({...emptyReading(),lot:lotOf(s),method:s.method,...repeat?{loaded:s.loaded,pointer:s.pointer}:{}})
   showAll(false);tab('log')
   document.querySelector('.deskRail input[aria-label="Loaded angle"]')?.scrollIntoView({block:'center'})
 }
 const radiusRange=fit?extent(fit.training.map(r=>r.radius)):null
 const test=fit?.test,pred=fit?.prediction
 const stage=rows.length?'Matching observations':'Start with two offcuts'
 if(!dies.length)return <div className="deskMain"><Hint>Add a nominal form or custom die under Bending dies to record measurements.</Hint></div>
 return <div className="deskSplit">
   <aside className="deskRail">
    <h3>Offcut setup</h3>
    {ids.length>0&&<Select label="Preview bend" value={id+':'+at} set={k=>load(k.split(':')[0],+k.split(':')[1])} options={ids.flatMap(id=>s.tubes[id].bends.map((b,i)=>[id+':'+i,shopName(id)+' · '+(i+1)+' · '+compact(b.turn)+'°'] as const))}/>}
    <Field label="Machine" value={rig.machine} set={machine=>update({machine})}/>
    <Select label="Nominal die" value={rig.die} options={dies.map(d=>[d.id,d.name] as const)} set={id=>{const d=dies.find(t=>t.id===id)!;update({die:id,nominal:d.radius,groove:'Ø'+compact(d.diameter||rig.height,3)})}}/>
    <Field label="Groove / tooling ID" value={rig.groove} set={groove=>update({groove})}/>
    <div className="benchHead"><small>R{compact(rig.nominal,4)} nominal · mm</small>{ids.length>0&&<button className="linkBtn" onClick={()=>load(id,at)}>Use drawing setup</button>}</div>
    <Select inline label="Material" value={rig.material} options={[...new Set(['Steel','Stainless','Titanium','Aluminium','Carbon','Custom',rig.material])]} set={material=>update({material})}/>
    <NumberBox label="OD / height" v={rig.height} min={.01} max={300} digits={3} set={height=>update({height,...rig.width===rig.height?{width:height}:{}})}/>
    <NumberBox label="Section width" v={rig.width} min={.01} max={300} digits={3} set={width=>update({width})}/>
    <NumberBox label="Wall" v={rig.wall} min={.001} max={30} digits={3} set={wall=>update({wall})}/>
    <Select inline label="Feed from" value={rig.from} options={['A','B']} set={k=>update({from:k as Rig['from']})}/>
    <Select inline label="Die clock" value={String(rig.clock)} options={[0,90,180,270].map((n,i)=>[String(n),[12,3,6,9][i]+' o’clock'] as const)} set={n=>update({clock:+n})}/>
    <NumberBox label="Bend plane on blank" unit="°" v={rig.plane} min={0} max={360} digits={3} set={plane=>update({plane:plane%360})}/>
    <small>Clockwise from the single stripe looking into the feed end. Dimensions are sampled at the bend center. A changing section may prevent a match across the arc.</small>
    <hr/><h3>Measurement</h3>
    <Field label="Test date" type="date" value={fields.date} set={date=>field({date})}/>
    <Segment label="Purpose" value={fields.check?'check':'fit'} onChange={p=>field({check:p==='check'})} options={[[ 'fit','Fit correction'],['check','Fresh check']]}/>
    <NumberBox label="Loaded angle" unit="°" min={0} max={179.999} v={fields.loaded} set={loaded=>field({loaded})}/>
    <NumberBox label="Released angle" unit="°" min={0} max={179.999} v={fields.released} set={released=>field({released})}/>
    <NumberBox label="Released CLR" min={0} max={20000} digits={3} v={fields.radius} set={radius=>field({radius})}/>
    <NumberBox label="Pointer mark" min={0} max={10000} v={fields.pointer} set={pointer=>field({pointer})}/>
    <NumberBox label="Measured lead" min={0} max={10000} v={fields.lead} set={lead=>field({lead})}/>
    <small>Measure both distances from the same end. The lead runs to the start tangent. Equal readings give no pointer correction.</small>
    <Field label="Measurement method" value={fields.method} set={method=>field({method})}/>
    <Field label="Stock lot" value={fields.lot} set={lot=>field({lot})} length={120} placeholder="Optional · e.g. Heat 716"/>
    <Field label="Offcut notes" value={fields.note} set={note=>field({note})} length={300}/>
    {invalid&&<small>{invalid}</small>}
    <Button kind="primary" icon={ClipboardPlus} disabled={!!invalid} onClick={record}>Record offcut</Button>
   </aside>
   <div className="deskMain" key={page}>
    <div className="benchHead"><Segment label="Offcut view" value={page} onChange={tab} options={[[ 'log','Correction & log'],['repeat','Repeatability']]}/>
      <small>{lotOf(fields)?'Lot '+lotOf(fields):'No lot recorded'} · {same.filter(s=>!s.retired).length} matching {same.filter(s=>!s.retired).length===1?'reading':'readings'}</small>
    </div>
    {page==='repeat'?<Repeatability rig={rig} die={die?.name||'Nominal form'} log={book.bends} recall={s=>recall(s,true)}/>:<>
    <section className="benchCard">
     <div className="benchHead"><h3>{die?.name||'Nominal form'} · {rig.groove}</h3><small>{rig.machine} · {rig.material} · from {rig.from} · {compact(rig.plane,3)}°</small></div>
     <Tiles cells={[
       ['Fit readings',same.filter(s=>!s.retired&&!s.check).length,'Same setup, lot & method'],
       ['Released range',fit?compact(fit.low)+'–'+compact(fit.high)+'°':'—',fit?'Loaded residual ≤ '+compact(fit.max,3)+'°':'Two readings needed'],
       ['Released CLR',fit?compact(fit.radius,3)+' mm':'—',radiusRange?radiusRange.map(n=>compact(n,3)).join('–')+' mm':'Nominal R'+compact(rig.nominal)],
       ['Pointer change',fit?signed(fit.adjust,2)+' mm':'—','Mark minus lead']
     ]}/>
     {same.length<related.length&&<Hint>{related.length-same.length} observations on this tooling have another lot or measurement method. Recall a row below to open that group.</Hint>}
     {fit?<>{fit.error?<Hint warning>{fit.error}</Hint>:<>
      <p>Set angle = released angle × {compact(1+fit.percent/100,6)} {fit.comp<0?'−':'+'} {compact(Math.abs(fit.comp),4)}°. {fit.high-fit.low<1?'The readings are close together, so only an offset is fitted.':'Least squares within this lot and method.'}</p>
      <div className="benchHead"><h3>Fresh offcut check</h3><button className="linkBtn" onClick={()=>{field({check:true});document.querySelector('.deskRail input[aria-label="Loaded angle"]')?.scrollIntoView({block:'center'})}}>Add check reading</button></div>
      {test&&pred?<><div className="benchRows"><table className="benchTable"><thead><tr><th>{test.date} · held out of fit</th><th>Predicted</th><th>Measured</th><th>Difference</th></tr></thead><tbody>
       {([['Released angle',pred.turn,test.released,'°'],['Lead',pred.lead,test.lead,' mm'],['Radius',pred.radius,test.radius,' mm']] as const).map(([n,p,a,u])=><tr key={n}><td>{n}</td><td>{fmt(p,2)+u}</td><td>{fmt(a,2)+u}</td><td>{signed(a-p,2)+u}</td></tr>)}
      </tbody></table></div><small>Loaded to {compact(test.loaded)}° · pointer {compact(test.pointer)} mm. Confirm the deviations on your own setup before adopting.</small></>:
      <Hint>Check a fresh offcut from this lot after the latest fit reading. Use the same method, orientation and a released angle inside the tested range.</Hint>}
      </>}</>:<Hint>Record at least two loaded and released readings for this setup. A separate check reading tests the result. Old entries stay with their original stock.</Hint>}
    </section>
    {candidate&&fit&&<section className="benchCard">
      <div className="benchHead"><h3>Drawing preview · {shopName(id)} · bend {at+1}</h3><small>{linked?'Linked pair · opposite clock checked separately':'One tube'}</small></div>
      {preview?.error?<Hint warning>{preview.error}. This profile cannot supply machine settings for that bend.</Hint>:preview?.patch?<>
       <Tiles cells={[[ 'Design radius',compact(preview.before!)+' → '+compact(preview.after!,3)+' mm'],['Set angle',fmt(preview.set!,2)+'°','For '+compact(preview.turn!)+'° released'],['Pointer',fmt(preview.pointer!,2)+' mm','Design mark '+fmt(preview.mark!,2)],['Length change',signed(preview.change!,2)+' mm','On this tube']]}/>
       {preview.checks?.map((c,i)=><p className="benchBad" key={i}>{c}</p>)}
      </>:<p>Checking the drawing…</p>}
      {adopted?<p className="benchGood">This check was used for a saved profile. Add another check to create a new version.</p>:<>
       <Check label="I compared the independent check with the prediction." value={agreed} disabled={!test} on={agree}/>
       <Check label="Make this the default for this bend number and tube family" value={!missing&&defaultOn} disabled={missing} on={setDefault}/>
       <div className="benchBtns"><Button disabled={!canSave} onClick={()=>adopt(false)}>Save measured profile</Button><Button kind="primary" disabled={!canSave||missing} onClick={()=>adopt(true)}>Save and link bend</Button></div>
       <small>Saving creates a separate die version. Linking also changes the drawing and can be undone. A different stock, feed end, clock, plane or out-of-range angle suppresses the correction. Recheck both sides.</small>
      </>}
    </section>}
    <section className="benchCard">
     <div className="benchHead"><h3>{all?'All observations':stage} · {rows.length}</h3><Check label="All setups" value={all} on={showAll}/></div>
     {rows.length>0?<div className="benchRows"><table className="benchTable"><thead><tr><th>Test / setup</th><th>Loaded</th><th>Released</th><th>CLR</th><th>Mark → lead</th><th/></tr></thead><tbody>
      {rows.map(s=><tr key={s.key} data-retired={!!s.retired}>
       <td><b>{s.date} · {s.check?'Check':'Fit'}</b><small>{s.machine} · {s.groove} · R{compact(s.nominal,4)} · {s.material} {s.height} × {s.width} × {s.wall} · {s.from} · {s.plane}°</small>
        <small>{lotOf(s)?'Lot '+lotOf(s)+' · ':''}{s.method}{s.note?' · '+s.note:''}</small>
        {(all||fitGroup(s)!==fitGroup(fields))&&<button className="linkBtn" onClick={()=>recall(s)}>Recall setup</button>}
       </td><td>{compact(s.loaded)}°</td><td>{compact(s.released)}°</td><td>{compact(s.radius,3)}</td><td>{compact(s.pointer)} → {compact(s.lead)}</td>
       <td>{s.retired?'Retired '+s.retired:<Retire act={()=>{v.pref(retireBend(prefs,s.key));agree(false)}} title={'offcut '+s.loaded+'°'}/>}</td>
      </tr>)}
     </tbody></table></div>:<p>Enter your offcut readings in the left pane. Choose All setups to recover a different die, groove or orientation.</p>}
     {!!rows.length&&<small>Retirement disables any current profiles based on that observation. Earlier job records keep their settings.</small>}
     {!!book.calibrations.length&&<details><summary>Profile history · {book.calibrations.length}</summary>{book.calibrations.map(c=><p key={c.key}>{c.date} · {c.at} · {c.prior.name} → {c.profile.name} · R{compact(c.profile.radius,3)} · {c.samples.length} readings</p>)}</details>}
    </section></>}
   </div>
 </div>
}
