import React,{useRef,useState} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {Button,IconButton,Hint,NumberBox,Select,Segment} from '../Controls'
import {errorText,rpc} from '../bridge'
import {compactU,clamp} from '../math'
import {useV} from '../studio'
import type {Scene,Mount} from '../types'
import type {Attachment,Bag,Fastener} from '../bagModel'
import {face,mountEnds,mountFaces} from '../mountModel'
import {Tint} from './Appearance'
import {barPlacement} from './barPlacement'
import type {AttachmentEdit} from './AttachmentHandles'
import {bagCount} from '../bagModel'
import {attachmentRows,conflicts,obstacles,openStations,widest,mirrorPair,nearest} from './attachmentSpace'
import './details.css'

export const fastening:Record<Fastener,string>={
 wrap:'Hook-and-loop wrap',lace:'Paracord lacing',webbing:'Webbing strap',bolts:'Bottle bosses',cage:'Cargo cage'
}
const bolted=(k:Fastener)=>k==='bolts'||k==='cage'
type Props={edit:AttachmentEdit,moveTogether:(group:boolean)=>void,scene:Scene,i:number,q:Bag,update:(p:Partial<Bag>)=>void,mounts:Mount[],setMounts:(n:Mount[])=>void,ready:boolean}
type Insert={patch:{mounts:Mount[]},added:number,reused:number,rows:number[]}
const hostName:Record<string,string>={tt:'Top tube',dt:'Down tube',st:'Seat tube',brace:'Cross brace',bar:'Handlebar',post:'Seatpost',saddle:'Saddle rails',fork:'Fork blade'}
const label=(tube:string)=>hostName[tube]??tube.toUpperCase()
const fast=(kind:Fastener,a:Attachment)=>{
 const hard=bolted(kind)
 return {...a,mirrored:false,kind,count:kind==='lace'?5:kind==='cage'?3:kind==='bolts'?2:1,
    width:kind==='lace'?3:kind==='webbing'?20:kind==='cage'?66:kind==='bolts'?26:16,
    pitch:hard?64:kind==='lace'?32:80,offset:0}
}
export function Attachments({edit,moveTogether,scene,i,q,update,mounts,setMounts,ready}:Props){
 const {prefs}=useV(),{s,doc:{design:d}}=scene,g=d.g,plan=s.bags[i]
 const {row:selected,select:choose}=edit
 const [next,method]=useState<Fastener>('wrap')
 const [pair,setPair]=useState(false)
 const gap=q.attachmentGap??0
 const [laceCount,setCount]=useState(5),[laceSpacing,setSpacing]=useState(32)
 const [note,say]=useState(''),[failure,warn]=useState(''),[busy,lock]=useState(false)
 const current=useRef({q,mounts});current.current={q,mounts}
 const alive=useRef<HTMLDivElement>(null)
 const fork=q.kind==='fork',bar=q.kind==='bar'||q.kind==='handlebar',seat=q.kind==='saddle'
 const frame=!seat&&!bar&&!fork
 const kinds=Object.entries(fastening).filter(([v])=>frame||fork||!bolted(v as Fastener)) as [Fastener,string][]
 const hosts=bar?['bar']:fork?['fork']:seat?['saddle','post']:[
   ...(g.topPresent?['tt']:[]),...(g.downPresent?['dt']:[]),'st',...(g.brace?['brace']:[]),...(d.extraTubes??[]).map(t=>t.id)
 ]
 const placements=plan?.ties??[]
 const automatic=q.attachments===undefined
 const rows=attachmentRows(q,plan)
 const index=Math.max(0,Math.min(selected,rows.length-1)),a=rows[index]
 const hard=a&&bolted(a.kind)
 const [hostOverride,chooseHost]=useState('')
 const [rejected,reject]=useState(0)
 const below=(tube:string)=>tube==='st'||tube==='tt'&&q.kind!=='top'
 const suggested=frame&&bolted(next)&&q.kind!=='top'&&hosts.includes('dt')?'dt':hosts[0]
 const host=hosts.includes(hostOverride)?hostOverride:suggested
 const pending=fast(next,{kind:next,tube:host,below:below(host),at:0,width:16,count:1,pitch:64,color:'#263443'})
 const pairable=bar&&(next==='wrap'||next==='webbing')
 if(pairable&&pair)Object.assign(pending,mirrorPair(pending,64))
 if(next==='lace')Object.assign(pending,{count:laceCount,pitch:laceSpacing})
 const blocked=(warning:string)=>({at:null,warning})
 const budget=s.bags.reduce((n,b)=>n+(b.spec.enabled?bagCount(b.spec)*attachmentRows(b.spec,b).reduce((sum,t)=>sum+t.count,0):0),0)
 const full=(more:number)=>q.enabled&&budget+bagCount(q)*more>256
 const place=()=>{
    if(!ready||!plan)return blocked('')
    if(!q.enabled)return blocked('Enable this bag to place attachments.')
    if(full(pending.count))return blocked('These attachments would exceed the limit of 256 positions. Remove a group or reduce the count.')
    if(bar)return barPlacement(g,q,plan,rows,pending,s.bags.filter(b=>b!==plan))
    const at=widest(openStations(scene,plan,q,rows,pending,-1,true))
    if(at===null)return blocked('No clear space on '+label(host)+'. '+(next==='lace'?'Reduce the new loop count or spacing. ':'')+
       (hosts.length>1?'Try another support, or move or remove a group.':'Move, narrow or remove a group.'))
    return {at,warning:''}
 }
 const placement=place()
 const whichSide=bar&&!pending.mirrored&&placement.at!=null?placement.at+pending.pitch*(pending.count-1)/2>0?'right':'left':''
 const reset=()=>{warn('');say('')}
 const replace=(attachments:Attachment[]|undefined,at=0)=>{reset();choose(at);update({attachments})}
 const refusal=(msg:string)=>{reject(v=>v+1);warn(msg);say('')}
 const set=(p:Partial<Attachment>)=>{
   const b={...a,...p}
   const tint=Object.keys(p).length===1&&p.color!==undefined
   if(a.mirrored&&!p.mirrored&&(p.kind==='wrap'||p.kind==='webbing'))Object.assign(b,mirrorPair(b,a.at))
   if(full(b.count-a.count)&&b.count>a.count)return refusal('Too many attachment positions. Reduce the count or remove a group.')
   if(p.tube&&b.tube!==a.tube){
     const at=widest(openStations(scene,plan,q,rows,b,index,true))
     if(at===null)return refusal('No clear space for this group on '+label(b.tube)+'. The original support is unchanged.')
     b.at=at
   }
   if(!tint&&q.enabled&&conflicts(b,obstacles(scene,plan,q,rows,b,index),gap)){
     return refusal('That change would overlap another attachment'+(gap?' or its minimum gap':'')+'. Kept the previous values. Move the group or check its spacing.')
   }
   if(b.mirrored&&!tint&&q.enabled){
     const at=nearest(openStations(scene,plan,q,rows,b,index),b.at)
     if(at==null||Math.abs(at-b.at)>1e-6)return refusal('Both straps need room between the stem and controls and within the bag width.')
   }
   replace(rows.map((v,k)=>index===k?b:v),index)
 }
 const overlap=ready&&q.enabled&&a&&conflicts(a,obstacles(scene,plan,q,rows,a,index),gap)
 const canLink=bar&&a&&!a.mirrored&&(a.kind==='wrap'||a.kind==='webbing')&&a.count===1
 const opposite=canLink?rows.findIndex((b,k)=>k!==index&&b.kind===a.kind&&b.tube==='bar'&&b.count===1&&b.width===a.width&&b.color===a.color&&
    Math.abs(b.at+a.at)<1e-6&&Math.abs((b.offset??0)+(a.offset??0))<1e-6):-1
 const link=()=>{
   if(!canLink)return
   const pair=mirrorPair({...a,offset:(a.offset??0)*Math.sign(a.at)},a.at)
   if(opposite<0){set(pair);return}
   const keep=rows.map((v,k)=>k===index?pair:v).filter((_,k)=>k!==opposite)
   replace(keep,opposite<index?index-1:index)
 }
 const split=()=>{
   if(rows.length>=32)return
   const {mirrored,...single}=a
   const first={...single,count:1,offset:-(single.offset??0)}
   const last={...single,count:1,at:-single.at}
   replace([...rows.slice(0,index),first,last,...rows.slice(index+1)],index)
 }
 const repair=overlap&&!hard?widest(openStations(scene,plan,q,rows,a,index,true)):null
 const tube=a?.tube??'',hand=q.side==='left'?'fbL':'fb'
 const target=fork?hand:tube
 const choices=mounts.flatMap((m,j)=>{
    if(!m.enabled||m.mockup||m.cargo||m.tube!==target||!s.mounts[j]||s.mounts[j].holds.length)return []
    const marks=s.mounts[j].marks
    if(!marks.length||fork&&Math.abs((m.azimuth??0)-(q.angle??0))>.01)return []
    const first=Math.min(...marks.map(b=>b.a))
    return [{j,m,first,label:'Row '+(j+1)+' · '+face(m)+' · '+m.count+' × '+compactU(m.pitch,prefs.unit,prefs.digits)+' '+prefs.unit}]
 })
 const statuses=[...new Set(placements.filter(t=>t.row===index+1).map(t=>t.status))]
 const linked=statuses.length>0&&statuses.every(s=>s.startsWith('Boss row '))
 const insert=async()=>{
   if(!ready||busy)return
   lock(true);reset()
   try{
     const result=await rpc<Insert>('insert_bag_bosses',{design:d,bag:i+1,attachment:index+1})
     if(!alive.current)return
     if(current.current.q!==q||current.current.mounts!==mounts){warn('The layout changed. Check the centers and try again.');return}
     if(result.added)setMounts(result.patch.mounts)
     say([result.added?result.added+' bosses staged':'',result.reused?result.reused+' existing rows reused':''].filter(Boolean).join(' · ')+'. Apply to keep the changes.')
   }catch(e){warn(errorText(e))}finally{lock(false)}
 }
 const ref=bar?'From bar center. Positive is the rider’s right, on the left of this drawing.':fork?d.forkBuild?'From blade A at the tip, along the blade toward the crown.':'Above the axle, measured parallel to the steering axis.':
    tube==='post'?'Down from the seatpost head.':tube==='saddle'?'Behind the rail clamp.':'From A · '+mountEnds(tube as Mount['tube'])[0]+' toward '+mountEnds(tube as Mount['tube'])[1].toLowerCase()+'.'
 const faces=frame&&a?mountFaces({tube:tube as Mount['tube']} as Mount):[]
 const mm={convert:prefs.unit}
 return <div className="bagFast" ref={alive}>
   <div className="bagGroupHead">{automatic?'Suggested attachments':'Attachment groups'}</div>
   <NumberBox label="Minimum gap" v={gap} min={0} max={200} set={attachmentGap=>{reset();update({attachmentGap})}} {...mm}
     help="Edge to edge between straps or groups on a shared support. The larger gap wins when two bags share a tube. Saved positions stay in place."/>
   {hosts.length>1&&<Select inline label="Add to" value={host} set={v=>{reset();chooseHost(v)}}
      options={hosts.map(t=>[t,label(t)] as const)}/>}
   {pairable&&<Segment label="New bar straps" value={pair?'pair':'single'} options={[[ 'single','Single'],['pair','Mirrored pair']]} onChange={k=>{reset();setPair(k==='pair')}}/>}
   <div className="bagAttachAdd">
     <Select aria="New attachment" value={next} options={kinds} set={n=>{reset();method(n as Fastener)}}/>
     <Button icon={Plus} disabled={rows.length>=32||!ready||busy||placement.at===null}
       onClick={()=>{if(placement.at!=null)replace([...rows,pending.mirrored?mirrorPair(pending,placement.at):{...pending,at:placement.at}],rows.length)}}>Add</Button>
   </div>
   {next==='lace'&&<div className="bagFieldGroup">
     <NumberBox label="New loops" unit="" v={laceCount} min={2} max={32} digits={0} set={n=>setCount(clamp(Math.round(n),2,32))}/>
     <NumberBox label="New spacing" v={laceSpacing} min={3} max={1000} set={setSpacing} {...mm}/>
   </div>}
   {pending.mirrored&&placement.at!=null&&rows.length<32&&<p className="bagGuide">Next pair · {compactU(-placement.at,prefs.unit,prefs.digits)} {prefs.unit} each side of the stem.</p>}
   {ready&&placement.at!=null&&!bar&&rows.length<32&&<p className="bagGuide">Next position · {compactU(placement.at,prefs.unit,prefs.digits)} {prefs.unit} on {label(host)}</p>}
   {placement.warning&&<div role="status"><Hint warning>{placement.warning}</Hint></div>}
   {rows.length>=32?<Hint>All 32 groups are in use. Remove or combine a group to add another.</Hint>:
     whichSide&&<p className="bagGuide">Next on the rider’s {whichSide}. Check the actual controls before fitting.</p>}
   {a?.mirrored&&<p className="bagGuide">Drag either dot to move both straps equally from the stem. A positive offset moves both tabs outward.</p>}
   {a&&!a.mirrored&&!hard&&<p className="bagGuide">Drag the dots on the {bar?'front view':fork?'fork panel':'side view'}, or click the dashed line to move {a.count>1?(edit.group||a.kind==='lace'?'the selected group':'its first strap'):'the selected strap'}.</p>}
   {a&&!a.mirrored&&!hard&&a.count>1&&a.kind!=='lace'&&<Segment label="Move attachment" value={edit.group?'group':'single'}
      options={[[ 'single','One strap'],['group','Whole group']]} onChange={k=>moveTogether(k==='group')}/>}
   {a&&!a.mirrored&&!hard&&a.count>1&&a.kind!=='lace'&&!edit.group&&<p className="bagGuide">{rows.length>30?'Near the 32-group limit. If a strap can’t split out, choose Whole group or hold Ctrl to drag.':'Dragging one strap makes it independent. Hold Ctrl to move the group.'}</p>}
   {a?.kind==='lace'&&<p className="bagGuide">Drag any loop to move the whole lacing run.</p>}
   {!!rows.length&&<div className="bagAttachAdd">
     <Select aria="Attachment group" value={String(index)} set={v=>{reset();choose(+v)}} options={rows.map((t,j)=>[String(j),(j+1)+' · '+(t.mirrored?'Pair · '+(t.kind==='webbing'?'Webbing':'Wrap')+' · ±'+compactU(-t.at,prefs.unit,prefs.digits)+' '+prefs.unit:label(t.tube)+' · '+t.count+' × '+fastening[t.kind])] as const)}/>
     <IconButton icon={Trash2} title="Remove attachment group" disabled={busy} onClick={()=>replace(rows.filter((_,k)=>k!==index),Math.max(0,index-1))}/>
   </div>}
   {canLink&&<button className="textlink" disabled={!ready||busy||!q.enabled||Math.abs(a.at)>500||Math.abs(a.at)<.5} onClick={link}>{opposite<0?'Mirror this strap':'Link matching straps'}</button>}
   {a?.mirrored&&<button className="textlink" disabled={busy||rows.length>=32} onClick={split}>Unlink pair</button>}
   {a?.mirrored&&rows.length>=32&&<p className="bagGuide">Free one group to unlink this pair.</p>}
   {overlap&&<div role="status">
     <Hint warning>{gap?'This group needs more space for the minimum gap.':'This group overlaps another attachment.'} {repair==null?'Check its position and spacing.':''}</Hint>
     {repair!=null&&<button className="textlink" onClick={()=>set(a.mirrored?mirrorPair(a,repair):{at:repair})}>Move to open space · {compactU(a.mirrored?-repair:repair,prefs.unit,prefs.digits)} {prefs.unit}{a.mirrored?' each side':''}</button>}
   </div>}
   {failure&&<div role="status"><Hint warning>{failure}</Hint></div>}
   {a&&<div key={index+':'+rejected} className="bagFieldGroup">
     <Select inline label="Method" value={a.kind} set={v=>set(fast(v as Fastener,a))} options={kinds}/>
     {hosts.length>1&&<Select inline label="Support" value={tube} set={tube=>set({tube,below:below(tube)})}
       options={[...new Set([tube,...hosts])].map(h=>[h,label(h)+(hosts.includes(h)?'':' · absent')] as const)}/>}
     {frame&&<Segment label="Tube face" value={a.below?'bottom':'top'} options={[[ 'top',faces[0]],['bottom',faces[1]]]} onChange={v=>set({below:v==='bottom'})}/>}
     {hard&&!!choices.length&&<Select label="Use existing bosses" value="" options={[[ '','Choose a row…'],...choices.map(c=>[String(c.j),c.label] as const)]}
        set={v=>{const c=choices.find(c=>String(c.j)===v);if(c)set({at:c.first,count:c.m.count,pitch:c.m.pitch,below:c.m.below})}}/>}
     {hard&&<>
       <p className="bagGuide">{a.count>1?'Mount span '+compactU((a.count-1)*a.pitch,prefs.unit,prefs.digits)+' '+prefs.unit+' · ':''}{statuses.join(' · ')||'Check placement'}</p>
       {fork&&!d.forkBuild?<Hint>Measured reference only. Use approved mounts on purchased forks.</Hint>:
        linked?<p className="bagGuide">Using installed centers. Edit or remove physical bosses in Cargo.</p>:scene.doc.setups?.locked?<Hint>Unlock the frame to insert physical bosses.</Hint>:<>
          <Button kind="primary" disabled={!ready||busy||!q.enabled||overlap} onClick={insert}>Insert Bottle Bosses</Button>
          <p className="bagGuide">Only this action stages drilling marks{fork&&q.side==='both'?' on both blades':''}. Moving a bag later leaves its bosses in place.</p>
        </>}
     </>}
     {a.mirrored?<NumberBox label="Each side of stem" v={-a.at} min={.5} max={500} set={d=>set(mirrorPair(a,d))} {...mm}/>:<>
     <NumberBox label="First position" v={a.at} min={bar?-10000:0} max={10000} set={at=>set({at})} {...mm}/>
     <p className="bagGuide">{ref}</p>
     <NumberBox label={hard?'Bolts':a.kind==='lace'?'Loops':'Straps'} unit="" v={a.count} min={1} max={hard?8:32} digits={0} set={n=>set({count:clamp(Math.round(n),1,hard?8:32),pitch:a.pitch||64})}/>
     {a.count>1&&<NumberBox label={hard?'Bolt pitch':'Spacing'} v={a.pitch} min={1} max={1000} set={pitch=>set({pitch})} {...mm}/>}
     </>}
     <NumberBox label={a.kind==='cage'?'Cage width':a.kind==='bolts'?'Plate width':a.kind==='lace'?'Cord diameter':'Strap width'} v={a.width} min={1} max={200} set={width=>set({width})} {...mm}/>
     <NumberBox label={hard?'Plate offset':a.kind==='webbing'?'Buckle offset':a.kind==='lace'?'Lace offset':'Tab offset'} v={a.offset??0} min={-1000} max={1000} set={offset=>set({offset})} {...mm}/>
     <Tint label={hard?'Hardware color':'Attachment color'} value={a.color} set={color=>set({color})}/>
     {a.kind==='lace'&&<p className="bagGuide">Alternating cord loops run between the tube and panel tabs. Set the offset to shift the tabs along the tube.</p>}
   </div>}
   {note&&<p className="bagGuide" role="status">{note}</p>}
   <p className="bagGuide">Up to 256 positions across all bags. Paired fork bags count both sides.</p>
   <div className="bagFastReset">
    {!automatic&&<button className="textlink" disabled={busy} onClick={()=>replace(undefined)}>Use suggestions</button>}
    {!!rows.length&&<button className="textlink" disabled={busy} onClick={()=>replace([])}>Clear attachments</button>}
   </div>
 </div>
}
