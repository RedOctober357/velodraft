import React,{useState} from 'react'
import {ArrowRightLeft,Check,Cylinder,Download,FileText,Settings2,SlidersHorizontal} from 'lucide-react'
import {useV} from './studio'
import {Button,ModalBox,Hint,Metric,Stat,Switch,NumberBox,Select,Segment,Section} from './Controls'
import {useShopCuts} from './Notching'
import {SlayerOptions,SlayerPlan,slayerReadout,fixtureSettings,slayerName,size,frameRise,sense,rear,xword} from './slayer'
import {slayerDrawing,slayerLines,slayerSheet} from './print/slayer'
import {PrintCtx} from './print/draft'
import {SheetPreview} from './print/svg'
import {pdfFile} from './print/pdf'
import {csv} from './output/tables'
import {saveOutput} from './bridge'
import {fmt,fmtU,compactU,cos,sin} from './math'
import './slayer.css'

function Setup({p,ctx,tips}:{p:SlayerPlan,ctx:PrintCtx,tips:boolean}){
 const {unit,digits}=useV().prefs,length=(n:number|null|undefined)=>size(n,unit,digits),rise=(n:number)=>frameRise(n,unit,digits)
 const x=slayerReadout(ctx.shop,p,tips,unit,digits)
 const {a,o,holds,held,tilted,drive}=x
 const g=p.spacer,ss=p.pair==='ss',pin=p.pivot
 const read=slayerLines(ctx,p,tips,unit,digits)
 return <>
  <div className="slSummary">
   {[[x.ref,x.scale],['Hole saw',x.saw],['Plate setup',x.angle],['Orientation',held?'HOLD':x.align]].map(([key,v])=><div key={key}><small>{key}</small><b>{v}</b></div>)}
  </div>
  {held&&<Hint warning>HOLD · {holds.join(' ')}</Hint>}
  {unit==='in'&&<small>Drawing and exports in mm</small>}
  <SheetPreview sheet={slayerDrawing(ctx,p,tips)} className="slSchematic"/>
  {!held&&tilted&&pin&&<div className="slCompare">
    <div><small>Spindle relative to the level zero</small><strong>{x.fromZero}</strong></div>
    <ArrowRightLeft size={19}/>
    <div><small>Equivalent table movement</small><strong>{x.table}</strong></div>
    <span>Choose one reference. Check your DRO direction.</span>
  </div>}
  {!held&&!tips&&g&&<div className="slCompare">
    <div><small>At {compactU(o.station,unit,digits)} {unit} from the BB axis</small><strong>{length(g.gap)} inside</strong></div>
    <div><small>Centered stock spacer</small><strong>{g.stock?length(g.stock):'Custom'}</strong></div>
    <span>{g.stock?'Gaps · '+length(g.extraDrive)+' drive, '+length(g.extraOther)+' non-drive.':'Measure both sides separately.'} Check the actual faces.</span>
  </div>}
  <div className="slCard">
   <h3>{held?'Design references only':'Setup sequence'}</h3>
   <ol>{read.map((v,i)=><li key={i}>{v}</li>)}</ol>
   {p.notes.map((n,i)=><Hint warning key={i}>{n}</Hint>)}
  </div>
  <div className="slCard">
   <h3>Independent readings · {unit}</h3>
   <div className="slRows">
    <div><span>Leveled projection</span><b>Drive</b><b>Non-drive</b></div>
    {([
      ['Dummy axle to B axis',v=>length(v.axle)],
      [ss?'A to B axis · Length 3':'A to BB axis',v=>length(v.aToJoint)],
      ['Axle center from plate',v=>length(v.axleHeight)],
      ['Axle vs stay plane',v=>rise(v.axleRise)],
      ...(tips?[
         ['Flange to B axis',(v:Side)=>length(v.tip?.fromB)],
         ['Flange vs stay plane',(v:Side)=>v.tip?rise(v.tip.rise):'—']
       ]:tilted?[
         ['Plate tilt from level',(v:Side)=>fmt(Math.abs(v.raise),2)+'° · '+rear(v.raise)]
       ]:[
         ['BB vs stay plane',(v:Side)=>rise(v.cutterRise)],
         ['Inner face from center',(v:Side)=>length(v.inside)]
       ]),
      ['Out of plane · up / down',v=>fmtU(v.above,unit,digits)+' / '+fmtU(v.below,unit,digits)]
    ] as [string,(v:Side)=>string][]).map(([k,f])=><div key={k}><span>{k}</span>{p.sides.map(v=><b key={v.id}>{f(v)}</b>)}</div>)}
   </div>
   <small>A is the design dropout mark. B is the projected receiver axis. These are fixture measurements. Use the bend schedule for stock lengths.</small>
  </div>
 </>
}
type Side=SlayerPlan['sides'][number]
export function SlayerDialog(){
 const v=useV(),{prefs:{shop,print}}=v
 const [pair,choose]=useState(v.stay.startsWith('ss')?'ss':'cs')
 const [end,cut]=useState<string>(v.page==='Notching'?v.end:'B'),tips=end==='A'
 const [busy,setBusy]=useState(false)
 const ctx={...v.data,shop,print}
 const cfg=fixtureSettings(shop),plans=useShopCuts()?.slayer
 const p=plans?.find(t=>t.pair===pair)
 const patch=(m:Partial<SlayerOptions>,reset=false)=>v.setShop({slayer:{...cfg,...m,...(reset?{confirmed:false}:{})}})
 const tilt=pair==='ss'&&!tips
 const save=async(kind:'current'|'both'|'csv')=>{
    if(!plans||!p)return
    setBusy(true)
    const title=v.doc.name+' - Stay Slayer'
    try{
     const all=plans.flatMap(plan=>[false,...plan.sides.some(f=>f.tip)?[true]:[]].map(tip=>({plan,tip})))
     const data=kind==='csv'?csv({title,columns:['Pair','Operation','Status','Side','Reference','Scale mm','Saw mm','Fixture','Drive face','A to B mm','Axle to B mm','Axle above plate mm','Spindle X from level zero','Table travel','Inside at station mm','Station back mm','Holds'],
        rows:all.flatMap(({plan,tip})=>{
          const r=slayerReadout(shop,plan,tip)
          return plan.sides.map((s,i)=>[slayerName(plan),r.first,r.status,i?'Non-drive':'Drive',r.ref,r.held?null:s.scale,
            r.held?null:tip?s.tip?.od:s.saw,r.angle,r.drive,s.aToJoint,s.axle,s.axleHeight,r.held?'':r.fromZero,r.held?'':r.table,
            !tip&&plan.spacer?s.inside:null,!tip&&plan.spacer?cfg.station:null,r.holds.join(' ')])
        })}):await pdfFile(kind==='current'?[slayerSheet(ctx,p,tips)]:all.map(({plan,tip})=>slayerSheet(ctx,plan,tip)),v.doc,title)
     const path=await saveOutput(title+(kind==='current'?' - '+slayerName(p)+' '+end:''),kind==='csv'?'csv':'pdf',data)
     if(path)v.say('Stay Slayer sheet saved.','ok')
    }catch(e){v.problem(e)}finally{setBusy(false)}
 }
 const trial=cfg.forward*(cos(20)-1)+(cfg.post+cfg.plate)*sin(20)
 return <ModalBox units title="Cobra Stay Slayer" tag="Bridgeport  /  Paired stays" extra="slayerDialog" wide foot={<>
   <Button icon={Download} disabled={!p||busy} onClick={()=>save('csv')}>Setup CSV</Button>
   <Button icon={FileText} disabled={!p||busy} onClick={()=>save('both')}>Both pairs PDF</Button>
   <span className="grow"/>
   <Button onClick={v.dismiss}>Done</Button>
   <Button icon={FileText} kind="primary" disabled={!p||busy} onClick={()=>save('current')}>Save setup PDF</Button>
 </>}>
 <div className="slBody">
  <div className="slMain">
    <div className="slHead">
     <Segment label="Stay Slayer pair" value={pair} onChange={choose} options={[['cs','Chainstays'],['ss','Seatstays']]}/>
     <Segment label="Stay Slayer end" value={end} onChange={cut} options={[['B',pair==='cs'?'B · BB shell':v.g.ssMount==='topTube'?'B · Top tube':'B · Seat tube'],['A','A · Dropouts']]}/>
    </div>
    <div className="slFlow" key={end+pair}>{p?<Setup p={p} ctx={ctx} tips={tips}/>:<div className="pending">Calculating paired setup…</div>}</div>
  </div>
  <div className="slParams">
   <Section name="Reference">
    <Select label="Dropout reference" value={cfg.rod?'rod':'axle'} set={v=>patch({rod:v==='rod'},true)} options={[['axle','Dummy axle · actual dropouts'],['rod','Tip rod · edge toward B']]}/>
    {cfg.rod&&<NumberBox label="Tip rod diameter" min={1} max={100} v={cfg.rodOd} set={rodOd=>patch({rodOd},true)}/>}
    <Segment label="Pointer side" value={cfg.left?'left':'right'} onChange={j=>patch({left:j==='left'})} options={[['left','B on left'],['right','B on right']]}/>
    {tilt?<><Select label="Vise mounting" value={cfg.pinned?'pin':'free'} set={v=>patch({pinned:v==='pin'},true)} options={[['pin','Kurt · pinned round grabber'],['free','Free · locate after tilting']]}/>
     <Switch label="Flip the pair over" value={cfg.flip} set={flip=>patch({flip})} sub="Reverses the drive face and A tilt."/>
     <Segment label="Plate angle convention" value={shop.angle} onChange={angle=>v.setShop({angle})} options={[['included','Included'],['off','Off square']]}/>
    </>:<><Segment label="Drive orientation" value={cfg.driveDown?'down':'up'} onChange={t=>patch({driveDown:t==='down'})} options={[['up','Drive up'],['down','Drive down']]}/>
     {pair==='cs'&&!tips&&<NumberBox label="Back from BB" v={cfg.station} min={1} max={1000} set={station=>patch({station},true)}/>}
    </>}
    {tips&&<Button icon={Cylinder} onClick={()=>{v.setStay(pair);v.setModal('flange')}}>Measure dropout flange</Button>}
   </Section>
   <Section name="Fixture dimensions">
    {!cfg.confirmed?<Hint warning>Preview only. Measure your post, pointer and pivot. Pin dimensions are starting values from a builder’s fixture.</Hint>:<Hint>Using your confirmed dimensions. Verify the setup on scrap.</Hint>}
    <NumberBox label="Post to center" min={1} max={300} v={cfg.post} set={post=>patch({post},true)}/>
    <NumberBox label="Pointer inset" min={0} max={150} v={cfg.inset} set={inset=>patch({inset},true)}/>
    {cfg.pinned&&<>
     <NumberBox label="Pin toward B" min={-400} max={400} v={cfg.forward} set={forward=>patch({forward},true)}/>
     <NumberBox label="Pin to plate" min={0} max={400} v={cfg.plate} set={plate=>patch({plate},true)}/>
     <Stat label="Pin to level center" n={cfg.post+cfg.plate} d={2}/>
     <small>Check at 20° with A up · spindle {xword(cfg.left?-trial:trial,v.prefs.unit,v.prefs.digits)} from level pointer zero. Check the actual pin and vise.</small>
    </>}
    <Switch label="I checked these dimensions" value={cfg.confirmed} set={confirmed=>patch({confirmed})}/>
    <small>Saved with your workshop. The fixture uses the same angle convention as Notching.</small>
   </Section>
  </div>
 </div>
 </ModalBox>
}
