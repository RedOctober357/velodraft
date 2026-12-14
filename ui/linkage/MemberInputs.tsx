import React,{useState} from 'react'
import {Trash2,Plus,ChevronRight} from 'lucide-react'
import {Button,Select,Segment,Switch,NumberBox,Hint,IconButton} from '../Controls'
import {compact,parseField} from '../math'
import {useV} from '../studio'
import {useStudy} from './session'
import {Section} from './Design'
import {Arm,Control,TubeEnd,Stock,Barrel,PairSpec,defaultStock,initialArms,armTitle,mm} from './members'
import {dieChoices,dieName,memberSetting,nominalMaterials,eligible} from './memberShop'

export type EditStock=(s:Partial<Stock>)=>void
type StartProps={code:string,begin:(a:PairSpec)=>void}
export function NewArms({code,begin}:StartProps){
 const {r,a}=useStudy(),h=a.hardware,{prefs}=useV(),{shop}=prefs
 const [die,setDie]=useState(''),[rad,change]=useState(Math.max(1,Math.round(h.od*5*10)/10))
 const options=dieChoices(shop,h.od),tool=options.find(q=>q.id===die)
 const input=initialArms(r,code,tool?.radius??rad,tool?.id)
 const flared=!!(input.drive.bends.length||input.left?.bends.length)
 const create=(q:PairSpec)=>{
   const prep=(s:Stock)=>({...s,dieClock:shop.dieClock})
   begin({drive:prep(q.drive),left:q.left?prep(q.left):null})
 }
 return <Section title={code+' · '+armTitle(r,code)}>
   <small>Both sides start with Ø{compact(h.od)} × {compact(h.wall)} mm stock. Joint planes follow Clearances. You can change each end independently.</small>
   {flared&&<>
     <Select value={die} label="Replace the sharp flare" options={[['','Enter a radius'],...options.map(d=>[d.id,dieName(d)] as const)]} set={setDie}/>
     {!tool&&<NumberBox label="Trial radius" v={rad} min={1} max={5000} set={change}/>}
     <small>Retain the original flare point as the tangent intersection. Verify your die before bending.</small>
     <Button kind="primary" onClick={()=>create(input)}>Round flare at R{compact(tool?.radius??rad)}</Button>
   </>}
   <Button kind={flared?'':'primary'} onClick={()=>create({drive:defaultStock()})}>Start straight</Button>
   <small>Changes only {code}. Clear the custom arm to return to the simple layout.</small>
 </Section>
}

export function BendInputs({m,stock,edit,index,select}:{m:Arm,stock:Stock,edit:EditStock,index:number,select:(i:number)=>void}){
 const {prefs}=useV(),{shop}=prefs
 const {bends}=stock,b=bends[index]
 const k=m.bends[index],set=(fields:Partial<Control>)=>edit({bends:bends.map((c,j)=>j===index?{...c,...fields}:c)})
 const chosen=shop.dies.find(d=>d.id===b?.die)
 const opts=dieChoices(shop,m.od)
 const matches=opts.filter(d=>d.diameter&&!d.window&&(!d.wall||Math.abs(d.wall-m.wall)<=.01)&&(!d.material||d.material==='Any'||d.material===m.material))
 const suggest=matches.length===1?matches[0]:undefined
 const add=()=>{
    // Insert into the widest interval. Interpolate the other controls so
    // adding a station to a working path will not send it back to zero.
    const pts=[{at:0,rise:0,outward:0},...bends,{at:100,rise:0,outward:0}]
    let i=0
    for(let j=1;j<pts.length-1;j++)if(pts[j+1].at-pts[j].at>pts[i+1].at-pts[i].at)i=j
    const a=pts[i],z=pts[i+1],mean=(a:number,b:number)=>Math.round((a+b)*50)/100
    const step=Math.max(.5,Math.min(m.od*.4,(z.at-a.at)*m.projected*.00024))
    const next:Control={at:mean(a.at,z.at),rise:mean(a.rise,z.rise),
       outward:mean(a.outward,z.outward)+(mean(a.outward,z.outward)>290?-1:1)*Number(step.toFixed(2)),
       radius:b?.radius??suggest?.radius??Math.round(m.od*50)/10,die:b?b.die:suggest?.id}
    edit({bends:[...bends.slice(0,i),next,...bends.slice(i)]});select(i)
 }
 const warning=k&&memberSetting(shop,m,k).warning
 return <Section title="Bend points">
   <div className="maStart">
     <div className="maNums">{bends.map((c,i)=><button key={i} aria-label={'Bend '+(i+1)} aria-pressed={index===i} onClick={()=>select(i)}>{i+1}</button>)}</div>
     {eligible(stock)&&<Button icon={Plus} onClick={add} title="Add a bend between tangent points">{!bends.length?'Add bend':'Add'}</Button>}
   </div>
   {b&&<>
    <NumberBox label="Along pivot line" v={b.at} unit="%" min={(bends[index-1]?.at||0)+.01} max={(bends[index+1]?.at??100)-.01} step={.5} set={at=>set({at})}/>
    <NumberBox label={'From '+m.code[0]} v={m.projected*b.at/100} min={((bends[index-1]?.at??0)+.01)*m.projected/100} max={((bends[index+1]?.at??100)-.01)*m.projected/100} set={x=>set({at:x/m.projected*100})}/>
    <NumberBox label="Rise" v={b.rise} min={-300} max={300} set={rise=>set({rise})}/>
    <NumberBox label="Outward" v={b.outward} min={-300} max={300} set={outward=>set({outward})}/>
    <Select value={b.die??''} aria="Bending die" options={[['','Custom die'],...b.die&&!opts.some(d=>d.id===b.die)?[[b.die,chosen?chosen.name+' · check fit':'Saved die missing'] as const]:[],...opts.map(d=>[d.id,dieName(d)] as const)]}
      set={die=>set({die,radius:opts.find(d=>d.id===die)?.radius??b.radius})}/>
    <NumberBox label="Centerline radius" v={b.radius} min={1} max={5000} digits={3} set={radius=>set({radius,die:''})}/>
    {warning&&<Hint warning>{warning}</Hint>}
    <small>Drag a numbered point or edit its tangent intersection here. Outward adds to the straight line between the end planes.</small>
    <button className="rpLink" onClick={()=>{edit({bends:bends.filter((_,i)=>i!==index)});select(Math.max(0,index-1))}}><Trash2 size={13}/> Remove bend {index+1}</button>
   </>}
   {!b&&<small>Start with a straight piece or add up to six bends. Choose the die for each point.</small>}
 </Section>
}

function AddBarrel({joint,put,width}:{joint:string,put:(target:Barrel)=>void,width?:number}){
 const [od,setOd]=useState(''),[w,setWidth]=useState(width?String(width):''),[err,issue]=useState('')
 const apply=()=>{
   const diameter=parseField(od),n=parseField(w)
   if(!(diameter>=3&&diameter<=250&&n>=1&&n<=500)){issue('Enter target OD (3–250 mm) and width (1–500 mm).');return}
   put({diameter,width:n})
 }
 return <div className="maBarrel">
    <div className="maDouble">
      <label>Outside Ø<input className="field" aria-label={joint+' outside diameter'} placeholder="mm" inputMode="decimal" value={od} onChange={e=>setOd(e.target.value)}/></label>
      <label>Face width<input className="field" aria-label={joint+' face width'} placeholder="mm" inputMode="decimal" value={w} onChange={e=>setWidth(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')apply()}}/></label>
    </div>
    {err&&<Hint warning>{err}</Hint>}
    <Button onClick={apply}>Add target at {joint}</Button>
 </div>
}

export function EndInputs({m,i,end,save}:{m:Arm,i:0|1,end:TubeEnd,save:(q:TubeEnd)=>void}){
 const {r,show}=useStudy(),c=m.cuts[i],label=c.joint,t=end.target
 const z=(m.side==='Drive'?1:-1)*c.pivot.z
 const stack=r.hardware.rockers.flatMap(p=>p.holes).find(h=>h.id===label)?.stack
 const set=(fields:Partial<Barrel>)=>t&&save({...end,target:{...t,...fields}})
 return <Section title={(i?'Finish':'Start')+' · '+label}>
   <NumberBox label={label+' shift'} v={end.shift} min={-250} max={250} help="Move the tube out from its joint plane" set={shift=>save({...end,shift})}/>
   <small>Tube center {mm(z)} from frame center. Positive shift moves outward.</small>
   {stack&&<button className="rpLink" onClick={()=>show('Rockers')}>Lug width {mm(stack.supportWidth)} <ChevronRight size={13}/></button>}
   {t?<>
     <NumberBox label={label+' target OD'} v={t.diameter} min={3} max={250} set={diameter=>set({diameter})}/>
     <NumberBox label={label+' face width'} v={t.width} min={1} max={500} set={width=>set({width})}/>
     <Switch label="Center on tube" value={t.center==null} set={follow=>set({center:follow?null:Math.max(0,z)})}/>
     {t.center!=null&&<NumberBox label={label+' from frame CL'} v={t.center} min={0} max={500} set={center=>set({center})}/>}
     <button className="rpLink" onClick={()=>save({...end,target:null})}>Remove {label} target</button>
   </>:<>
     <small>Measure the round support itself, including the usable face width. A bearing number does not determine this diameter.</small>
     <AddBarrel key={label} joint={label} width={stack?.supportWidth} put={target=>save({...end,target})}/>
   </>}
 </Section>
}

export function MaterialInputs({m,stock,edit}:{m:Arm,stock:Stock,edit:EditStock}){
 const {prefs}=useV()
 const materials=['',...Object.keys(nominalMaterials),'Custom']
 if(!materials.includes(m.material))materials.push(m.material)
 return <>
  <Section title="Round stock">
    <Select inline label="Material" value={m.material} options={materials.map(s=>[s,s||'Unspecified'] as const)}
     set={material=>edit({material,density:nominalMaterials[material]??(material?m.density:null)})}/>
    <label className="fieldLabel">Supplier / stock number<input key={m.code+m.side+(m.spec??'')} defaultValue={m.spec??''} placeholder="Optional" className="field" maxLength={90}
      onBlur={e=>{const spec=e.target.value.trim();if(spec!==(m.spec??''))edit({spec})}}
      onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></label>
    <NumberBox label="Outside diameter" v={m.od} min={4} max={120} step={.1} digits={3} set={od=>edit({od})}/>
    <NumberBox label="Wall" v={m.wall} min={.1} max={20} step={.1} digits={3} set={wall=>edit({wall})}/>
    <NumberBox label="Density" v={m.density} unit="g/cm³" min={.1} max={30} step={.1} digits={3} set={density=>edit({density})}/>
    {stock.od!=null||stock.wall!=null||stock.density!=null||stock.spec||stock.material?<button className="rpLink" onClick={()=>edit({material:'',spec:'',od:null,wall:null,density:null})}>Use shared linkage stock</button>:<small>Using the default linkage dimensions.</small>}
  </Section>
  <Section title="Bender setup">
    <NumberBox label={'Lead beyond '+m.code[0]} v={m.lead} min={0} max={2000} set={lead=>edit({lead})}/>
    <NumberBox label={'Tail beyond '+m.code[1]} v={m.tail} min={0} max={2000} set={tail=>edit({tail})}/>
    <NumberBox label="Die position" v={m.dieClock} unit="°" min={0} max={360} step={5} set={dieClock=>edit({dieClock})}/>
    <small>Die center from top, clockwise from {m.code[0]} toward {m.code[1]}. Blank ends extend past the virtual pivot axes.</small>
    {m.dieClock!==prefs.shop.dieClock&&<button className="rpLink" onClick={()=>edit({dieClock:prefs.shop.dieClock})}>Use shop position · {compact(prefs.shop.dieClock)}°</button>}
  </Section>
 </>
}
