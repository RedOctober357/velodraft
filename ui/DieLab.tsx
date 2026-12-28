import React,{useState} from 'react'
import {Check,Plus,CopyPlus,Trash2,Star,CheckCircle2,LibraryBig,ChevronRight,Radius,Settings2} from 'lucide-react'
import {Die,DieReading,Shop,shopName,tubeLabel,makerDie,pairedStock,profile,activeIds,shortName,Unit} from './types'
import {IconButton,Button,NumberBox,Select,Segment,Hint,Switch,ModalBox} from './Controls'
import {compact,compactU,fmt,fmtU,parseField,parseLength,signed,clamp,pt,linePath} from './math'
import {cobra,grooves,cobraDie,fitCalibration,radiusFromArc,defaultKeys,savedDie} from './tooling'
import {bendOrder} from './shop'
import {useV} from './studio'
type View='Details'|'Calibrate'|'Measure'|'Defaults'|'Cobra'|'Bike'
type Update=(patch:Partial<Die>)=>void
const unique=()=>globalThis.crypto?.randomUUID?.()||'shop-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)
function CobraRack({add}:{add:(items:Die[])=>void}){
 const [form,pick]=useState(0),[sizes,select]=useState<string[]>([]),[system,change]=useState('nominal')
 const names=grooves.slice(0,cobra[form].count),{unit:u,digits}=useV().prefs
 const exact=system==='inch'
 const list=sizes.map(a=>{
  const [i,j]=a.split('/').map(Number)
  const q=cobraDie(i,j,exact)
  return makerDie(q.name,q.radius,q.diameter,unique())
 })
 return <div className="formstack">
  <div className="flexrow"><h3>Cobra TOOB Bender</h3><span className="grow"/><Segment label="Cobra dimensions" value={system} onChange={change} options={[[ 'nominal','Nominal mm'],['inch','Exact inch conversion']]}/></div>
  <p>Select your grooves across any of the three forms. You can fine-tune measured dimensions after adding them.</p>
  <div className="dieForms">{cobra.map((f,i)=><button key={i} aria-pressed={i===form} onClick={()=>pick(i)}>
    <Radius size={19}/><b>{f.inch}″</b><span>R{compactU(cobraDie(i,0,exact).radius,u,digits)} {u}</span>
    {sizes.some(a=>a[0]===String(i))&&<CheckCircle2 size={15}/>}
  </button>)}</div>
  <div className="subcap">Groove diameter</div>
  <div className="groovePick">{names.map((a,j)=>{
    const key=form+'/'+j,active=sizes.includes(key)
    return <button key={j} aria-pressed={active} onClick={()=>select(active?sizes.filter(t=>t!==key):sizes.concat(key))}>
     <span>{a[0]?a[0]+'″':'Metric'}</span><b>{compactU(cobraDie(form,j,exact).diameter,u,digits)} {u}</b>{active&&<Check size={13}/>}
    </button>
  })}</div>
  <small>Cobra lists 4.5″ / 115 mm, 6.75″ / 170 mm and 9″ / 230 mm. Measure the released centerline on sample tubing. The first four groove sizes are listed as side-by-side pairs.</small>
  <div className="flexrow"><Button kind="primary" disabled={!list.length} icon={Plus} onClick={()=>add(list)}>Add selected ({list.length})</Button>
  <Button kind="quiet" disabled={!list.length} onClick={()=>select([])}>Clear</Button></div>
 </div>
}
function Entry({label,v,set,unit='°',hint,editing}:{label:string,v:string,set:(v:string)=>void,unit?:string,hint:string,editing?:(v:boolean)=>void}){
 return <label className="fieldLabel">{label}<div className="trialNum"><input aria-label={label} className="field" inputMode="decimal" placeholder={hint} value={v} onFocus={()=>editing?.(true)} onBlur={()=>editing?.(false)} onChange={e=>set(e.target.value)}/><span>{unit}</span></div></label>
}
const asText=(n?:number)=>n!=null?String(n):''
// These trial fields are allowed to be blank and update their preview as
// the user types. Keep the entered text and unit separate from the rounded display.
function useLengthReading(initial?:number){
 const {unit,digits}=useV().prefs,[active,editing]=useState(false)
 const [raw,edit]=useState<{text:string,unit:Unit}>({text:asText(initial),unit:'mm'})
 const value=parseLength(raw.text,raw.unit)
 const v=(active&&raw.unit===unit)||!Number.isFinite(value)?raw.text:compactU(value,unit,digits)
 return {value,field:{v,unit,editing,set:(text:string)=>edit({text,unit})}}
}
function Offcuts({d,update,view}:{d:Die,update:Update,view:(v:View)=>void}){
 const {unit:u,digits}=useV().prefs
 const [count,number]=useState(d.test?.second?'2':'1')
 const [usePointer,measure]=useState(!!d.test?.pointer)
 const [seq,edit]=useState([d.test?.first,d.test?.second].flatMap(q=>[asText(q?.set),asText(q?.measured)]))
 const setting=useLengthReading(d.test?.pointer?.set),start=useLengthReading(d.test?.pointer?.measured)
 const [target,test]=useState(10)
 const entry=(i:number,label:string,hint:string)=><Entry label={label} v={seq[i]} set={n=>edit(old=>old.map((x,k)=>k===i?n:x))} hint={hint}/>
 const trial=(i:number):DieReading=>({set:parseField(seq[i]),measured:parseField(seq[i+1])})
 const first=trial(0),second=count==='2'?trial(2):undefined,pointer=usePointer?{set:setting.value,measured:start.value}:undefined
 const p=fitCalibration(first,second,pointer,u,digits)
 const offset=p.adjust??d.adjust
 const apply=()=>{
   if(p.error)return
   update({percent:p.percent,comp:p.comp,adjust:p.adjust??d.adjust,test:{first,second,pointer}})
   view('Details')
 }
 const predict=target*(1+p.percent/100)+p.comp
 const extrapolate=p.limits&&(target<p.limits[0]||target>p.limits[1])
 return <div className="formstack">
  <div className="flexrow"><h3>Learn from offcuts</h3><span className="grow"/><Segment label="Trial count" value={count} onChange={number} options={[[ '1','One bend'],['2','Two bends']]}/></div>
  <p>Use matching stock and the same die. Enter the actual scale reading under load and the change in direction after release. A straight tube is 0°.</p>
  <div className="trialAngle"><span>01</span>{entry(0,'Scale 1','e.g. 12')}{entry(1,'Released 1','e.g. 10')}</div>
  {second&&<div className="trialAngle"><span>02</span>{entry(2,'Scale 2','e.g. 23')}{entry(3,'Released 2','e.g. 20')}</div>}
  <Switch label="Include a pointer check" value={usePointer} set={measure}/>
  {usePointer&&<><div className="trialAngle"><span>→</span>
    <Entry label="Pointer setting" {...setting.field} hint={u==='mm'?'e.g. 100':'e.g. 4'}/>
    <Entry label="Actual bend start" {...start.field} hint={u==='mm'?'e.g. 103':'e.g. 4.125'}/></div>
   <small>Measure both from the same edge of the blank.</small></>}
  <div className="dieFit">
   <div className="flexrow"><h3>{second?'Fitted line':'Constant springback'}</h3><span className="grow"/>
    <NumberBox label="Trial target" v={target} min={0} max={170} set={test} unit="°"/>
   </div>
   {p.error?<p>{p.error}</p>:<>
   <div className="diePredictions">{[['Springback',signed(p.comp,3)+'°'],['Gain',signed(p.percent,3)+'%'],['Pointer',(offset>0?'+':'')+fmtU(offset,u,digits)+' '+u],['Set scale',fmt(predict,2)+'°']].map(([a,b])=><div key={a}><span>{a}</span><b>{b}</b></div>)}</div>
   <small>{extrapolate?'The trial target falls outside these readings. ':''}Set angle = finished angle × {compact(1+p.percent/100,6)} {p.comp<0?'−':'+'} {compact(Math.abs(p.comp),5)}°. Confirm on a fresh sample.</small>
   </>}
  </div>
  <div className="flexrow"><Button icon={Check} kind="subtle" onClick={apply} disabled={!!p.error}>Apply to this die</Button><span className="grow"/><small>Updates the die when saved.</small></div>
 </div>
}
function RadiusTool({d,update,view}:{d:Die,update:Update,view:(v:View)=>void}){
 const {unit:u,digits}=useV().prefs,chord=useLengthReading(),rise=useLengthReading()
 const [face,pick]=useState('center')
 const [od,diameter]=useState(d.diameter)
 const c=chord.value,s=rise.value
 const result=radiusFromArc(c,s,face,od)
 const h=result?clamp(320*s/c,8,112):58
 const R=160*160/(2*h)+h/2
 const arc=Array.from({length:101},(_,i)=>{const x=i*3.2-160;return pt(245+x,152-h+R-Math.sqrt(Math.max(0,R*R-x*x)))})
 return <div className="formstack">
  <div className="flexrow"><h3>Measure a released radius</h3><span className="grow"/><Segment label="Measurement surface" value={face} onChange={pick} options={[[ 'center','Centerline'],['inside','Inside'],['outside','Outside']]}/></div>
  <p>Pick two points on one circular arc. Measure the straight chord between them and the gap at its midpoint. Keep both readings on the same surface, clear of the tangents.</p>
  <svg className="arcDiagram" viewBox={`0 ${Math.max(0,103-h)} 490 ${199-Math.max(0,103-h)}`} aria-label="Chord and rise on the same arc">
    <path d={linePath(arc)} fill="none" stroke="#B5CBE7" strokeWidth={14} strokeLinecap="round"/>
    <path d={linePath(arc)} fill="none" stroke="#1863C7" strokeWidth={2} strokeDasharray="8 4"/>
    <path d="M85 152 H405 M85 146V177 M405 146V177 M85 172 H405" fill="none" stroke="#254161" strokeWidth="1.6"/>
    <circle cx="85" cy="152" r="4" fill="#173A69"/><circle cx="405" cy="152" r="4" fill="#173A69"/>
    <text x="245" y="191" fontSize={12} textAnchor="middle" fontWeight="600" fill="#254161">Chord</text>
    <path d={`M245 152 V${152-h}m-6 0h12m0 ${h}h-12`} stroke="#BE5F13" strokeWidth="2" fill="none"/>
    <text x="254" y={144-h} fontSize="12" fontWeight="600" fill="#92491B">Rise</text>
  </svg>
  <div className="trialAngle arc"><Entry {...chord.field} label="Chord" hint={u==='mm'?'e.g. 80':'e.g. 3'}/><Entry {...rise.field} label="Rise of arc" hint={u==='mm'?'e.g. 7.2':'e.g. 0.25'}/>
    {face!=='center'&&<NumberBox label="Measured OD" v={od} set={diameter} min={0}/>}
  </div>
  <div className="radiusResult"><span>Centerline radius</span><strong>{result?fmtU(result,u,digits)+' '+u:'—'}</strong><span className="grow"/>
    <Button icon={Check} disabled={!result} onClick={()=>{if(result){update({radius:+result.toFixed(4),test:undefined});view('Details')}}}>Use radius</Button>
  </div>
  <small>Radius at the measured surface = chord² ÷ (8 × rise) + rise ÷ 2. A shallow arc magnifies measurement errors. Use a wide chord within the bend and recheck any correction.</small>
 </div>
}


function FromFrame({add,existing}:{add:(items:Die[])=>void,existing:Die[]}){
 const {doc,s}=useV()
 const [keys,set]=useState<string[]>([])
 const groups=new Map<string,{die:Die,sources:string[]}>()
 for(const id of activeIds(doc.design,s)){
   if(id.endsWith('L')&&pairedStock(id,doc.design.g.asymmetric))continue
   const t=profile(doc.design,id)
   const bends=id==='fb'?s.tubes.fb.bends:bendOrder(t)
   if(!bends.length)continue
   const od=!t.sections?.length&&[t.w,t.h2,t.w2].every(w=>Math.abs(w-t.h)<.001)?t.h:0
   for(const [i,b] of bends.entries()){
      const name='R'+compact(b.radius,4)+' · '+t.material+(od?' · Ø'+compact(od,3):'')
      const v=groups.get(name)??{die:{...makerDie(name,b.radius,od,unique()),material:t.material},sources:[]}
      v.sources.push(shortName(id)+' #'+(i+1))
      groups.set(name,v)
   }
 }
 const items=[...groups.values()].sort((a,b)=>a.die.radius-b.die.radius)
 return <div className="formstack">
  <h3>Radii in {doc.name}</h3>
  <p>Use an existing drawing to start your list. Each saved die keeps the design radius and material. Oval or tapered tubing leaves the groove unset.</p>
  {items.length===0?<Hint>No bends on this bike.</Hint>:<div className="collectedDies">
    {items.map(({die:d,sources})=>{
       const used=existing.some(v=>Math.abs(d.radius-v.radius)<.0001&&v.material===d.material&&Math.abs(d.diameter-v.diameter)<.0001)
       const on=keys.includes(d.name)
       return <button key={d.name} aria-pressed={on} onClick={()=>set(on?keys.filter(k=>k!==d.name):keys.concat(d.name))}>
        <b>{d.name}</b><span>{sources.join('  ·  ')}</span>
        <small>{used?'In library':!d.diameter?'Check OD':'Round'}</small>
        <span className="dieCheck">{on&&<Check size={14}/>}</span>
       </button>
    })}
  </div>}
  <div className="flexrow">
    <Button kind="primary" icon={Plus} disabled={!keys.length} onClick={()=>add(items.filter(o=>keys.includes(o.die.name)).map(o=>o.die))}>Add radii ({keys.length})</Button>
    <Button kind="quiet" onClick={()=>set(items.map(o=>o.die.name))}>Select all</Button>
  </div>
  <Hint>The original design stays unchanged. Verify nominal numbers against the tooling before assigning defaults.</Hint>
 </div>
}
function Assignments({shop,assign,toggle}:{shop:Shop,assign:(key:string,v:string)=>void,toggle:(set:boolean)=>void}){
 const {chosen,dies}=shop,{unit:u,digits}=useV().prefs
 const choices=dies.filter(d=>!d.window?.retired).map(d=>[d.id,d.name] as const)
 return <div className="formstack">
   <h3>Dies for new bends</h3>
   <p>Numbered from A on each tube, even when feeding from B. A second or third bend follows the first unless you choose a different die.</p>
   <Select label="Default for all tubes" inline value={chosen.all||''} set={v=>assign('all',v)} options={[[ '','No default'],...choices]}/>
   <div className="dieAssignments">
     <b>Tube</b><b>First bend</b><b>Second</b><b>Third</b>
     {defaultKeys.map(id=><React.Fragment key={id}><span>{tubeLabel[id]}</span>
       {[0,1,2].map(i=>{
        const key=id+(i?i+1:'')
        const fallback=i?savedDie(shop,id):dies.find(d=>d.id===chosen.all)
        return <Select key={i} aria={tubeLabel[id]+' die '+(i+1)} value={chosen[key]||''} set={v=>assign(key,v)} options={[[ '',(i?'Same':'Default')+(fallback?' · R'+compactU(fallback.radius,u,digits)+' '+u:'')],['skip','As drawn'],...choices]}/>
       })}
     </React.Fragment>)}
   </div>
   <Switch label="Apply to new bikes" sub="Use selected dies on the bends in built-in starting frames." value={!!shop.applyShop} set={toggle}/>
   <Hint>Saved files, imported designs and your own starter frames keep their original radii. Check shape and clearance after changing a die.</Hint>
 </div>
}

export function Dies(){
 const v=useV(),saved=v.prefs.shop,{unit:u,digits}=v.prefs
 const [list,saveList]=useState(saved.dies),[chosen,prefer]=useState(saved.chosen),[applyShop,toggle]=useState(saved.applyShop)
 const [id,select]=useState(saved.chosen.cs||saved.chosen.all||saved.dies[0]?.id)
 const [tab,view]=useState<View>('Details'),[confirm,ask]=useState(false)
 const d=list.find(a=>a.id===id)||list[0]
 const assign=(key:string,name:string)=>prefer(old=>({...old,[key]:name}))
 const shop={...saved,dies:list,chosen,applyShop}
 const choose=(id:string)=>{select(id);ask(false);view('Details')}
 const update:Update=patch=>{
   if(d.window){v.say('Saved test profiles are read-only. Use Build tools to create a new version.');return}
   const changed=(['radius','diameter','wall','material'] as const).some(k=>patch[k]!=null&&patch[k]!==d[k])
   if(changed&&(d.test||d.comp||d.adjust||d.percent)){
     patch={...patch,comp:0,adjust:0,percent:0,test:undefined}
     v.say('Die or stock changed. Corrections cleared. Retest on an offcut.','info')
   }
   saveList(old=>old.map(item=>item.id===d.id?{...item,...patch}:item))
 }
 const add=(dies:Die[])=>{
    if(!dies.length)return
    saveList(old=>[...dies,...old]);choose(dies[0].id)
 }
 const remove=()=>{
    for(const key of Object.keys(chosen))if(chosen[key]===d.id)assign(key,'')
    saveList(old=>old.filter(a=>a.id!==d.id));choose('')
 }
 const save=()=>{
   if(list.some(d=>!d.name.trim())){v.say('Give each die a name.','error');return}
   v.setShop({chosen,dies:list,applyShop});v.dismiss()
 }
 const inputs=(label:string,key:'radius'|'diameter'|'wall'|'before'|'after'|'limit'|'percent'|'comp'|'adjust',min=0,max=20000,unit='mm')=>
  <NumberBox label={label} v={d[key]??0} set={n=>update({[key]:n,...(['radius','diameter','wall','comp','percent','adjust'].includes(key)?{test:undefined}:{})})} unit={unit} min={min} max={max} digits={unit==='mm'?digits:3}/>
 const reset=()=>update({percent:0,comp:0,adjust:0,test:undefined})
 const disabled=tab==='Cobra'||tab==='Defaults'||tab==='Bike'
 return <ModalBox units title="Bending dies" tag="My workshop" extra="toolLibrary" foot={<>
   <Button icon={Plus} onClick={()=>add([makerDie('My die',115,0,unique())])}>Custom die</Button>
   <Button icon={LibraryBig} onClick={()=>view('Cobra')}>Add from Cobra</Button>
   <Button onClick={()=>view('Bike')}>From open bike</Button>
   <Button disabled={saved.dies!==list||chosen!==saved.chosen||applyShop!==saved.applyShop} onClick={()=>v.setModal('measure')}>Test log</Button>
   <span className="grow"/><Button onClick={v.dismiss}>Cancel</Button>
   <Button kind="primary" icon={Check} onClick={save}>Save dies</Button>
 </>}>
  <div className="dieBody">
   <div className="dieList">
     <div className="subcap">My dies · {list.length}</div>
     {list.map(a=><button className={a.id===d.id&&!disabled?'current':''} key={a.id} onClick={()=>choose(a.id)}>
       <span>{a.name}{Object.values(chosen).includes(a.id)&&<Star size={12} fill="currentColor"/>}</span>
       <small>R{compactU(a.radius,u,digits)}{a.diameter?' · Ø'+compactU(a.diameter,u,digits):''} {u}{a.material==='Any'?'':' · '+a.material}</small>
     </button>)}
     {!list.length&&<small>Add a Cobra or custom die below.</small>}
   </div>
   <div className="diePane">
    <div className="diePage">
     <Segment label="Die settings" value={tab} onChange={view} options={[['Details','Die details'],['Calibrate','Test bends'],['Measure','Find radius'],['Defaults','Defaults'],['Cobra','Cobra'],['Bike','From bike']]}/>
     {d&&!disabled&&<div className="flexrow dieTitle">
       <input className="field" disabled={!!d.window} value={d.name} maxLength={48} onChange={e=>update({name:e.target.value})} aria-label="Die name"/>
       <IconButton disabled={!!d.window} icon={CopyPlus} title="Duplicate die" onClick={()=>add([{...d,id:unique(),name:d.name.slice(0,41)+' · copy'}])}/>
       <IconButton icon={Trash2} title="Remove die" onClick={()=>ask(!confirm)}/>
     </div>}
     {confirm&&!disabled&&<div className="flexrow"><span>Linked bends keep their design radius.</span><span className="grow"/><Button kind="danger" onClick={remove}>Remove from this PC</Button></div>}
    </div>
    <div className="dieFields" key={id+tab}>
     {tab==='Bike'?<FromFrame existing={list} add={add}/>:tab==='Cobra'?<CobraRack add={add}/>:tab==='Defaults'?<Assignments shop={shop} assign={assign} toggle={toggle}/>:!d?<CobraRack add={add}/>:
     d.window?<div className="formstack"><h3>Measured profile · {d.window.retired?'Retired':'Read only'}</h3>
       <p>{d.material} · {compactU(d.diameter,u,digits)} × {compactU(d.window.width,u,digits)} {u} · {d.wall==null?'Wall unspecified':compactU(d.wall,u,digits)+' '+u+' wall'} · R{compactU(d.radius,u,digits)} {u}</p>
       <p>{compact(d.window.low)}° to {compact(d.window.high)}° · from {d.window.from} · blank plane {compact(d.window.plane)}° · die clock {d.window.clock}°</p>
       <p>Springback {compact(d.comp,4)}° · gain {compact(d.percent,4)}% · pointer {compactU(d.adjust,u,digits)} {u}</p>
       <Hint>Open Build tools → Test bends to inspect the readings or create a replacement version.</Hint></div>:
     tab==='Calibrate'?<Offcuts d={d} update={update} view={view}/>:tab==='Measure'?<RadiusTool d={d} update={update} view={view}/>:<>
       <div className="dieGrid">
         <div className="formstack">
          <div className="subcap">Die & tube</div>
          {inputs('Centerline radius','radius',1)}
          {inputs('Groove OD','diameter',0,300)}
          <Select label="Material" inline value={d.material} set={material=>update({material,test:undefined})} options={['Any','Steel','Titanium','Aluminium','Carbon','Stainless','Custom']}/>
          {inputs('Wall gauge','wall',0,30)}
          <div className="subcap">Straight stock at die</div>
          {inputs('Min. before','before',0,2000)}
          {inputs('Min. after','after',0,2000)}
          {inputs('Scale limit','limit',0,180,'°')}
          <small>Set a limit, groove or wall to 0 to leave that check off.</small>
         </div>
         <div className="formstack">
          <div className="subcap">Corrections</div>
          {inputs('Springback','comp',-30,30,'°')}
          {inputs('Angle gain','percent',-50,80,'%')}
          {inputs('Pointer offset','adjust',-300,300)}
          <Hint>At a {compactU(100,u,digits)} {u} start and a finished 10°, the pointer reads <b>{compactU(100+d.adjust,u,digits)} {u}</b> and the scale reads <b>{compact(10*(1+d.percent/100)+d.comp)}°</b>.</Hint>
          <div className="flexrow"><Button kind="subtle" onClick={()=>view('Calibrate')}>{d.test?'Review test':'Use test bends'}</Button>
            <Button kind="quiet" onClick={reset}>Reset</Button>
          </div>
          <label className="fieldLabel">Shop notes<input className="field" aria-label="Shop notes" value={d.note||''} onChange={e=>update({note:e.target.value})} maxLength={180} placeholder="Material lot, setup, date"/></label>
          <Switch label="Default for new bends" value={chosen.all===d.id} set={a=>assign('all',a?d.id:'')}/>
         </div>
       </div>
       <div className="dieSummary">
        <div><b>{Object.keys(chosen).some(k=>chosen[k]===d.id)?'Used as a default':'Saved on this PC'}</b><small>Corrections apply only to linked bends. Check with scrap first.</small></div>
        <Button onClick={()=>view('Defaults')}>Assign by tube <ChevronRight size={14}/></Button>
       </div>
     </>}
    </div>
   </div>
  </div>
 </ModalBox>
}

