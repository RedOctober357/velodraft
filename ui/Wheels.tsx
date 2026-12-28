import React,{useState} from 'react'
import {ArrowRight,ArrowLeftRight,ArrowRightLeft,CircleDot,Crosshair,Copy,ChevronsLeftRight,SlidersHorizontal,RotateCcw,Check,Ruler,Eye,Printer,ZoomIn} from 'lucide-react'
import {useV} from './studio'
import {Num,NumberBox,Section,Metric,Stat,Button,IconButton,Select,StandardSelect,Segment,ModalBox,Hint,Switch} from './Controls'
import {G,Choices,NumberKey,Scene,series} from './types'
import {FamilySelect} from './Tubes'
import {fmt,fmtU,compact,clamp,signed,cos,sin,pt} from './math'
import {WheelSide,selectedPart} from './partData'
import {PartWarnings,Quick,Jump,ListSetting,DriveHubs} from './Parts'
export function wheelEnd(topic:string):WheelSide{return topic==='Front'?'front':'rear'}
export const opposite=(end:WheelSide)=>end==='front'?'rear':'front'
export function wheelFields({doc,s}:Scene,end:WheelSide){
 const g=doc.design.g,m=s.m,front=end==='front'
 const axle=g[`${end}Axle`],old=front?g.frontHub:g.hubWidth
 const erd=g[`${end}Erd`],rim=g[`${end}Rim`],bsd=g[`${end}Bsd`],dia=g[`${end}Dia`],tire=g[`${end}Tire`],rimWidth=g[`${end}RimWidth`]
 const count=g[`${end}Spokes`],offset=g[`${end}RimOffset`]
 const fd=g[`${end}Fd`],fn=g[`${end}Fn`],pd=g[`${end}Pd`],pn=g[`${end}Pn`],adjust=g[`${end}SpokeAdjust`]
 const cross=g[`${end}Cross`],custom=g[`${end}CrossNd`],other=custom<0?cross:custom
 const spoked=g[`${end}Pattern`]==='spokes'
 const tension=m[end+'TensionRatio']
 const valid=fd<old/2&&fn<old/2&&fd-offset>0&&fn+offset>0&&erd>Math.max(pd,pn)&&erd<=bsd+2&&Math.max(cross,other)<=count/8&&count%2===0&&Number.isInteger(cross)&&Number.isInteger(other)
 const rotor=g[`${end}Rotor`],disc=g.brakes==='disc'
 return {end,front,m,g,axle,old,erd,rim,bsd,dia,tire,rimWidth,count,offset,fd,fn,pd,pn,adjust,cross,custom,other,spoked,tension,valid,disc,rotor}
}
function Lacing({end}:{end:WheelSide}){
 const v=useV(),{g,geo}=v,st=wheelFields(v.data,end)
 const {cross,custom}=st
 return <>
   <Num k={`${end}Erd`} label="ERD" min={1} help="Effective rim diameter at the nipple reference. Measure with your chosen nipples."/>
   <Num k={`${end}RimOffset`} label="Rim offset" min={-100} max={100} step={.5} help="Spoke bed offset from wheel center. Positive toward the drive side, negative toward the non-drive side."/>
   <Num k={`${end}Spokes`} label="Spokes" min={2} max={144} digits={0} unit="" step={2}/>
   <Quick k={`${end}Spokes`} values={[20,24,28,32,36,40,48]}/>
   <Num k={`${end}Cross`} label={custom<0?'Both sides':'Drive crossings'} min={0} max={8} unit="×" digits={0}/>
   <Switch label="Same crossings" value={custom<0} set={n=>geo({[end+'CrossNd']:n?-1:cross})}/>
   {custom>=0&&<Num k={`${end}CrossNd`} label="Non-drive" min={0} max={8} unit="×" digits={0}/>}
   <Num k={`${end}SpokeAdjust`} label="Length adjust" min={-20} max={20} step={.1} help="Builder correction applied to both sides after computing the straight spoke length."/>
 </>
}
function Flanges({end}:{end:WheelSide}){
 return <>
   <Num k={`${end}Fd`} label="DS to center" min={.1}/>
   <Num k={`${end}Fn`} label="NDS to center" min={.1}/>
   <Num k={`${end}Pd`} label="DS hole circle" min={1}/>
   <Num k={`${end}Pn`} label="NDS hole circle" min={1}/>
 </>
}
export function Wheels(){
 const v=useV(),{g,m,geo,doc,topic,prefs}=v
 const end=wheelEnd(topic),dest=opposite(end),front=end==='front'
 const [together,both]=useState(false)
 const {bsd,dia,tire,spoked,tension,valid}=wheelFields(v.data,end)
 const patch=(key:string,value:number)=>geo({[end+key]:value,...(together?{[dest+key]:value,...(key==='Dia'?{[dest+'Bsd']:bsd,[dest+'Erd']:g[`${end}Erd`]}:{})}:{})})
 const apply=(id:string)=>v.patch({choices:{[end]:id,...(together?{[dest]:id}:{})}})
 const copy=()=>{
   const fields=Object.fromEntries(['Bsd','Dia','Tire','Rim','RimWidth','Erd','RimOffset','Pattern','Spokes'].map(k=>[dest+k,g[end+k as keyof G]]))
   const id=doc.hardware.choices?.[end]
   v.patch({g:fields,choices:id?{[dest]:id}:undefined})
 }
 const choice=selectedPart(doc,end)
 const setWheel=(side:WheelSide)=>v.setTopic(side==='front'?'Front':'Rear')
 return <>
  <div className="partselect"><Segment label="Edit wheel" value={end} options={[['front','Front'],['rear','Rear']]} onChange={setWheel}/></div>
  <div key={end}>
   <Section name="Tire & wheel">
    <Switch label="Apply tire & rim to both" value={together} set={both}/>
    <StandardSelect category={end} custom="Choose a wheel" value={choice.id} live onPick={apply}/>
    {choice.changed&&choice.id&&<div className="presetedit"><span title={choice.fields.join(', ')}>Edited dimensions</span><button onClick={()=>apply(choice.id!)}>Restore preset</button></div>}
    <NumberBox label="Bead seat (BSD)" v={bsd} min={40} set={n=>{
      const data={[end+'Bsd']:n,[end+'Dia']:n+dia-bsd,[end+'Erd']:Math.max(1,g[`${end}Erd`]+n-bsd)}
      geo(together?{...data,[dest+'Bsd']:n,[dest+'Dia']:n+dia-bsd,[dest+'Erd']:data[end+'Erd']}:data)
    }} convert={prefs.unit} help="Changes rim size and keeps the current casing height and BSD to ERD difference."/>
    <NumberBox label="Outside diameter" v={dia} min={bsd+.1} set={n=>patch('Dia',n)} convert={prefs.unit}/>
    <NumberBox label="Casing height" v={(dia-bsd)/2} min={.1} set={n=>patch('Dia',bsd+n*2)} convert={prefs.unit}/>
    <NumberBox label="Tire width" v={tire} min={1} set={n=>patch('Tire',n)} convert={prefs.unit}/>
    <Stat label="Tire width · in" n={fmt(tire/25.4,2)} u="in"/>
    <Stat label="Circumference" n={m[end+'Circumference']}/>
    <Hint>Preset tire heights, outside diameters and ERD are starting estimates. Enter the mounted tire and measured rim values.</Hint>
    <Button icon={Copy} onClick={copy}>Copy sizes to {dest}</Button>
    <Button icon={ArrowLeftRight} onClick={()=>v.setModal('sag')}>Preview wheel swap</Button>
   </Section>
   <Section name="Rim">
    <ListSetting label="Construction" k={`${end}Pattern`} options={[['spokes','Spoked'],['composite','Tri-spoke'],['disc','Solid disc']]}/>
    <NumberBox label="Inner width" convert={prefs.unit} v={g[`${end}RimWidth`]} min={1} set={n=>patch('RimWidth',n)}/>
    <NumberBox label="Depth" convert={prefs.unit} v={g[`${end}Rim`]} min={1} set={n=>patch('Rim',n)}/>
    {spoked&&<><Stat label="Effective rim Ø" n={g[`${end}Erd`]}/>
     <Button icon={CircleDot} onClick={()=>v.setModal('wheel')}>Wheel build & dish</Button></>}
   </Section>
   <Section name="Installed clearance">
    {front?<><Stat label="Tire to down tube" n={m.frontGap} warn={m.frontGap<g.minGap}/>
      <Stat label="Compressed gap" n={m.compressionGap} warn={m.compressionGap<g.minGap}/>
      <Stat label="Toe" n={m.toeClearance} warn={m.toeClearance<g.minGap}/>
      <PartWarnings areas={['fork']}/><Jump part="Fork">Fork compatibility</Jump></>:<>
      <Stat label="Tire to seat tube" n={m.seatTireGap} warn={m.seatTireGap<g.minGap}/>
      {g.bbPresent&&<Stat label="Tire to BB shell" n={m.bbTireGap} warn={m.bbTireGap<g.minGap}/>} 
      {v.s.motion?<Button onClick={()=>v.go('Suspension')}>Check suspension sweep</Button>:<>
      <Stat label="Chainstay" n={m.chainstayGap} warn={m.chainstayGap<g.minGap}/>
      <Stat label="Seatstay" n={m.seatstayGap} warn={m.seatstayGap<g.minGap}/>
      <Button onClick={()=>v.go('Stays')}>Stay clearance views</Button></>}</>}
   </Section>
   <Section name="Hub & axle"><DriveHubs/><Jump part="Dropouts">Frame & hanger</Jump></Section>
   {spoked&&<Section name="Spoke lengths" open={false}>
    <Lacing end={end}/><Flanges end={end}/>
    <Stat label="Drive" n={m[end+'AdjustedSpokeDS']} warn={!valid}/>
    <Stat label="Non-drive" n={m[end+'AdjustedSpokeND']} warn={!valid}/>
    <Stat label="NDS / DS tension" n={tension} u="%" warn={!valid}/>
    <PartWarnings areas={['wheels']}/>
    <Button icon={CircleDot} onClick={()=>v.setModal('wheel')}>Wheel build & dish</Button>
   </Section>}
  </div>
 </>
}
export function WheelTray(){
 const v=useV(),end=wheelEnd(v.topic)
 const {tire,dia,bsd,m,old,axle,spoked,front}=wheelFields(v.data,end)
 return <div className="overview wheeltray">
  <div className="metric"><span>{front?'Front':'Rear'} wheel</span><b>{compact(tire)}–{compact(bsd)}</b></div>
  <Metric name="Tire OD" value={dia} digits={0}/>
  <Metric name="Axle × OLD" value={compact(axle)+' × '+compact(old)}/>
  {spoked&&<><Metric name="Drive spoke" value={m[end+'AdjustedSpokeDS']}/><Metric name="Non-drive" value={m[end+'AdjustedSpokeND']}/></>}
  <Button icon={CircleDot} onClick={()=>v.setModal('wheel')}>Wheel build</Button>
 </div>
}


function DishDiagram({scene,end}:{scene:Scene,end:WheelSide}){
 const {m,g,axle,old,erd,rim,bsd,dia,tire,rimWidth,count,offset,fd,fn,pd,pn,adjust,cross,other,spoked,tension,valid,disc,rotor}=wheelFields(scene,end)
 const blue='#1c61c7',green='#128678',ink='#394c67',lt='#ccdaec'
 const x=314,cy=268,k=Math.min(211/Math.max(dia/2,old*1.7),1.1),size=Math.min(254/old,3.4)
 const toX=(value:number)=>x+size*value
 const toY=(value:number)=>cy-k*value
 const h=toY(bsd/2),b=toY(bsd/2-rim),axleR=Math.max(4,axle*k/2),high=toY(erd/2)
 const hubL=toX(-fn),hubR=toX(fd),hole=toX(offset)
 const startL=toX(-old/2),startR=toX(old/2)
 const rotorX=toX(-old/2+g.rotorOffset)
 const line=(a:number,b:number,y:number,word:string,color=ink)=> <g fill={color}>
  <path d={`M${a} ${y-4}v8M${b} ${y-4}v8M${a} ${y}H${b}`} fill="none" stroke={color}/>
  <text x={(a+b)/2} y={y-7} fontSize="12" textAnchor="middle" fontWeight={600}>{word}</text>
 </g>
 const label=(xx:number,yy:number,msg:string,tipx:number,tipy:number,c:string,anchor:'end'|'start'='start')=><g>
   <path d={`M${xx} ${yy+5} h${anchor==='start'?58:-58}L${tipx} ${tipy}`} stroke={c} strokeWidth={1} fill="none"/>
   <circle cx={tipx} cy={tipy} r={2.7} fill={c}/>
   <text x={xx} y={yy} textAnchor={anchor} fill={c} fontSize="12" fontWeight="590">{msg}</text>
 </g>
 return <svg viewBox="0 0 628 352" aria-label="Hub and spoke offset diagram from behind">
   <path d={`M${startL} 264V341M${startR} 264V341M314 40V319`} stroke="#a2b6cb" strokeDasharray="5 3"/>
   <text x="17" y="25" fontSize="11" fill={green} fontWeight="680">NON-DRIVE · LEFT</text>
   <text x="611" y="25" textAnchor="end" fontSize="11" fill={blue} fontWeight="680">DRIVE · RIGHT</text>
   <path d={`M${x-rimWidth*size/2} ${h} C${x-tire*size*.92} ${h},${x-size*tire*.58} ${toY(dia/2)-7},${x} ${toY(dia/2)-7} S${x+size*tire*.92} ${h},${x+rimWidth*size/2} ${h} Z`} fill="#c8d5e6" stroke="#465870" strokeWidth="1.6"/>
   <rect x={x-rimWidth*size/2-2} y={h-1} width={rimWidth*size+4} height={Math.max(4,b-h)} fill="#50647f" rx="3"/>
   {spoked&&<>
    <path d={`M${hubL} ${toY(pn/2)} L${hole} ${high}`} stroke={green} strokeWidth="2.6"/>
    <path d={`M${hubR} ${toY(pd/2)} L${hole} ${high}`} stroke={blue} strokeWidth="2.6"/>
    <circle cx={hole} cy={high} r={4} stroke="#32475e" strokeWidth={1.7} fill="white"/>
   </>}
   {disc&&<rect x={rotorX-size*g.rotorThick/2} y={toY(rotor/2)} width={Math.max(3,g.rotorThick*size)} height={rotor*k/2+19} rx="1.5" fill="#acbacd" stroke="#7e8ea3"/>}
   <rect x={startL} y={cy-axleR} width={old*size} height={2*axleR} fill="#97a9c2" stroke={ink} rx="1"/>
   <rect x={hubL-3} y={cy-11} width={Math.max(4,hubR-hubL+6)} height={22} rx={5} fill="#344e70"/>
   {! (end==='front')&&<rect x={hubR+5} y={cy-10} width={Math.max(1,startR-hubR-13)} height="20" rx="3" fill="#68809a"/>}
   {[[-fn,pn],[fd,pd]].map(([d,p],i)=><g key={i}>
    <rect x={toX(d)-5} y={toY(p/2)-6} width={10} height={p*k+12} rx={4} fill={i?blue:green}/>
    <circle cx={toX(d)} cy={toY(p/2)} r="2.7" fill="white"/>
    <path d={`M${toX(d)} ${toY(-p/2)+6}V311`} stroke={i?blue:green} strokeDasharray="3 3"/>
   </g>)}
   {line(startL,startR,338,'OLD  '+compact(old)+' mm')}
   {line(hubL,x,312,compact(fn),green)}
   {line(x,hubR,312,compact(fd),blue)}
   {label(22,94,'ERD  '+compact(erd),hole,high,ink)}
   {label(606,86,'Offset  '+signed(offset),hole,high,ink,'end')}
   {spoked&&label(36,154,fmt(m[end+'BraceND'],2)+'°  brace',(hubL+hole)/2,(toY(pn/2)+high)/2,green)}
   {spoked&&label(590,154,fmt(m[end+'BraceDS'],2)+'°  brace',(hubR+hole)/2,(toY(pd/2)+high)/2,blue,'end')}
   {disc&&label(21,219,'Rotor  Ø'+compact(rotor),rotorX,toY(rotor*.45),'#6c829e')}
   {label(606,224,'Axle  Ø'+compact(axle),startR,cy,ink,'end')}
 </svg>
}
export function WheelDialog(){
 const v=useV(),{g,m,topic,geo}=v,end=wheelEnd(topic)
 const {front,old,offset,count,cross,other,adjust,spoked,tension,valid,fd,fn,pd,pn,erd}=wheelFields(v.data,end)
 const alternatives=[0,...new Set([-6,-5,-4,-3,-2,-1,1,2,3,4,5,6,offset].filter(x=>x!==0))]
 const ratio=(off:number)=>{
   const d=fd-off,n=fn+off
   if(d<=0||n<=0)return NaN
   const a=Math.sqrt((erd*erd+pd*pd-2*erd*pd*cos(720*cross/count))/4+d*d)
   const b=Math.sqrt((erd*erd+pn*pn-2*erd*pn*cos(720*other/count))/4+n*n)
   return d*b/(a*n)*100
 }
 const balanced=alternatives.reduce((best,x)=>Math.abs(ratio(x)-100)<Math.abs(ratio(best)-100)?x:best,0)
 return <ModalBox units wide extra="wheelDialog" title="Wheel build & dish" tag="Rim and flange geometry · live edits" foot={<>
  <span className="minor">Offset is positive toward the drive side. Spoke model assumes equal counts per flange.</span><span className="grow"/>
  <Button icon={Check} kind="primary" onClick={v.dismiss}>Done</Button></>}>
  <div className="gearlayout">
   <div className="gearconfig">
    <Segment label="Wheel build end" value={end} options={[['front','Front'],['rear','Rear']]} onChange={n=>v.setTopic(n==='front'?'Front':'Rear')}/>
    {spoked?<><Lacing end={end}/>
     <div className="overline">Hub flanges</div>
     <Num k={front?'frontHub':'hubWidth'} label="Hub OLD" min={30}/>
     <Flanges end={end}/>
    </>:<Hint>Select a spoked wheel in the rim section to edit lacing.</Hint>}
   </div>
   <div className="gearbody">
    {spoked&&<div className="postmetrics">
     <Metric name="Non-drive" value={m[end+'AdjustedSpokeND']} highlight/>
     <Metric name="Drive" value={m[end+'AdjustedSpokeDS']} highlight/>
     <Metric name="NDS / DS" value={valid?tension:'Check'} unit={valid?'%':''}/>
     <Metric name="Spokes / side" value={count/2} unit="" digits={0}/>
    </div>}
    <div className="dishview"><DishDiagram scene={v.data} end={end}/><small>Hub section from behind · width exaggerated · mm</small></div>
    {spoked&&<>
     <table className="table"><thead><tr><th>Flange</th><th>Cross</th><th>Brace</th><th>Hole centers</th><th>Adjust</th><th>Length</th></tr></thead>
      <tbody>{['ND','DS'].map(side=><tr key={side}><td>{side==='ND'?'Non-drive':'Drive'}</td><td>{side==='ND'?other:cross}×</td><td>{fmt(m[end+'Brace'+side],2)}°</td><td>{fmt(m[end+'Spoke'+side],2)}</td><td>{signed(adjust)}</td><td>{fmt(m[end+'AdjustedSpoke'+side],2)}</td></tr>)}</tbody></table>
     {!valid?<Hint warning>Check both flange distances, ERD, offset, count and crossings before using spoke values.</Hint>:<>
      <div className="dishcompare"><span>Centered bed <b>{fmt(ratio(0))}%</b></span><span>At {signed(balanced)} mm <b>{fmt(ratio(balanced))}%</b></span><button className="textlink" onClick={()=>geo({[end+'RimOffset']:balanced})}>Try offset <ArrowRight size={13}/></button></div>
      <Hint>Compares approximate tension balance in 1 mm steps up to ±6 mm. Use the actual drilling offset, hole pattern and ERD. Length adjustment is your allowance for spoke ends and other corrections.</Hint>
     </>}
    </>}
   </div>
  </div>
 </ModalBox>
}
