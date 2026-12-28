import {roughLength} from './stockFit'
import React,{useState,useEffect} from 'react'
import {zipSync,strToU8} from 'fflate'
import {Download,MoveHorizontal,Box,FileBox,BadgeCheck,TriangleAlert,ScanLine,Printer,Split,Info,Check,ChevronRight,Rotate3d} from 'lucide-react'
import {GuideOptions,MeshFile,Pattern,Doc,TubeModel,MeshFile as File,Setup,profile,tubeLabel} from './types'
import {fromBase64,guideFiles,errorText,saveOutput} from './bridge'
import {NumberBox,Stat,Button,Section,Switch,Hint,Segment,Metric} from './Controls'
import {WorkPrint} from './Stays'
import {ClockFace} from './Mill'
import {useV} from './studio'
import {bladeRib,guideNote,CutView,doubleWord,receive,sideWord,tipAngle,turnWords,stripeWord,ang,passName} from './shop'
import {fmtU,compactU} from './math'
import {GuideView} from './GuideView'
import {useSchedule} from './Bends'
import {guideFit,outlineSize,needsSplit,stampLabel,fromBlank} from './endStock'

export function GuideControls({cut}:{cut:CutView}){
 const v=useV(),opt=v.prefs.shop.guide,p=cut.selected
 const {unit,digits}=v.prefs,length=(n:number)=>compactU(n,unit,digits)+' '+unit
 const fit=guideFit(p,opt,unit,digits)
 const set=(patch:Partial<GuideOptions>)=>v.setShop({guide:{...opt,...patch}})
 return <>
 <Section name="Tracing guide">
  <Segment label="Guide type" value={opt.split?'split':'full'} onChange={s=>set({split:s==='split'})} options={[['full','Sleeve'],['split','Split pair']]}/>
  {fit.varies&&<Hint warning={fit.split}>{opt.ring?'Fit ring checks the nominal section at the joint only.':needsSplit(p)?'The stock narrows behind the cut. Fit a split pair from the sides.':'Tapered bore. Align the flat back at the specified station.'}</Hint>}
  <NumberBox label="Radial clearance" v={opt.clearance} set={clearance=>set({clearance})} min={0} max={3} step={.05} digits={3} help={'Gap on each side. '+length(.25)+' adds '+length(.5)+' to the bore diameter.'}/>
  <NumberBox label="Wall thickness" v={opt.wall} set={wall=>set({wall})} min={.8} max={10} step={.2}/>
  <NumberBox label="Grip length" v={opt.body} set={body=>set({body})} disabled={opt.ring} min={5} max={180}/>
  <Switch label="Fit test only" value={opt.ring} set={ring=>set({ring})} sub={'Print a '+length(9)+' ring to check fit first.'}/>
  <Hint>{opt.split?'Place halves on the tube and tape them together clear of the rim.':'Slide the guide over a free end. For a trapped end, use the split pair.'}</Hint>
 </Section>
 <Section name="Print dimensions">
  {!fit.over&&(!p.issue||opt.ring)&&<><Stat label={opt.ring?'Inside height':'Bore height at back'} d={2} n={fit.at.h+2*opt.clearance}/>
  <Stat label={opt.ring?'Inside width':'Bore width at back'} d={2} n={fit.at.w+2*opt.clearance}/></>}
  <Stat label="Added diameter" d={2} n={2*opt.clearance}/>
  {!opt.ring&&!p.issue&&<><Stat label="Maximum grip" n={fit.maximum} d={2} warn={fit.over}/>
  <small>{fit.maximum===180?'Grip limit for a guide is '+length(180)+'.':'Measured from the deepest cut to the first '+fit.profile+'.'}</small></>}
  <small>Import the STL in millimeters. Print at 100% with the flat back on the bed.</small>
 </Section>
 </>
}
export function Guide({cut}:{cut:CutView}){
 const v=useV(),{doc}=v,p=cut.selected,opt=v.prefs.shop.guide
 const {unit,digits}=v.prefs,length=(n:number)=>fmtU(n,unit,digits)+' '+unit
 const sc=useSchedule()[p.id]
 const [result,update]=useState<{p:Pattern,opt:GuideOptions,files?:MeshFile[],error?:string}>()
 const [busy,wait]=useState(false)
 useEffect(()=>{
   let active=true
   const timer=setTimeout(()=>{
    guideFiles(doc,p,opt).then(files=>{if(active)update({p,opt,files})}).catch(e=>{if(active)update({p,opt,error:errorText(e)})})
   },80)
   return()=>{active=false;clearTimeout(timer)}
 },[p,opt,doc.design])
 const current=result?.p===p&&result?.opt===opt?result:undefined
 const files=current?.files,error=current?.error
 const name=tubeLabel[p.id]+' '+p.end+(opt.ring?' fit ring':' tracing guide')
 const save=async(index?:number)=>{
   if(!files||busy)return
   wait(true)
   try{
    const single=files.length===1||index!==undefined,entry=files[index??0]
    let data:Uint8Array
    if(single)data=fromBase64(entry.base64)
    else{
      const zip:Record<string,Uint8Array>={'Placement.txt':strToU8(guideNote(doc,p,opt,sc))}
      for(const f of files)zip[f.name+'.stl']=fromBase64(f.base64)
      data=zipSync(zip,{level:4})
    }
    const path=await saveOutput(doc.name+' '+(single?entry.name:name+' - both halves'),single?'stl':'zip',data)
    if(path)v.say('Saved '+path.split(/[\\/]/).at(-1),'ok')
   }catch(e){v.problem(e)}finally{wait(false)}
 }
 const fit=guideFit(p,opt,unit,digits),edge=fromBlank(sc,p.end,fit.size)
 return <>
  <div className="guidehead">
    <div><div className="overline">End {p.end} · {receive(p.into)}</div><h2>{opt.ring?'Fit test ring':opt.split?'Two-piece tracing guide':'Tracing sleeve'}</h2></div>
    <span className="grow"/>
    {files&&opt.split&&<><Button disabled={busy} onClick={()=>save(0)}>Half 1</Button><Button disabled={busy} onClick={()=>save(1)}>Half 2</Button></>}
    <Button icon={Download} disabled={!files||busy} kind="primary" onClick={()=>save()}>{busy?'Saving…':opt.split?'Save both STLs':'Save STL'}</Button>
  </div>
  <div className="shopcard guidewindow">
    {error?<div className="guideError"><TriangleAlert size={26}/><h3>Guide unavailable</h3><p>{error}</p>{fit.action&&<Button kind="primary" onClick={()=>v.setShop({guide:fit.action!.options})}>{fit.action.label}</Button>}{!opt.ring&&<Button onClick={()=>v.setShop({guide:{...opt,ring:true}})}>Make a fit ring</Button>}</div>:files?<GuideView files={files} pattern={p} stamp={stampLabel(p,opt)}/>:<div className="pending">Building the print mesh…</div>}
    <div className="meshRead"><Metric name={opt.ring?'Nominal tube':'Tube at flat back'} value={error?'—':outlineSize(fit.at,0,unit,digits)} unit={unit}/><Metric name={opt.ring?'Ring bore':'Bore at flat back'} value={error?'—':outlineSize(fit.at,opt.clearance,unit,digits)} unit={unit}/>
    <Metric name="Print height" value={error?'—':fit.size} digits={2}/>
    <Metric name="Raised ID" value={!files||opt.ring?'—':stampLabel(p,opt)||'Label by hand'} unit=""/></div>
  </div>
  {!opt.ring&&!error&&<div className="guideSteps">
    <div className="shopcard"><h3><b>1</b>Identify & align</h3><p>{stampLabel(p,opt)?<><strong>{p.guideId}</strong> · </>:'Mark by hand. '}{p.end==='A'?'One base band.':'Two base bands.'} {p.id.startsWith('fb')?'Match the jig marks. '+bladeRib(p.end):`Match the single rib to the ${stripeWord(p.id)} mark and the double rib to ${doubleWord(p.id)}.`}</p></div>
    <div className="shopcard"><h3><b>2</b>Locate the back</h3><p>Flat back <strong>{length(Math.abs(fit.back))}</strong> {fit.back<0?'beyond the joint':'into the tube from the joint'}, or <strong>{length(fit.size)}</strong> behind the finished longest tip.{edge!==null&&<> On the {length(roughLength(sc))} blank, mark <strong>{length(edge)} from {p.end}</strong>.</>}</p></div>
    <div className="shopcard"><h3><b>3</b>Trace & remove</h3><p>Shaped rim faces the joint. Trace the thin inside lip with a fine marker. Remove before machining.</p></div>
  </div>}
  {opt.ring?<Hint>This ring checks the bore and printer compensation. It has no tracing edge. Test on the actual stock before printing the full guide.</Hint>:<Hint warning={p.approximation}>{p.approximation?'Changing oval. The STL follows both dimensions. The flat wrap is approximate. ':''}Check against a wrap or receiver on an offcut first. Radial clearance, printer shrinkage and line width affect the trace.</Hint>}
 </>
}

