import React,{useState,useEffect,useMemo} from 'react'
import {ArrowDown,RotateCcw,Activity,Play,Pause,RefreshCw,Table2,Check,FileDown} from 'lucide-react'
import {ModalBox,Button,IconButton,Segment,Hint,NumberBox,Select,Stat,Metric,StandardSelect,Switch} from './Controls'
import {useV} from './studio'
import {Doc,V,G,Solution,Scene,series,profile,activeIds} from './types'
import {pt,off,rot,sub,add,dist,fmt,compact,signed,clamp,linePath,vec,unit,mul} from './math'
import {rpc,errorText} from './bridge'
import {Disc,Line} from './RunningGear'
import {SwapReview} from './Swap'
import {selectedPart} from './partData'
export type ForkTrial={ac:number,rake:number,travel:number,sag:number,crownDepth:number,frontDia:number,rearDia:number,frontTire:number,rearTire:number}
export type Stage={compression:number,percent:number,axle:V,closest:V,pitch:number,headAngle:number,seatAngle:number,bbHeight:number,pedalGround:number,drop:number,wheelbase:number,trail:number,reach:number,stack:number,gripX:number,gripY:number,saddleY:number,frontCenter:number,axleToCrown:number,frontGap:number|null,crownGap:number,seatGap:number,shellGap:number|null}
export type Curve=Omit<ForkTrial,'frontTire'|'rearTire'>&{rows:Stage[],sagged:Stage,extended:Stage,bottom:Stage,minGap:Stage}
export function baseTrial({doc,s}:Scene):ForkTrial{
 const g=doc.design.g,load=g.forkType==='suspension'
 return {ac:s.m.forkAC,rake:g.rake,travel:load?g.travel:0,sag:load?g.sag:0,crownDepth:g.crownDepth,frontDia:g.frontDia,rearDia:g.rearDia,frontTire:g.frontTire,rearTire:g.rearTire}
}
export const calculateTravel=(doc:Doc,args:Partial<ForkTrial>={},steps=10)=>rpc<Curve>('travel_curve',{design:doc.design,...args,steps})
export const curveKeys=[
 ['headAngle','Head angle','°'],['seatAngle','Seat angle','°'],['trail','Trail','mm'],['bbHeight','BB height','mm'],['pedalGround','Pedal gap','mm'],['wheelbase','Wheelbase','mm'],
 ['reach','Reach','mm'],['stack','Stack','mm'],['frontCenter','Front-center','mm'],['frontGap','Tire to DT','mm'],['crownGap','Tire to crown','mm'],['seatGap','Rear tire to ST','mm'],['shellGap','Rear tire to BB','mm']
] as const
function TravelPicture({scene,curve,show,both}:{scene:Scene,curve:Curve,show:Stage,both:boolean}){
 const {doc,s}=scene,{p,m}=s,g=doc.design.g,r=curve.rearDia/2,f=curve.frontDia/2
 const ground=-r
 const position=(a:Stage,v:V)=>rot(sub(v,p.rear),a.pitch)
 const states=[curve.extended,curve.bottom,show]
 const x=-r-50,xmax=Math.max(...states.map(a=>a.wheelbase))+f+50
 const high=Math.max(f*2-r,r,...states.map(a=>position(a,p.saddle).y),...states.map(a=>position(a,p.hands).y))+66
 const width=xmax-x,height=high-ground+45
 const ids=activeIds(doc.design,s).filter(k=>k!=='bb'&&!k.endsWith('L'))
 const render=(a:Stage,ghost=false)=>{
   const q=(v:V)=>position(a,v),bb=q(p.bb),front=q(a.axle)
   const color=ghost?(a===curve.extended?'#82a4ce':'#cc9146'):'#245ca7',edge=ghost?color:'#344e6d'
   const wheel=(o:V,r:number)=><g>
    <Disc p={o} r={r} w={ghost?4:6} stroke={edge}/>
    {!ghost&&<>
      <Disc p={o} r={r-19} w={30} stroke="#d6e2f0"/>
      <Disc p={o} r={r-49} w={6} stroke={edge}/>
      {Array.from({length:12},(_,i)=><Line key={i} a={o} b={add(o,vec(30*i,r-50))} w={2} c="#aabdd6"/>)}
      <Disc p={o} r={22} fill="white" stroke={edge} w={7}/>
    </>}
   </g>
   return <g opacity={ghost?.8:1} strokeDasharray={ghost?'12 6':undefined}>
    {!ghost&&wheel(pt(0,0),r)}
    {wheel(front,f)}
    {ids.map(id=>{
      const model=s.tubes[id],points=model.stations.map(e=>q(e.p))
      const w=profile(doc.design,id).h
      return <path key={id} d={linePath(points)} fill="none" strokeLinecap="round" strokeLinejoin="round" stroke={color} strokeWidth={ghost?5:Math.max(14,w*.87)}/>
    })}
    <Line a={q(p.crown)} b={front} w={ghost?6:31} c={edge}/>
    <Line a={q(p.stTop)} b={q(p.post)} w={ghost?4:19} c={edge}/>
    <Line a={off(q(p.saddle),-110,0)} b={off(q(p.saddle),115,0)} w={ghost?4:20} c={edge}/>
    <Line a={q(p.htTop)} b={q(p.stemBase)} w={ghost?4:18} c={edge}/>
    <Line a={q(p.stemBase)} b={q(p.bar)} w={ghost?4:18} c={edge}/>
    <Disc p={bb} r={ghost?22:34} stroke={edge} w={ghost?5:12} fill={ghost?'none':'#fff'}/>
    {!ghost&&<>
      <Line a={bb} b={off(bb,0,-g.crank)} c="#2d4054" w={18}/>
      <Line a={off(bb,-43,-g.crank-g.pedalStack/2)} b={off(bb,43,-g.crank-g.pedalStack/2)} w={g.pedalStack} c="#e47d31"/>
      <Line a={q(p.htTop)} b={pt(front.x+a.trail,ground)} c="#5e90d5" w={4} strokeDasharray="12 9"/>
      <Line a={pt(front.x,ground)} b={pt(front.x+a.trail,ground)} c="#e58339" w={13}/>
      {a.frontGap!==null&&<Line a={q(a.closest)} b={add(front,mul(unit(sub(q(a.closest),front)),f))} w={10} c={a.frontGap<g.minGap?'#bc3535':'#1b9a87'}/>}
    </>}
   </g>
 }
 return <svg className="travelgraph" viewBox={`${x} ${-high} ${width} ${height}`} aria-label="Fixed-frame fork travel and tire clearance">
   <g transform="scale(1 -1)">
    <Line a={pt(x,ground)} b={pt(xmax,ground)} c="#92a9c2" w={5}/>
    {render(show)}
    {both&&curve.travel>0&&[curve.extended,curve.bottom].map((a,i)=>a.compression===show.compression?null:<g key={i}>{render(a,true)}</g>)}
   </g>
 </svg>
}



export function TravelDialog(){
 const v=useV(),{doc,s,m,g}=v
 const [trial,test]=useState<ForkTrial>(baseTrial(v.data))
 const [curve,show]=useState<Curve>(),[error,fail]=useState('')
 const [both,toggle]=useState(true),[animate,play]=useState(false)
 const [mode,setMode]=useState('sagged'),[percent,position]=useState(50)
 const [preset,pick]=useState(''),[wheels,size]=useState({front:'',rear:''})
 const [review,open]=useState(false)
 const update=(changes:Partial<ForkTrial>)=>{test(t=>({...t,...changes}));play(false)}
 const choose=(n:string)=>{
   const t=series('fork').find(q=>q.id===n)?.g
   if(t){update({ac:t.forkMode==='axial'?Math.hypot(t.forkLength!,t.rake!):t.forkLength,rake:t.rake,travel:t.travel,sag:t.sag,crownDepth:t.crownDepth});pick(n)}
 }
 const reset=()=>{test(baseTrial(v.data));size({front:'',rear:''});pick('');play(false);setMode('sagged')}
 const fromWheel=(end:'front'|'rear',id:string)=>{
   const tire=series('wheel').find(c=>c.id===id) as any
   if(tire){size({...wheels,[end]:id});update({[end+'Dia']:tire.dia,[end+'Tire']:tire.tire})}
 }
 useEffect(()=>{
   let live=true
   const timer=setTimeout(()=>calculateTravel(doc,trial,100).then(res=>{if(live){fail('');show(res)}}).catch(e=>{if(live){fail(errorText(e));show(undefined)}}),40)
   return()=>{live=false;clearTimeout(timer)}
 },[trial,doc])
 useEffect(()=>{
   if(!animate)return
   setMode('custom')
   let i=0,origin=performance.now(),last=0
   const tick=(t:number)=>{
     if(t-last>27){position(Math.round(50-50*Math.cos((t-origin)/600)));last=t}
     i=requestAnimationFrame(tick)
   }
   i=requestAnimationFrame(tick)
   return()=>cancelAnimationFrame(i)
 },[animate])
 const stage=curve&&(mode==='extended'?curve.extended:mode==='bottom'?curve.bottom:mode==='sagged'?curve.sagged:curve.rows[percent]||curve.extended)
 const changed=!!(preset||wheels.front||wheels.rear)||Object.entries(baseTrial(v.data)).some(([n,k])=>trial[n as keyof ForkTrial]!==k)
 const chooseStage=(n:string)=>{play(false);setMode(n)}
 const currentName=selectedPart(doc,'fork').label
 const change=(k:keyof ForkTrial,label:string,min=0)=><NumberBox v={trial[k]} set={n=>update({[k]:n})} min={min} label={label}/>
 if(review)return <SwapReview trial={trial} preset={preset} wheels={wheels} back={()=>open(false)}/>
 return <ModalBox units wide extra="sagDialog" title="Fork travel & wheel swaps" tag="Hardtail · fixed frame" foot={<>
   <span className="minor">{changed?'Preview only · your design is unchanged':currentName}</span><span className="grow"/>
   <Button icon={RotateCcw} onClick={reset}>Restore design</Button>
   <Button kind={changed?'':'primary'} onClick={v.dismiss}>Done</Button>
   {changed&&<Button kind="primary" icon={Table2} onClick={()=>{play(false);open(true)}} disabled={!curve||!!error}>Review swap</Button>}</>}>
  <div className="saglayout">
   <div className="sagconfig">
    <StandardSelect category="fork" label="Try a different fork" value={preset} onPick={choose} live={false} custom="Current or custom"/>
    {change('ac','Axle to crown',1)}
    {change('rake','Offset',-100)}
    {change('travel','Travel')}
    {change('sag','Rider sag')}
    {change('crownDepth','Crown depth')}
    <div className="overline">Tire size · mm</div>
    {(['front','rear'] as const).map(end=><React.Fragment key={end}>
      <StandardSelect category={end} value={wheels[end]} custom={end==='front'?'Current front tire':'Current rear tire'} onPick={n=>fromWheel(end,n)}/>
      {change(end==='front'?'frontDia':'rearDia',end==='front'?'Front tire OD':'Rear tire OD',1)}
      {change(end==='front'?'frontTire':'rearTire',end==='front'?'Front width':'Rear width',1)}
    </React.Fragment>)}
    <Hint>Review the swap at sag to check rear tire width against the stays. Confirm hardware fit separately.</Hint>
   </div>
   <div className="travelbody">{error?<Hint warning>{error}</Hint>:curve&&stage&&<>
     <div className="travelhead"><Segment label="Travel position" options={[['extended','Extended'],['sagged','At sag'],['custom','Slider'],['bottom','Bottom out']]} value={mode} onChange={chooseStage}/>
     <Switch value={both} set={toggle} label="Overlay limits"/></div>
     <div className="travelblock">
       <div className="travelmain">
         <TravelPicture scene={v.data} curve={curve} show={stage} both={both}/>
         <div className="travelslider">
          <IconButton icon={animate?Pause:Play} title={animate?'Pause fork cycle':'Play fork cycle'} disabled={!curve.travel} onClick={()=>play(!animate)}/>
          <input type="range" aria-label="Compression percent" min="0" max="100" step={1} disabled={!curve.travel} value={Math.round(stage.percent)} onChange={e=>{chooseStage('custom');position(+e.target.value)}}/>
          <b>{fmt(stage.compression)} mm</b>
         </div>
       </div>
       <div className="traveldims">
        <Metric name="Head angle" value={stage.headAngle} digits={2} unit="°" highlight/>
        <Metric name="BB height" value={stage.bbHeight}/>
        <Metric name="Trail" value={stage.trail}/>
        <Metric name="Pedal gap" value={stage.pedalGround}/>
       </div>
     </div>
     <div className="traveltable"><table className="table"><thead><tr><th>Position · mm</th>
      <th>Design</th><th>Extended</th><th>At sag</th><th>Bottom out</th><th>Selected</th><th>Δ design</th></tr></thead>
      <tbody>{curveKeys.map(([key,label,unit])=>{
        const ref=key==='seatGap'?m.seatTireGap:key==='shellGap'?m.bbTireGap:key==='crownGap'?m.forkAC-g.frontDia/2-g.crownDepth+(Math.hypot(m.forkSagged,g.rake)-m.forkAC):m[key]
        const warn=(n:number|null)=>n!==null&&((key==='pedalGround'&&n<0)||(['frontGap','crownGap','seatGap','shellGap'].includes(key)&&n<g.minGap))
        const digits=unit==='°'?2:1
        return <tr key={key}><td>{label}{unit==='°'?' °':''}</td><td>{fmt(ref,digits)}</td>{[curve.extended,curve.sagged,curve.bottom,stage].map((r,i)=><td key={i} className={warn(r[key])?'alert':''}>{r[key]===null?'—':fmt(r[key]!,digits)}</td>)}<td>{stage[key]===null?'—':signed(stage[key]!-ref,digits)}</td></tr>
      })}</tbody></table></div>
     <Hint warning={curve.bottom.crownGap<g.minGap||(curve.minGap.frontGap??Infinity)<g.minGap||curve.bottom.pedalGround<0||Math.min(curve.bottom.seatGap,curve.bottom.shellGap??Infinity)<g.minGap}>Minimum sampled gaps · down tube {curve.minGap.frontGap===null?'—':fmt(curve.minGap.frontGap)+' mm'} · crown {fmt(curve.bottom.crownGap)} mm · seat tube {fmt(curve.bottom.seatGap)} mm{curve.bottom.shellGap!=null?' · BB '+fmt(curve.bottom.shellGap)+' mm':''}. Check the complete tire envelope before building.</Hint>
   </>}</div>
  </div>
 </ModalBox>
}
