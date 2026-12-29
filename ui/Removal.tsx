import React,{useEffect,useRef,useState} from 'react'
import {ArrowUpRight,Pause,Play,RotateCcw,X} from 'lucide-react'
import {Button,IconButton,NumberBox} from './Controls'
import {compactU} from './math'
import {errorText,rpc} from './bridge'
import {useV} from './studio'
import type {Mount,Scene} from './types'
import './removal.css'

type Limit={at:number,nearest:string}
type Pull={travel:number,target:number,seated:number,gap:number,nearest:string,contact:Limit|null,margin:Limit|null,incomplete:boolean}

// The animated load never edits a mount, even on a locked frame. A builder
// explicitly chooses whether to transfer the trial back to the Slide out field.
export function useRemoval(scene:Scene,current:boolean,i:number,q:Mount|undefined,target:number,apply:(mm:number)=>void){
 const {prefs}=useV()
 const [which,show]=useState<number>()
 const [custom,change]=useState<number>()
 const [result,report]=useState<Pull>(),[error,fail]=useState('')
 const [at,seek]=useState(0),[playing,play]=useState(false)
 const from=useRef(0),done=useRef(0)
 const available=q?.enabled&&q.cargo&&(!q.load||q.load==='bottle'||q.load==='keg')
 const enabled=available&&which===i
 // Suggested trial covers the illustrated cage. A saved slide-out setting takes priority.
 const draft=available?(q.extract||Math.min(1000,Math.max(q.length*.63,q.base+(q.count-1)*q.pitch))):0
 const travel=enabled?(custom??draft):0
 const num=(n:number)=>compactU(n,prefs.unit,prefs.digits)
 const mm=(n:number)=>num(n)+' '+prefs.unit
 const pause=(n:number)=>{play(false);seek(n)}
 function toggle(){
   if(!result)return
   if(playing){play(false);return}
   const limit=result.contact?.at??result.travel
   // Pause at the first collision. A deliberate second play lets the user
   // see where the interference occurs farther along the proposed path.
   from.current=at>=result.travel-.001?0:at
   done.current=from.current<limit-.001?limit:result.travel
   seek(from.current);play(true)
 }
 useEffect(()=>{
   if(!available||which!==i){show(undefined);change(undefined)}
 },[i,available])
 useEffect(()=>{
   pause(0);report(undefined);fail('')
   if(!enabled||!current||!travel)return
   if(!scene.s.mounts[i]?.envelope){fail('Resolve the row placement first.');return}
   let live=true
   rpc<Pull>('cargo_pull',{design:scene.doc.design,row:i+1,target,removal:travel}).then(data=>{
     if(live)report(data)
   }).catch(e=>{if(live)fail(errorText(e))})
   return ()=>{live=false}
 },[scene,i,target,current,enabled,travel])
 useEffect(()=>{
   if(!playing||!result)return
   let frame=0,start:number|undefined
   const tick=(time:number)=>{
     start??=time
     const duration=Math.max(420,1850*(done.current-from.current)/result.travel)
     const fraction=Math.min(1,(time-start)/duration)
     seek(from.current+(done.current-from.current)*fraction)
     if(fraction<1)frame=requestAnimationFrame(tick)
     else play(false)
   }
   frame=requestAnimationFrame(tick)
   return ()=>cancelAnimationFrame(frame)
 },[playing,result])
 const ready=!!(current&&result&&result.travel===travel&&enabled)
 const point=ready?at:0
 const touch=ready&&result.contact!=null&&point>=result.contact.at-1e-6
 const tight=ready&&result.margin!=null&&point>=result.margin.at-1e-6
 const issue=result?.contact??result?.margin
 const status=result?result.contact?'Envelope contact at '+mm(result.contact.at)+' · '+result.contact.nearest:
   result.margin?'Below '+mm(target)+' after '+mm(result.margin.at)+' · '+result.margin.nearest:
   mm(result.gap)+' minimum · '+result.nearest:''
 const pct=(n:number)=>Math.min(100,100*n/Math.max(.001,travel))+'%'
 const described=result?.incomplete?'Rear travel unavailable. Verify moving clearance.':
   result?.contact&&result.margin&&result.target>.01?'Below '+mm(result.target)+' at '+mm(result.margin.at)+' · '+result.margin.nearest+'. Drag to inspect.':
   result?.contact?'Stops at contact. Drag the slider to inspect beyond it.':
   'Straight pull with the other loads seated. Check cage release on the bike.'
 const button=available&&!enabled&&<button className="pullOpen" onClick={()=>{change(undefined);show(i)}}><ArrowUpRight size={14}/>Check removal</button>
 const controls=enabled&&<section className="pullStudy" aria-label="Removal preview">
   <div className="pullHeader">
     <strong>Straight pull</strong>
     <NumberBox min={.1} max={1000} v={travel} label="Test distance" set={change}/>
     <IconButton title="Close removal" icon={X} onClick={()=>show(undefined)}/>
   </div>
   <div className="pullPlayback">
     <IconButton title={playing?'Pause removal':'Play removal'} icon={playing?Pause:Play} disabled={!ready||result?.contact?.at===0&&point===0} onClick={toggle}/>
     <div className="pullProgress">
       <div className="pullStrip">
         {result?.margin&&<span className="pullTight" style={{left:pct(result.margin.at)}}/>}
         {result?.contact&&<span className="pullHit" style={{left:pct(result.contact.at)}}/>}
       </div>
       <input type="range" min={0} max={travel} step="any" value={point} aria-label="Removal distance" aria-valuetext={mm(point)} disabled={!ready} onChange={e=>pause(+e.target.value)}/>
     </div>
     <output>{mm(point)}</output>
     <IconButton title="Reseat bottle" icon={RotateCcw} disabled={!ready} onClick={()=>pause(0)}/>
   </div>
   <div className="pullReport" data-issue={!!issue||!!error||!!result?.incomplete}>
      <div><b role="status">{error||(!ready?'Checking path…':status)}</b>
      {ready&&<small>{described}</small>}</div>
      {ready&&issue&&<button className="textlink" onClick={()=>pause(issue.at)}>Go to limit</button>}
   </div>
   {ready&&q&&<div className="pullReserve">
     <small>{q.extract===travel?'Slide out matches this distance':q.extract?'Current slide out · '+mm(q.extract):'Trial only · no slide out reserved'}</small>
     {q.extract!==travel&&!scene.doc.setups?.locked&&<Button onClick={()=>apply(travel)}>Use as slide out</Button>}
   </div>}
 </section>
 return {button,controls,point,travel,selected:!!enabled,tight,touch}
}
