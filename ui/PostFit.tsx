import React,{useState,useMemo,useEffect} from 'react'
import {ArrowUp,ArrowDown,MoveVertical,ArrowRight,ArrowDownToLine,ChevronDown,TriangleAlert,Check,CircleCheck,SlidersHorizontal,Ruler,ScanLine,Info,ExternalLink,Save,RotateCcw,ChevronsDownUp} from 'lucide-react'
import {Button,IconButton,Section,Switch,Select,ModalBox,Hint,Metric,Stat,NumberBox,Num,Segment,StandardSelect} from './Controls'
import {FamilySelect} from './Tubes'
import {useV} from './studio'
import {rpc,errorText} from './bridge'
import {compact,fmt,clamp,signed,mm,fmtU,dist,sub,pt,len,dot,vec} from './math'
import {Doc,Scene,profile,G} from './types'

export type PostRow={id:string,od:number,travel:number,shim:number,drop:number,length:number,stack:number,insertion:number,belowClamp:number,minimum:number,collar:number,reserve:number,minRoom:number,reasons:string[]}
export type PostReport={saddleDeltaX:number,saddleDeltaY:number,seatDelta:number,reachDelta:number,rows:PostRow[],best:string,bestShim:number,travel:number,clampToRails:number,tubeDepth:number,bore:number,measuredBore:boolean,routing:number}
const diameters=['27.2','30.9','31.6','34.9']
export const comparePosts=(design:Doc['design'],diameter:number)=>rpc<PostReport>('compare_posts',{design,diameter})
export function obstruction(g:G){return g.postClearDepth>0?g.postClearDepth+g.seatCollarLip:0}
export function PostStop(){
 const v=useV(),g=v.g
 return <NumberBox label="Clamp to stop" help="Measured from top of collar to the first obstruction. Zero uses the modeled bend or BB joint." convert={v.prefs.unit} v={obstruction(g)} min={0} max={2000} set={n=>{if(n>0&&n<=g.seatCollarLip){v.say('Stop must be below the clamp lip.','error');v.setFailure('Depth');return}v.geo({postClearDepth:n?Math.max(.01,n-g.seatCollarLip):0})}}/>
}
function useSeatAxis(){
 const {g,m,p,geo}=useV()
 const turn=m.seatAngle*Math.PI/180
 const ref=g.saddleRails?p.saddle:sub(p.saddle,vec(g.saddleAxisPitch,g.saddleShift))
 return (delta:number)=>geo({saddleMode:'polar',seatAngle:m.seatAngle,saddleHeight:Math.hypot(ref.x-delta*Math.cos(turn),ref.y+delta*Math.sin(turn))})
}
export function SaddleGroundTarget(){
 const {prefs,m,say}=useV(),shift=useSeatAxis()
 return <NumberBox label="Saddle above ground" convert={prefs.unit} min={0} v={m.saddleAboveGround}
   help="Vertical distance to the saddle reference. Moves the post along the seat tube and holds its angle. Converts a saddle X and Y layout to a fixed seat axis."
   set={value=>{
     const d=(value-m.saddleAboveGround)/Math.sin(m.seatAngle*Math.PI/180)
     if(m.rideRailHeight+d<0){say('Saddle rails would fall below the collar. Check the post and seat tube.','error');return}
     shift(d)
   }}/>
}
export function RailTarget(){
 const {m,prefs}=useV(),shift=useSeatAxis()
 return <NumberBox label="Clamp to rails" convert={prefs.unit} min={0} v={m.rideRailHeight} help="Changes saddle height. Converts a saddle X and Y layout to a fixed seat axis." set={value=>shift(value-m.rideRailHeight)}/>
}
export function PostPicture({chosen,report}:{chosen:PostRow,report:PostReport}){
 const v=useV(),{g}=v
 const a=chosen,limit=report.tubeDepth+g.seatCollarLip
 const length=Math.max(a.length,report.clampToRails+limit,30)
 const k=292/length,y=39+report.clampToRails*k
 const bottom=y+limit*k,seatTop=y+g.seatCollarLip*k,end=y+a.belowClamp*k
 const h=39+a.drop*k,head=h+Math.max(2.5,a.stack*k)
 const color=a.reasons.length?'#bb5120':'#2565d5'
 const line=(u:number,h:number,w:number,l:string,c:string,dir=1)=><g>
  <path d={`M${u} ${h} h${dir*6}M${u} ${w}h${dir*6}M${u+dir*3} ${h}V${w}`} stroke={c} fill="none"/>
  <text x={u+dir*10} y={(h+w)/2+4} textAnchor={dir>0?'start':'end'} fill={c} fontSize="11" fontWeight={600}>{l}</text>
 </g>
 return <svg viewBox="0 0 254 370" className="postpreview">
  <text x="126" y="15" textAnchor="middle" fontSize="11" fontWeight={580} fill="#52677b">Center of saddle rails</text>
  <g fill="#26394d"><rect x="87" y="35" width="78" height="6" rx="3"/><rect x="107" y="29" width="38" height="22" rx="5"/><circle cx="126" cy="39" r="4" fill="#e2ebf7"/></g>
  <rect x="105" y={seatTop} width="42" height={Math.max(1,bottom-seatTop)} rx="2" fill="#d8e1eb" stroke="#899fb5"/>
  <rect x="111" y={seatTop} width="30" height={Math.max(1,bottom-seatTop-3)} fill="white"/>
  <rect x="116" y="50" width="20" height={Math.max(1,h-43)} fill="#617992"/>
  <rect x="113" y={h+5} width="26" height={Math.max(1,end-h-15)} fill={color} fillOpacity=".72" stroke={color}/>
  <rect x="110" y={h} width="32" height={Math.max(7,head-h)} fill={color} rx="2"/>
  <path d={`M114 ${end-10}h24l-6 6v4h-12v-4Z`} fill="#243a52"/>
  <rect x="100" y={y} height="7" width="52" rx="2" fill="#1b2c41"/>
  <path d={`M93 ${y}H159M94 39h65M102 ${bottom}H152`} stroke="#314963" strokeDasharray="3 2"/>
  {line(104,39,h,compact(a.drop)+' drop',color,-1)}
  {line(153,39,y,fmt(report.clampToRails)+' rails','#324961')}
  {line(103,y,end,fmt(a.belowClamp)+' deep',color,-1)}
  {line(154,y,bottom,fmt(limit)+' max','#324961')}
  {a.reserve>0&&end+g.postAllowance*k<bottom&&<rect x="112" y={end+g.postAllowance*k} width="28" height={Math.max(0,bottom-end-g.postAllowance*k)} fill="#68ba9b" fillOpacity=".42"/>}
  <text x="126" y="354" textAnchor="middle" fontSize="11" fontWeight={560} fill="#52677b">Clamp reference · mm</text>
 </svg>
}
export function DropperDialog(){
 const v=useV(),{g,doc,s}=v
 const [diameter,dia]=useState(diameters.includes(String(g.postDia))?String(g.postDia):'31.6')
 const [state,set]=useState<PostReport>(),[filter,change]=useState('best'),[chosen,pick]=useState('')
 const [error,problem]=useState('')
 
 useEffect(()=>{
  let active=true;set(undefined);problem('')
  comparePosts(doc.design,+diameter).then(res=>{if(active){set(res);pick('')}}).catch(e=>{if(active)problem(errorText(e))})
  return()=>{active=false}
 },[doc.design,diameter])
 const flag=(q:PostRow)=>q.id+'/'+q.shim
 const rows=(state?.rows||[]).filter(q=>filter==='all'||filter==='best'||q.shim===+filter)
 const shown=filter==='best'?rows.filter((q,i)=>rows.find(a=>a.id===q.id&&!a.reasons.length)===q||!rows.some(a=>a.id===q.id&&!a.reasons.length)&&!q.shim):rows
 const selected=shown.find(q=>flag(q)===chosen)??shown.find(q=>q.id===state?.best&&q.shim===state?.bestShim)??shown.filter(q=>!q.reasons.length).at(-1)??shown[0]
 const apply=async()=>{
  if(!selected)return
  await v.patch({choices:{post:selected.id},g:{postShim:selected.shim}})
  v.dismiss()
 }
 const setFilter=(s:string)=>{change(s);pick('')}
 return <ModalBox units wide extra="postDialog" title="OneUp V3 fit check" tag="Seatpost · nominal dimensions" foot={<>
  <span className="minor">{selected?'Selected '+compact(selected.od)+' × '+selected.travel+' mm'+(selected.shim?' · reduce by '+selected.shim:''):''}</span>
  <span className="grow"/><Button onClick={v.dismiss}>Cancel</Button>
  <Button kind="primary" onClick={apply} disabled={!selected||!!selected.reasons.length} icon={Check}>Use this post</Button>
 </>}>
 <div className="postdialogpane">
  <div className="postdiagram">
   {state&&selected&&<PostPicture report={state} chosen={selected}/>}
   <div className="postlegend"><span><i style={{background:selected?.reasons.length?'#bb5120':undefined}}/> Post & actuator</span><span><i/> Depth left</span></div>
   <small>Diagram starts at the clamp top. “In tube” starts at the bare tube edge, {compact(g.seatCollarLip)} mm lower.</small>
  </div>
  <div className="postdata">
   <div className="postselectors">
    <Select label="Post diameter" value={diameter} set={dia} options={diameters.map(x=>[x,x+' mm'] as const)}/>
    <Select label="Travel shims" value={filter} set={setFilter} options={[['best','Least reduction that fits'],['all','Show all combinations'],['0','Full travel'],['10','10 mm reduction'],['20','20 mm reduction']]}/>
   </div>
   <div className="postmetrics">
    <Metric name="Clamp to rails" value={state?.clampToRails??s.m.rideRailHeight}/>
    <Metric name="Clamp to stop" value={s.m.clampClearance}/>
    <Metric name="Routing" value={g.postAllowance}/>
    <Metric name="Longest fit" value={state?.best?state.travel:'—'} unit={state?.best?'mm':''} highlight/>
   </div>
   {state&&g.saddleRails&&Math.abs(g.postSetback)>.005&&<Hint warning>Zero setback trial · saddle X {signed(state.saddleDeltaX)} mm, Y {signed(state.saddleDeltaY)} mm. Seat angle {signed(state.seatDelta,2)}°, reach {signed(state.reachDelta)} mm. Confirm before applying.</Hint>}
   {error?<Hint warning>{error}</Hint>:<div className="postscroll">
    <table className="table posttable">
     <thead><tr><th>Travel</th><th>Shim</th><th>Drop</th><th>In tube</th><th title="Greater of frame and post minimum">Min.</th><th>Collar</th><th>Depth left</th><th>Check</th></tr></thead>
     <tbody>{shown.map(row=><tr key={flag(row)} className={selected===row?'hot':''} tabIndex={0} onClick={()=>pick(flag(row))} onKeyDown={e=>{if(e.key==='Enter')pick(flag(row))}}>
      <td>{row.travel}</td><td>{row.shim||'–'}</td>
      <td><b>{row.drop}</b></td><td className={row.minRoom<-.01?'alert':''}>{fmt(row.insertion)}</td><td>{row.minimum}</td>
      <td className={row.collar<-.01?'alert':''}>{fmt(row.collar)}</td>
      <td className={row.reserve<-.01?'alert':''}>{fmt(row.reserve)}</td>
      <td>{row.reasons.length?<span className="alert" title={row.reasons.join(' · ')}>{row.reasons[0]}</span>:<span className="okpost"><CircleCheck size={13}/>Fits</span>}</td>
     </tr>)}</tbody>
    </table>
   </div>}
   {state&&selected&&<div className="postinfo"><b>{selected.travel} mm V3</b> · {selected.length} mm overall · {selected.stack} mm stack · {fmt(selected.belowClamp)} mm below clamp</div>}
   {state&&selected&&!selected.reasons.length&&(selected.collar<5||selected.reserve<5||selected.minRoom<5)&&<Hint warning>Less than 5 mm spare at a limit. Check actual measurements and assembly tolerances.</Hint>}
   {selected?.reasons.length>0&&<Hint warning>{selected.reasons.join(' · ')}. Values in mm.</Hint>}
   <Hint warning={+diameter!==g.postDia||!g.postClearDepth}>{!g.postClearDepth?'Depth estimated from seat tube geometry. Enter the measured stop to include bosses or other obstructions. ':''}Confirm the actual bore, post, actuator and routing. {+diameter===34.9?'Check rail-to-end length against the 34.9 post. ':''}“Fits” checks the entered limits only.</Hint>
   <small>Collar is spare room under the dropper collar. Depth left includes the routing allowance. All figures in mm.</small>
  </div>
 </div>
 </ModalBox>
}

