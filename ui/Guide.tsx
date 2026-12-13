import React,{useState,useEffect} from 'react'
import {zipSync,strToU8} from 'fflate'
import {Download,MoveHorizontal,Box,FileBox,BadgeCheck,TriangleAlert,ScanLine,Printer,Split,Info,Check,ChevronRight,Rotate3d} from 'lucide-react'
import {GuideOptions,MeshFile,Pattern,Doc,TubeModel,MeshFile as File,Setup,profile,tubeLabel} from './types'
import {fromBase64,rpc,errorText,saveOutput,fileName} from './bridge'
import {NumberBox,Stat,Button,Section,Switch,Hint,Segment,Metric} from './Controls'
import {WorkPrint} from './Stays'
import {ClockFace} from './Mill'
import {useV} from './studio'
import {CutView,doubleWord,receive,sideWord,tipAngle,turnWords,stripeWord,ang,passName} from './shop'
import {fmt,compact,clamp,clock} from './math'
import {GuideView} from './GuideView'

export function GuideControls({cut}:{cut:CutView}){
 const v=useV(),opt=v.prefs.shop.guide,p=cut.selected
 const set=(patch:Partial<GuideOptions>)=>v.setShop({guide:{...opt,...patch}})
 return <>
 <Section name="Tracing guide">
  <Segment label="Guide type" value={opt.split?'split':'full'} onChange={s=>set({split:s==='split'})} options={[['full','Sleeve'],['split','Split pair']]}/>
  {!!p.cone&&<Hint warning={p.cone<0&&!opt.split&&!opt.ring}>{opt.ring?'Test ring fits the nominal joint diameter.':p.cone<0?'Tapered bore. Use the split pair on the large end.':'Tapered bore. Match the base to the specified axial mark.'}</Hint>}
  <NumberBox label="Radial clearance" v={opt.clearance} set={clearance=>set({clearance})} min={0} max={3} step={.05} digits={3} help="Gap on each side. 0.25 mm adds 0.50 mm to the bore diameter."/>
  <NumberBox label="Wall thickness" v={opt.wall} set={wall=>set({wall})} min={.8} max={10} step={.2}/>
  <NumberBox label="Grip length" v={opt.body} set={body=>set({body})} disabled={opt.ring} min={5} max={180}/>
  <Switch label="Fit test only" value={opt.ring} set={ring=>set({ring})} sub="Print a 9 mm ring to check fit first."/>
  <Hint>{opt.split?'Place halves on the tube and tape them together clear of the rim.':'Slide the guide over a free end. For a trapped end, use the split pair.'}</Hint>
 </Section>
 <Section name="Print dimensions">
  <Stat label="Inside height" d={2} n={p.height+2*opt.clearance}/>
  <Stat label="Inside width" d={2} n={p.breadth+2*opt.clearance}/>
  <Stat label="Added diameter" d={2} n={2*opt.clearance}/>
  {!opt.ring&&<Stat label="Straight after cut" n={p.straight-p.hi} d={2} warn={opt.body>p.straight-p.hi}/>}
  <small>Guide settings are in millimeters. Print at 100% with the flat back on the bed.</small>
 </Section>
 </>
}
export function guideNote(doc:Doc,p:Pattern,opt:GuideOptions){
 return [doc.name+' · '+tubeLabel[p.id]+' · '+p.end+' to '+receive(p.into),
   'Dimensions in mm. Put the flat back on the print bed. Keep original scale.',
   'Tube '+compact(p.height)+' x '+compact(p.breadth)+', radial clearance '+compact(opt.clearance,3)+', wall '+compact(opt.wall)+'.',
   'One lengthwise rib = '+stripeWord(p.id)+' stripe. Two ribs = '+doubleWord(p.id)+' stripe.',
   opt.ring?'Fit ring only. Check on an offcut of actual tube.':'End A has one base band. End B has two. The shaped rim faces the joint.',
   opt.ring?'':`Put the flat back ${fmt(p.hi+opt.body,2)} mm from the joint datum into the stock (${fmt(p.hi-p.lo+opt.body,2)} mm behind the longest tip).`,
   p.cone&&!opt.ring?'Tapered sleeve. Tube OD at back '+fmt(p.height+2*p.cone*(p.hi+opt.body),3)+' mm. Verify the part at this station.':'',
   opt.split?'Align the two halves and secure together away from the trace.':'',
   opt.ring?'':'Trace the thin inside edge, remove the guide and test on scrap. Do not use it for cutting, clamping or welding.'
 ].filter(Boolean).join('\r\n')
}
export async function guideFiles(doc:Doc,p:Pattern,opt:GuideOptions){
 return await rpc<MeshFile[]>('guide',{design:doc.design,id:p.id,end:p.end,options:opt})
}
export function Guide({cut}:{cut:CutView}){
 const v=useV(),{doc}=v,p=cut.selected,opt=v.prefs.shop.guide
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
      const zip:Record<string,Uint8Array>={'Placement.txt':strToU8(guideNote(doc,p,opt))}
      for(const f of files)zip[f.name+'.stl']=fromBase64(f.base64)
      data=zipSync(zip,{level:4})
    }
    const path=await saveOutput(doc.name+' '+(single?entry.name:name+' - both halves'),single?'stl':'zip',data)
    if(path)v.say('Saved '+path.split(/[\\/]/).at(-1),'ok')
   }catch(e){v.problem(e)}finally{wait(false)}
 }
 const height=opt.ring?9:p.hi-p.lo+opt.body
 return <>
  <div className="guidehead">
    <div><div className="overline">End {p.end} · {receive(p.into)}</div><h2>{opt.ring?'Fit test ring':opt.split?'Two-piece tracing guide':'Tracing sleeve'}</h2></div>
    <span className="grow"/>
    {files&&opt.split&&<><Button disabled={busy} onClick={()=>save(0)}>Half 1</Button><Button disabled={busy} onClick={()=>save(1)}>Half 2</Button></>}
    <Button icon={Download} disabled={!files||busy} kind="primary" onClick={()=>save()}>{busy?'Saving…':opt.split?'Save both STLs':'Save STL'}</Button>
  </div>
  <div className="shopcard guidewindow">
    {error?<div className="guideError"><TriangleAlert size={26}/><h3>Guide unavailable</h3><p>{error}</p>{!opt.ring&&<Button onClick={()=>v.setShop({guide:{...opt,ring:true}})}>Make a fit ring</Button>}</div>:files?<GuideView files={files} pattern={p}/>:<div className="pending">Building the print mesh…</div>}
    <div className="meshRead"><Metric name="Tube H × W" value={compact(p.height)+' × '+compact(p.breadth)}/><Metric name="Bore H × W" value={compact(p.height+opt.clearance*2)+' × '+compact(p.breadth+opt.clearance*2)}/>
    <Metric name="Print height" value={error?'—':height} digits={2}/>
    <Metric name="Mesh triangles" value={files?files.reduce((s,t)=>s+t.triangles,0).toLocaleString('en-US'):'—'} unit=""/></div>
  </div>
  {!opt.ring&&!error&&<div className="guideSteps">
    <div className="shopcard"><h3><b>1</b>Identify & align</h3><p>{p.end==='A'?'One base band is A.':'Two base bands are B.'} Match the single rib to the {stripeWord(p.id)} mark and the double rib to {doubleWord(p.id)}.</p></div>
    <div className="shopcard"><h3><b>2</b>Locate the back</h3><p>Flat back <strong>{fmt(p.hi+opt.body,2)} mm</strong> into the tube from the joint datum, or <strong>{fmt(height,2)} mm</strong> behind the finished longest tip.</p></div>
    <div className="shopcard"><h3><b>3</b>Trace & remove</h3><p>Shaped rim faces the joint. Trace the thin inside lip with a fine marker. Remove before machining.</p></div>
  </div>}
  {opt.ring?<Hint>This ring checks the bore and printer compensation. It has no tracing edge. Test on the actual stock before printing the full guide.</Hint>:<Hint warning={p.approximation}>{p.approximation?'This contour uses a local profile approximation. ':''}Check against a wrap or receiver on an offcut first. Radial clearance, printer shrinkage and line width affect the trace.</Hint>}
 </>
}

