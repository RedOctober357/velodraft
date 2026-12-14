import React,{useMemo,useState,useEffect} from 'react'
import {Download,FileArchive} from 'lucide-react'
import {zipSync,strToU8} from 'fflate'
import type {GuideOptions} from '../types'
import {Button,NumberBox,Switch,Segment,Hint} from '../Controls'
import {useV} from '../studio'
import {errorText,movingGuide,fromBase64,saveOutput} from '../bridge'
import {GuideView} from '../GuideView'
import {SheetPreview} from '../print/svg'
import {Arm,mm,pairName,pathKey} from './members'
import {EndIndex} from './memberMill'
import {armGuidePlan,ArmGuidePlan,ArmGuideResult,checkArmGuide,placement,placementArt} from './memberGuidePlan'

export function MemberGuide({m}:{m:Arm}){
 const v=useV(),{doc,prefs}=v
 const settings=prefs.shop.guide
 const [i,set]=useState<EndIndex>(0)
 const plan=useMemo(()=>armGuidePlan(m,i,settings),[m,i,settings])
 const [reply,update]=useState<{plan:ArmGuidePlan,value?:ArmGuideResult,error?:string}>()
 const [busy,wait]=useState(false)
 const opt=plan.query.options
 const change=(a:Partial<GuideOptions>)=>v.setShop({guide:{...settings,...a}})
 const [placementView,display]=useState('mesh')
 const art=useMemo(()=>placementArt(m,plan),[m,plan])
 const pattern=useMemo(()=>({height:m.od,breadth:m.od,end:i?'B' as const:'A' as const}),[m.od,i])
 useEffect(()=>{
    if(plan.hold)return
    let active=true
    const timer=setTimeout(()=>{
       movingGuide(doc,plan.query).then(data=>checkArmGuide(plan,data)).then(value=>{if(active)update({plan,value})})
        .catch(e=>{if(active)update({plan,error:errorText(e)})})
    },75)
    return()=>{active=false;clearTimeout(timer)}
 },[plan,doc])
 const result=reply?.plan===plan?reply.value:undefined,err=plan.hold||(reply?.plan===plan?reply.error:'')
 const save=async()=>{
   if(!result||busy)return
   wait(true)
   try{
     const files=result.files,pack=files.length>1,bundle:Record<string,Uint8Array>={}
     if(pack)for(const file of files)bundle[file.name+'.stl']=fromBase64(file.base64)
     if(pack)bundle['Placement.txt']=strToU8(placement(doc,plan))
     const path=await saveOutput(doc.name+' '+(pack?plan.id+' split '+(opt.ring?'ring':'guide'):files[0].name),pack?'zip':'stl',pack?zipSync(bundle,{level:4}):fromBase64(files[0].base64))
     if(path)v.say('Saved '+path,'ok')
   }catch(e){v.problem(e)}finally{wait(false)}
 }
 const kit=(all=false)=>{v.setSub('Arms|guides|'+(all?'all':pathKey(m)));v.setModal('export')}
 return <div className="motionPaper maCard" data-testid="arm-guides">
    <div className="maFlex">
      <h3>{pairName(m)} · Tracing guide</h3>
      <Segment label="Guide joint" value={String(i)} options={[[String(0),'Start · '+m.code[0]],[String(1),'Finish · '+m.code[1]]]} onChange={x=>set(x==='0'?0:1)}/>
    </div>
    {art&&<Segment label="Guide preview" options={[['mesh','3D print'],['placement','Place on tube']]} value={placementView} onChange={display}/>}
    <div className="maGuideDesk">
     <div className="maGuidePreview">
       {err?<div className="maGuideFail"><Hint warning>{err}</Hint>
         {plan.maximum>=5&&plan.maximum<opt.body&&<Button onClick={()=>change({body:plan.maximum})}>Use {mm(plan.maximum)} grip</Button>}
         {!opt.ring&&<Button onClick={()=>change({ring:true})}>Make a fit ring</Button>}
       </div>:art&&placementView==='placement'?<SheetPreview sheet={art}/>:result?<GuideView key={plan.id+opt.split} files={result.files} pattern={pattern} stamp={plan.stamp}/>:<small>Building the print mesh…</small>}
     </div>
     <div className="maGuideFields">
       <Segment label="Guide type" value={opt.split?'split':'one'} options={[['one','Sleeve'],['split','Split pair']]} onChange={s=>change({split:s==='split'})}/>
       <NumberBox label="Radial clearance" v={opt.clearance} min={0} max={3} step={.05} digits={3} set={clearance=>change({clearance})}/>
       <NumberBox label="Guide wall" v={opt.wall} min={.8} max={10} step={.2} set={wall=>change({wall})}/>
       <NumberBox label="Grip length" disabled={opt.ring} v={opt.body} min={5} max={180} step={1} set={body=>change({body})}/>
       <Switch label="Fit ring only" value={opt.ring} set={ring=>change({ring})}/>
       <div className="maOffsets">
         <div><span>Bore Ø</span><b>{mm(plan.bore,3)}</b></div>
         <div><span>Print height</span><b>{mm(plan.height)}</b></div>
         {!opt.ring&&<>
           <div><span>Max. grip</span><b>{mm(plan.maximum)}</b></div>
           <div><span>Raised ID</span><b>{plan.stamp||(err?'—':'Mark by hand')}</b></div>
         </>}
       </div>
       <Button icon={Download} disabled={busy||!result} kind="primary" onClick={()=>void save()}>{opt.split?'Save split ZIP':'Save STL'}</Button>
       <small>Uses the same guide settings as Notching. Print flat side down at 100%.</small>
     </div>
    </div>
    {opt.ring?<Hint>Fit test only. Check the bore on an offcut before printing the shaped guide.</Hint>:!err&&<>
       <p><b>Flat back {mm(plan.raw)} from the raw {m.code[0]} edge.</b> Mark before bending. This places the back {mm(plan.back)} from {m.code[i]} toward {m.code[1-i]}.</p>
       <p>{i?'Two bands':'One band'} · {plan.id} · Align the single and double ribs to the original stripes. Point the shaped lip toward {m.code[i]}. Trace its inside edge on scrap. Remove before cutting.</p>
    </>}
    <div className="maFlex">
      <Button icon={FileArchive} onClick={()=>kit()}>Guide kit · this tube</Button>
      <Button icon={FileArchive} onClick={()=>kit(true)}>All arm guides</Button>
    </div>
    <small>Guide kits include the placement PDF and available tracing STLs. They omit test rings and show any shortened grips.</small>
 </div>
}
