import React,{useEffect,useState} from 'react'
import {ArrowRight,Check,Crosshair,RotateCcw,Ruler} from 'lucide-react'
import {Button,ModalBox,Segment,NumberBox,Hint,Switch} from './Controls'
import {G,Issue,Patch,Solution,V} from './types'
import {rpc,errorText} from './bridge'
import {useV} from './studio'
import {pt,rot,add,vec,sub,polar,fmt,signed} from './math'
import './rails.css'
type RailField='saddleRailX'|'saddleRailAngle'|'saddleRefX'|'saddleRefY'|'saddleDepth'|'saddleTilt'|'postSetback'|'saddleShift'
type Trial={measurements:Record<string,number>,change:Record<string,number>,points:Record<string,V>,slide:number,marked:boolean,withinLimits:boolean,limits:null|{minimum:number,maximum:number,remaining:number},patch:Patch,issues:Issue[]}
const initial=(g:G)=>({postSetback:g.postSetback,saddleRailAngle:g.saddleRailAngle,saddleRailX:g.saddleRailX,saddleDepth:g.saddleDepth,saddleTilt:g.saddleTilt,saddleRefX:g.saddleRefX,saddleRefY:g.saddleRefY,saddleShift:g.saddleShift})

function Profile({old,next,length,params}:{old:Solution,next:Trial,length:number,params:Pick<G,RailField>}){
 const q=next.points,blue='#2267dd',dark='#253c55',orange='#c27416'
 const a=params.saddleTilt,angle=a+params.saddleRailAngle
 const contact=q.saddle
 const base=q.saddleBase
 const f=(k:number,y=0)=>add(base,rot(pt(length*k,y),a))
 const along=(x:number)=>polar(q.clamp,angle,x)
 const down=polar(q.post,360-next.measurements.seatAngle,130)
 const deck=[f(-.51),f(-.35,4),f(-.21,-2),f(.1,-2),f(.5,-1)]
 const under=[f(.5,-12),f(.15,-15),f(-.37,-20),f(-.51,-8)]
 const limits=next.limits
 const bound=[old.p.saddle,old.p.clamp,old.p.post,down,...deck,...under,q.post,q.clamp,contact,...(limits?[along(next.slide-limits.minimum),along(next.slide-limits.maximum)]:[])]
 const xx=bound.map(p=>p.x),yy=bound.map(p=>p.y)
 const left=Math.min(...xx),right=Math.max(...xx),top=Math.max(...yy),bt=Math.min(...yy)
 const scale=Math.min(488/Math.max(180,right-left),204/Math.max(110,top-bt))
 const x=(p:V)=>290+(p.x-(left+right)/2)*scale,y=(p:V)=>149-(p.y-(top+bt)/2)*scale
 const coord=(p:V)=>[x(p),y(p)].join(' ')
 const line=(p:V,r:V,color:string,w=1,dash='')=><line x1={x(p)} x2={x(r)} y1={y(p)} y2={y(r)} stroke={color} strokeWidth={w} strokeDasharray={dash}/>
 const dot=(p:V,c:string,r=5)=><circle cx={x(p)} cy={y(p)} r={r} fill={c} stroke="#fff" strokeWidth="1.65"/>
 const back=old.p.saddle
 const low=along(-39),high=along(39)
 const start=f(-.35,-13),end=f(.32,-10)
 return <svg className="railSketch" role="img" aria-label="Trial saddle, rail clamp and seatpost from the drive side" viewBox="0 0 580 300">
  <text x={16} y={20} fill="#5e748d" fontSize={10} fontWeight={620}>DRIVE SIDE</text>
  <text x={563} y={20} textAnchor="end" fill="#5e748d" fontSize={11}>Front →</text>
  {line(old.p.post,old.p.clamp,'#a6b4c3',2,'6 4')}
  {line(old.p.clamp,back,'#98a7b7',1.7,'6 4')}
  {line(down,q.post,'#465c76',Math.min(28,24*scale))}
  {line(down,q.post,'#72849a',Math.min(15,13*scale))}
  {line(q.post,polar(q.post,180-next.measurements.seatAngle,120),'#7e94ae',1.1,'5 3')}
  {line(polar(q.post,360-next.measurements.seatAngle,15),q.clamp,dark,16)}
  <path d={'M'+coord(start)+' Q'+coord(along(-57))+' '+coord(low)+' L'+coord(high)+' Q'+coord(along(57))+' '+coord(end)} fill="none" stroke="#617388" strokeWidth={5} strokeLinecap="round"/>
  {limits&&line(along(next.slide-limits.minimum),along(next.slide-limits.maximum),next.withinLimits?'#0a9875':'#c65222',8)}
  <path d={'M'+deck.map(coord).join(' L')+' L'+under.map(coord).join(' L')+'Z'} fill="#e3efff" stroke={blue} strokeWidth={1.6} strokeLinejoin="round"/>
  {line(q.clamp,contact,orange,1.4,'4 3')}
  {line(along(-16),along(16),dark,13)}
  {dot(q.clamp,orange)}{dot(q.post,'#fff',2)}
  <circle cx={x(back)} cy={y(back)} r={8} fill="none" stroke="#7891a9" strokeWidth="1.6" strokeDasharray="3 2"/>
  {dot(contact,blue,5)}
  <path d={'M'+x(contact)+' '+(y(contact)-14)+'v28m-14 -14h28'} stroke={blue} strokeWidth="1.1"/>
  <g fontSize={11.5} fontWeight={560}>
   <text x={x(contact)} y={y(contact)-20} textAnchor="middle" fill={blue} stroke="#f7faff" strokeWidth="3" paintOrder="stroke">Fit point</text>
   <path d={'M'+(x(q.clamp)-5)+' '+(y(q.clamp)+5)+' l-18 22 h-16'} stroke="#ac6c13" strokeWidth="1.3" fill="none"/>
   <text x={x(q.clamp)-43} y={y(q.clamp)+31} fill="#835008" textAnchor="end" paintOrder="stroke" stroke="#f7faff" strokeWidth="3">Rail clamp</text>
   <text x="16" y="284" fill="#607995">Dashed circle · existing fit point</text>
   <text x="563" y="284" fill={blue} textAnchor="end">Slide  {signed(next.slide,2)} mm</text>
  </g>
 </svg>
}
export function RailFit(){
 const v=useV(),{doc,g,m,s}=v
 const [params,edit]=useState(()=>initial(g))
 const [how,mode]=useState('slide'),[marked,enable]=useState(g.saddleLimits)
 const [min,start]=useState(g.saddleMinSlide),[max,end]=useState(g.saddleMaxSlide)
 const [targetX,x]=useState(m.saddleX),[targetY,y]=useState(m.saddleY)
 const [trial,set]=useState<Trial>(),[error,problem]=useState(''),[busy,work]=useState(false)
 useEffect(()=>{
  let active=true
  problem('');set(undefined)
  rpc<Trial>('saddle_trial',{design:doc.design,...params,useLimits:marked,...(marked?{minimum:min,maximum:max}:{}),...(how==='hold'?{holdContact:true,targetX,targetY}:{})})
  .then(row=>{if(active)set(row)}).catch(e=>{if(active)problem(errorText(e))})
  return()=>{active=false}
 },[doc,params,marked,min,max,targetX,targetY,how])
 const reset=()=>{edit(initial(g));x(m.saddleX);y(m.saddleY);mode('slide');enable(g.saddleLimits);start(g.saddleMinSlide);end(g.saddleMaxSlide)}
 const setMode=(s:string)=>{
   if(s==='slide'&&trial)edit(p=>({...p,saddleShift:trial.slide}))
   mode(s)
 }
 const apply=async()=>{
  if(!trial?.withinLimits||busy)return
  work(true)
  try{await v.patch(trial.patch);v.dismiss()}finally{work(false)}
 }
 const n=(key:RailField,label:string,help:string,low=-500,high=500,unit='mm')=>
  <NumberBox label={label} v={params[key]} set={n=>edit(w=>({...w,[key]:n}))} min={low} max={high} help={help} unit={unit}/>
 const rows=[['saddleX','Fit point X'],['saddleY','Fit point Y'],['rideRailHeight','Clamp to rails'],['postInsertion','In the tube'],['seatAngle','Seat angle'],['compartment','Saddle to bar']]
 if(trial&&Math.max(Math.abs(trial.change.reach),Math.abs(trial.change.stack))>.001)rows.push(['reach','Reach'],['stack','Stack'])
 return <ModalBox units title="Saddle rail layout" tag="Fit   /   Trial on this bike   ·   mm" extra="railLab" foot={<>
    <Button icon={RotateCcw} onClick={reset}>Reset</Button>
    <div className="grow"/>
    <Button onClick={v.dismiss}>Cancel</Button>
    <Button kind="primary" icon={Check} onClick={apply} disabled={!trial?.withinLimits||busy}>Apply rail layout</Button>
 </>}>
  <div className="railCols">
   <div className="scroll railInputs">
    <Segment value={how} onChange={setMode} label="Rail adjustment method" options={[['slide','Set slide',Ruler],['hold','Match fit point',Crosshair]]}/>
    {how==='hold'?<>
      <NumberBox v={targetX} set={x} label="Target X" min={-2000} max={1000}/>
      <NumberBox v={targetY} set={y} label="Target Y" min={1} max={2500}/>
      <button className="textlink" onClick={()=>{x(m.saddleX);y(m.saddleY)}}>Use current X and Y</button>
      <small>Coordinates from the BB, forward and up. Solves rail slide at the current seat angle and switches to BB-to-saddle height.</small>
    </>:n('saddleShift','Rail slide','Forward movement of the saddle along the pitched rail, measured from its zero mark.')}
    <h3>Post and saddle</h3>
    {n('postSetback','Post setback','Perpendicular to the post. Positive moves the clamp behind its axis.')}
    {n('saddleTilt','Nose up','Angle of the saddle body from level.',-89,89,'°')}
    {n('saddleDepth','Deck to rail','Vertical height of the reference deck above the rail when the saddle is level and at zero slide.',1)}
    {n('saddleRailX','Deck offset X','When level at zero slide, measure from the clamp center to the deck origin. Positive points to the front wheel.')}
    {n('saddleRailAngle','Rail angle','Slope of the rails relative to the saddle deck. Positive rises toward the front wheel.',-89,89,'°')}
    <h3>Point on the deck</h3>
    {n('saddleRefX','Along deck','Offset of the fit point from the deck origin. Positive moves toward the nose.')}
    {n('saddleRefY','Above deck','Offset of the fit point perpendicular to the deck.')}
    <Switch label="Check marked limits" value={marked} set={enable} sub="Use signed limits for saddle slide, including clamp width."/>
    {marked&&<>
     <NumberBox label="Minimum slide" v={min} set={start} min={-500} max={500}/>
     <NumberBox label="Maximum slide" v={max} set={end} min={-500} max={500}/>
    </>}
   </div>
   <div className="scroll railResult">
    {error?<Hint warning>{error}</Hint>:trial?<><Profile old={s} next={trial} params={params} length={g.saddleLength}/>
    <div className={'railStatus '+(trial.marked?trial.withinLimits?'inside':'outside':'')}>
      <strong>Slide {signed(trial.slide,2)} mm</strong>
      <span>{!trial.limits?'Rail limits unchecked':trial.withinLimits?fmt(Math.max(0,trial.limits.remaining),2)+' mm to nearest limit':'Outside marked range by '+fmt(-trial.limits.remaining,2)+' mm'}</span>
    </div>
    <table className="table">
     <thead><tr><th>Reference</th><th>Current</th><th>Trial</th><th>Change</th></tr></thead>
     <tbody>{rows.map(([k,name])=><tr key={k}><td>{name}{k==='seatAngle'?' · °':''}</td><td>{fmt(m[k],2)}</td><td><b>{fmt(trial.measurements[k],2)}</b></td><td>{signed(Math.abs(trial.change[k])<.005?0:trial.change[k],2)}</td></tr>)}</tbody>
    </table>
    {trial.issues.filter(q=>q.area==='fit'||q.level==='error').slice(0,3).map((q,i)=><Hint key={i} warning>{q.text}</Hint>)}
    {Math.abs(trial.change.seatAngle)>.002||rows.length>6?<Hint warning>The selected constraints move the frame. Review the angle, reach and stack before applying.</Hint>:null}
    <small>Measured rail layout. The profile is schematic. Check the actual markings, deck offsets, clamp, insertion and post clearance.</small>
    </>:<div className="minor">Checking the position…</div>}
   </div>
  </div>
 </ModalBox>
}