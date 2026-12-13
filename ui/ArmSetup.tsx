import React,{useState,useMemo,useEffect} from 'react'
import {Check,Plus,Trash2,FileDown,Ruler} from 'lucide-react'
import {useV} from './studio'
import {ModalBox,NumberBox,Button,Segment,Select,Switch,Hint,IconButton,Stat} from './Controls'
import {Contact,Scene,Solution,G} from './types'
import {compact,fmt} from './math'
import {gapMap,gapsReport,gapKey,condition} from './print/gaps'
import {SheetPreview} from './print/svg'
import {pdfFile} from './print/pdf'
import {solveDesign,errorText,rpc,saveOutput} from './bridge'
import {armMap,armSheets} from './linkage/arm'
import './arms.css'

const basis=[['flat','Flat estimate'],['measured','My measurements'],['wide','SRAM · MTB Wide · Q174'],['sl','SRAM · XX SL · Q168'],['eagle70','SRAM · Eagle 70 · Q174'],['dh','SRAM · XX DH · Q183']] as const
const qValue:Record<string,number>={wide:174,sl:168,dh:183,eagle70:174}
const round=(n:number)=>Math.round(n*1000)/1000
const points=(c:Pick<Contact,'outline'>|undefined,g:G)=>{
 const raw=c?.outline??[[g.crank*.65,g.qFactor/2-g.crankThick],[g.crank+15,g.qFactor/2-g.crankThick]]
 // Do not count the boot twice when copying an already expanded outline.
 const end=raw.at(-1)![0]-g.armBoot-g.armBootSpan
 return raw.filter(([r],i)=>!g.armBoot||i<raw.length-1&&raw[i+1][0]!==r).map(([r,z])=>[round(r),round(z+(g.armBoot&&r>=end-1e-6?g.armBoot:0))])
}

function Stations({rows,onEdit}:{rows:number[][],onEdit:(p:number[][])=>void}){
 const edit=(i:number,j:number,n:number)=>onEdit(rows.map((pair,k)=>k===i?pair.map((v,h)=>h===j?n:v):pair))
 const add=()=>{
   const spans=rows.slice(1).map(([r],i)=>r-rows[i][0])
   const j=spans.indexOf(Math.max(...spans)),p=rows[j],q=rows[j+1]
   if(p&&q)onEdit([...rows.slice(0,j+1),[round((p[0]+q[0])/2),round((p[1]+q[1])/2)],...rows.slice(j+1)])
 }
 return <div className="armInputs">
   <div><b>BB radius</b><b>Inside offset</b><span/></div>
   {rows.map(([r,inside],i)=><div key={i}>
     <NumberBox label={'Radius '+(i+1)} v={r} min={0} max={800} set={v=>edit(i,0,v)} unit="" digits={3}/>
     <NumberBox label={'Inside '+(i+1)} v={inside} min={1} max={300} set={v=>edit(i,1,v)} unit="" digits={3}/>
     <IconButton title={'Delete station '+(i+1)} icon={Trash2} disabled={rows.length<=2} onClick={()=>onEdit(rows.filter((_,k)=>k!==i))}/>
   </div>)}
   <Button icon={Plus} onClick={add} disabled={rows.length>=32}>Split longest span</Button>
 </div>
}
export function ArmSetup(){
 const v=useV(),{doc,s}=v
 const [changes,edit]=useState<Partial<G>>({})
 const patch=(change:Partial<G>)=>edit(o=>({...o,...change}))
 const [side,choose]=useState(v.gapSelection==='arm-csL-0'?'csL':'cs')
 const [extent,show]=useState('wide'),[preview,render]=useState<Scene>(),[error,fail]=useState('')
 const design=useMemo(()=>({...doc.design,g:{...doc.design.g,...changes}}),[changes,doc])
 const g=design.g,mode=g.armMode
 useEffect(()=>{
   let live=true;fail('')
   const timer=setTimeout(()=>solveDesign(doc,design).then(s=>{if(live)render({s,doc:{...doc,design}})}).catch(e=>{if(live)fail(errorText(e))}),55)
   return ()=>{clearTimeout(timer);live=false}
 },[design,doc])
 const busy=!!error||preview?.doc.design!==design
 const current=preview??v.data
 const arms=current.s.gaps.filter(p=>p.kind==='arm')
 const left=side==='csL'
 const active=arms.find(p=>p.id===side)
 const sweep=current.s.motion?.arms,check=sweep?.[side]
 const ready=!!(active||check)
 const profile=check||active
 const key=left?'armLeft':'armRight'
 const expected=qValue[mode],ref=!!expected
 const changeMode=(armMode:string)=>{
   const next:Partial<G>={armMode}
   if(armMode==='measured'){
    for(const id of ['cs','csL']){
      const key=id==='cs'?'armRight':'armLeft'
      if(!g[key].length)next[key]=points(sweep?.[id]??arms.find(p=>p.id===id),current.doc.design.g)
    }
   }
   patch(next)
 }
 const save=async()=>{
   if(!ready||busy)return
   try{
     const ctx={...current,print:v.prefs.print,shop:v.prefs.shop}
     const pdf=await pdfFile(sweep?armSheets(ctx):arms.map(z=>gapsReport(ctx,gapKey(z))),current.doc,'Crank clearances')
     if(await saveOutput(doc.name+' - crank clearances','pdf',pdf))v.say('Saved both arm checks.','ok')
   }catch(e){v.problem(e)}
 }
 const apply=async()=>{
   if(busy)return
   if(active)v.selectGap(gapKey(active))
   const action=Object.keys(changes).length?v.patch({g:changes}):null
   v.dismiss();await action
 }
 return <ModalBox title="Crank arms & boots" tag={s.motion?'Linkage sweep  /  Millimeters':'Stay clearance  /  Millimeters'} extra="armSetup" wide foot={<>
    <Button icon={FileDown} disabled={busy||!ready} onClick={save}>Both sides PDF</Button><span className="grow"/>
    <Button onClick={v.dismiss}>Cancel</Button><Button kind="primary" disabled={busy||!ready} icon={Check} onClick={apply}>Apply arm setup</Button>
 </>}>
 <div className="armGrid">
   <section>
    <div className="armTitle"><strong>{g.crankMount}</strong><span>{compact(g.crank)} mm arms　/　Q {compact(g.qFactor)}</span></div>
    <div className="armCompare">{['cs','csL'].map(id=>{
      if(sweep){
       const x=sweep[id]?.gap,old=s.motion?.arms?.[id]?.gap
       return <button key={id} type="button" aria-pressed={side===id} onClick={()=>choose(id)} aria-label={id==='cs'?'Right arm':'Left arm'}>
        <span>{id==='cs'?'Right · Drive':'Left · Non-drive'}</span>
        <strong className={x&&x.value>=x.minimum?'ok':'issue'}>{busy?'…':x?fmt(x.value,2)+' mm':'Check'}</strong>
        <small>{old?'Current '+fmt(old.value,2)+' mm  /  ':''}{busy?'Checking':x?fmt(x.compression,2)+' mm shock':'Missing arm'}</small>
       </button>
      }
      const item=arms.find(c=>c.id===id),before=s.gaps.find(c=>c.kind==='arm'&&c.id===id)
      return <button key={id} type="button" aria-pressed={side===id} onClick={()=>choose(id)} aria-label={id==='cs'?'Right arm':'Left arm'}>
       <span>{id==='cs'?'Right · Drive':'Left · Non-drive'}</span>
       <strong className={item&&item.valid&&item.gap>=g.minGap?'ok':'issue'}>{busy?'…':item?.valid?fmt(item.gap,2)+' mm':'Hold'}</strong>
       <small>{before?.valid?'Current '+fmt(before.gap,2)+' mm  /  ':''}{error?'Check inputs':busy?'Checking':item?condition(current,item):'Check sweep'}</small>
      </button>
    })}</div>
    <div className="armTitle"><strong>{profile?.origin||'Check range'}</strong><span>{sweep?'Full stroke · closest position':extent==='wide'?'Opposite arm in gray':''}</span>
     <Segment label="View arm" options={[['wide','Full'],['detail','Closest']]} value={extent} onChange={show}/>
    </div>
    {check&&<>
      <div className={'armPlot'+(busy?' pending':'')}><SheetPreview sheet={armMap(current,check,extent==='wide')}/></div>
      {!busy&&<div className="armFacts"><Stat label="At shock" n={check.gap.compression} d={2}/><Stat label="At radius" n={Math.hypot(check.gap.end.x,check.gap.end.y)} d={2}/><Stat label="Inside offset" n={Math.abs(check.gap.end.z)} d={2}/></div>}
      <Hint>Each arm is swept through a complete turn at each sampled position. Orange marks the {compact(check.gap.minimum)} mm target. Confirm arm roots, boots, guards and the spider separately.</Hint>
    </>}
    {active&&<div className={'armPlot'+(busy?' pending':'')}><SheetPreview sheet={gapMap(current,active,extent==='wide')}/></div>}
    {active?.valid&&!busy&&<div className="armFacts">
     <Stat label="From dropout" n={active.station} d={2}/><Stat label="At radius" n={Math.hypot(active.target.x,active.target.y)} d={2}/>
     <Stat label="Inside offset" n={Math.abs(active.face)} d={2}/>
    </div>}
    {error?<Hint warning>{error}</Hint>:<>
     {!g.bbPresent&&<Hint warning>Enable a bottom bracket before checking arm sweep.</Hint>}
     {current.s.issues.filter(i=>i.area==='crank').map((p,i)=><Hint warning key={i}>{p.text}</Hint>)}
     {active&&<Hint>Checks radii {compact(active.low)} to {compact(active.high)}. Orange shows the {compact(g.minGap)} mm target. Confirm the actual assembly, arm root, spider, guards, and any yoke separately.</Hint>}
    </>}
   </section>
   <aside>
    <Select label="Arm profile" options={basis} value={mode} set={changeMode}/>
    <NumberBox label="Installed Q" v={g.qFactor} min={1} max={500} set={qFactor=>patch({qFactor})}/>
    {ref&&g.qFactor!==expected&&<Button onClick={()=>patch({qFactor:expected})}>Use reference Q {expected}</Button>}
    {mode==='flat'?<>
      <NumberBox label="Arm thickness" v={g.crankThick} min={1} set={crankThick=>patch({crankThick})}/>
      <NumberBox label="Start radius" v={g.crankCheckStart} min={0} set={crankCheckStart=>patch({crankCheckStart})}/>
      <NumberBox label="End radius" v={g.crankCheckEnd} min={0} set={crankCheckEnd=>patch({crankCheckEnd})}/>
      <p>At zero, start at 65% of arm length and end 15 mm past the pedal. Both arms use half Q minus thickness.</p>
    </>:mode==='measured'?<>
      <Segment label="Measure arm" options={[['cs','Right'],['csL','Left']]} value={side} onChange={choose}/>
      <p>Enter bare arm readings in mm. Radius starts at the spindle axis. Measure inward faces from the frame center plane, positive on both sides. Check the copied starting values for both arms.</p>
      <Stations rows={g[key]} onEdit={rows=>patch({[key]:rows})}/>
      <Button onClick={()=>patch({[left?'armRight':'armLeft']:g[key].map(p=>[...p])})}>Copy to {left?'right':'left'} arm</Button>
    </>:<>
      <p>SRAM frame-fit drawing, pages 22–23. W5 estimates the outer right arm from 65% of crank length or 105 mm, whichever is greater. Left offsets interpolate W1–W7. The assumed tip is 15 mm past the pedal.</p>
      {profile?.origin?.startsWith('SRAM')&&<div className="armRef">
       <b>BB radius</b><b>Inside offset</b>
       {profile.outline?.map(([r,z],i)=><React.Fragment key={i}><span>{compact(r)}</span><span>{compact(z)}</span></React.Fragment>)}
      </div>}
      <Button icon={Ruler} disabled={busy||!ready} onClick={()=>changeMode('measured')}>Enter my measurements</Button>
    </>}
    <Switch label="Add crank boots" sub="Inward and beyond the tip" value={g.armBoot>0} set={b=>patch({armBoot:b?1.5:0})}/>
    {g.armBoot>0&&<>
      <NumberBox label="Boot thickness" v={g.armBoot} set={armBoot=>patch({armBoot})} max={12} min={.05}/>
      <NumberBox label="Covered length" v={g.armBootSpan} set={armBootSpan=>patch({armBootSpan})} max={300} min={1}/>
      <p>SRAM shows 1.5 mm added at the tip and inside face. Measure the actual coverage. Leave this off if already included.</p>
    </>}
   </aside>
 </div>
 </ModalBox>
}
