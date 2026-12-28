import React,{useState,useEffect,useRef,useMemo} from 'react'
import {ArrowRight,Check,Plus,SlidersHorizontal,Trash2,Undo2} from 'lucide-react'
import {useV} from './studio'
import {Button,IconButton,ModalBox,Select,NumberBox,Segment,Hint} from './Controls'
import type {Doc,ExtraEnd,ExtraTube,Patch,Scene,TubeModel,V} from './types'
import {firstPrefs,tubeLabel} from './types'
import {add,along,angle,clamp,compact,dist,dot,fmtU,linePath,mul,off,pt,sub,unit,vec,xy} from './math'
import {errorText,rpc,solveDesign} from './bridge'
import {millimeterParts,odName} from './stock'
import {useBox} from './Stays'
import {Bike} from './Bike'
import './extraTubes.css'

type End='a'|'b'
type Stock={od:number,wall:number}
type Draft={items:ExtraTube[],stock:Record<string,Stock>}
type Start='mid'|'gusset'|'link'|'free'
const starts:Start[]=['mid','gusset','link','free']
const titles:Record<Start,string>={mid:'Mid tube',gusset:'Head gusset',link:'Connector',free:'Free end'}
const slots=Array.from({length:8},(_,i)=>'x'+(i+1))
const tags:Record<string,string>={st:'Seat',dt:'Down',tt:'Top',ht:'Head',brace:'Brace',free:'Free'}
const tag=(id:string)=>tags[id]||id.toUpperCase()
const rowName=(q:ExtraTube)=>tag(q.id)+' · '+tag(q.a.tube)+' → '+tag(q.b.tube)
const hostName=(id:string)=>id==='free'?'Free end':slots.includes(id)?tag(id)+' · Extra tube':tubeLabel[id]||id
const hostEnds=(id:string,rows:ExtraTube[])=>{
 const x=rows.find(t=>t.id===id)
 if(x)return [hostName(x.a.tube),hostName(x.b.tube)]
 return ({st:['BB center','Seat tube top'],dt:['BB center','Head tube'],tt:['Seat tube','Head tube'],
   ht:['Lower end','Upper end'],brace:['Seat tube','Down tube']} as Record<string,string[]>)[id]
}
const hostIds=(s:Scene)=>{
 const {g}=s.doc.design
 return ['st',...g.downPresent?['dt']:[],...g.topPresent?['tt']:[],'ht',...g.brace&&g.downPresent?['brace']:[]].filter(k=>s.s.tubes[k])
}
const paint={a:'#2063bd',b:'#b74818'}
const tenth=(n:number)=>Math.round(n*10)/10
function createMember(kind:Start,scene:Scene,id:string,source?:ExtraTube):ExtraTube{
 const t=scene.s.tubes
 const on=(tube:string,f:number,fromB=false):ExtraEnd=>({tube,at:tenth(t[tube].length*f),fromB})
 if(kind==='free')return {id,a:on('st',.52),b:{tube:'free',at:160,angle:8}}
 if(kind==='gusset')return {id,a:on('tt',.27,true),b:on('dt',.24,true)}
 if(kind==='link'&&source){
    const a=on(source.id,.5)
    const b=on(scene.doc.design.g.topPresent?'tt':'st',.5)
    return {id,a,b}
 }
 return {id,a:on('st',.6),b:scene.doc.design.g.downPresent?on('dt',.6):on('ht',.35)}
}
function proposal(d:Draft):Patch{
 const tubes:NonNullable<Patch['tubes']>={}
 for(const {id} of d.items){
   const stock=d.stock[id]
   if(stock){
     const {od,wall}=stock
     tubes[id]={h:od,w:od,h2:od,w2:od,wa:wall,wb:wall,wall}
   }
 }
 return Object.keys(tubes).length?{extraTubes:d.items,tubes}:{extraTubes:d.items}
}
function inUse(doc:Doc,rows:ExtraTube[],id:string){
 const d=doc.design
 const child=rows.find(t=>t.a.tube===id||t.b.tube===id)
 if(child)return {text:tag(child.id)+' lands on '+tag(id)+'. Move that connection before removing this tube.',child:child.id}
 const ref=d.mounts.some(m=>m.tube===id)?'a bottle or cargo row':d.routes?.some(m=>m.tube===id)?'a cable guide':
   Object.values(d.cables??{}).some(c=>c?.pins.some(p=>p.target===id))?'a cable route':
   d.reliefs?.some(m=>m.tube===id)?'a relief':undefined
 if(ref)return {text:tag(id)+' supports '+ref+'. Move it before removing this tube.'}
}
const isHeld=(t?:TubeModel)=>!!t&&(!t.pattern_ok||!t.form_ok)
export function ExtraControls(){
 const v=useV(),rows=v.doc.design.extraTubes??[],locked=!!v.doc.setups?.locked
 return <div className="extraControls">
    <Button icon={rows.length?SlidersHorizontal:Plus} disabled={locked&&!rows.length}
      onClick={()=>v.setModal('extraTubes')}>{rows.length?'Edit extra tubes':'Add extra tube'}</Button>
    {!!rows.length&&<div className={rows.length>2?'mini':''}>{rows.map(q=>{
       const t=v.s.tubes[q.id]
       const span=isHeld(t)?'Hold':t?fmtU(t.length,v.prefs.unit,v.prefs.digits)+' '+v.prefs.unit:''
       return <button type="button" key={q.id} aria-label={'Edit '+tag(q.id)+' profile'} title={rowName(q)+' · '+span+' · Edit profile'}
          className={(q.id===v.id?'current ':'')+(isHeld(t)?'held':'')} onClick={()=>{v.inspect('Tubes');v.setId(q.id)}}>
          <b>{tag(q.id)}</b>{rows.length<=2&&span}
       </button>
    })}</div>}
 </div>
}

// Project a cursor to the developed centerline of a bent or straight host.
// The nearest segment in the sampled path brackets the exact bend search.
function closestStation(t:TubeModel,p:V){
 let distance=Infinity,lo=0,hi=t.length,station=0
 for(let i=1;i<t.stations.length;i++){
    const a=t.stations[i-1],b=t.stations[i],v=xy(sub(b.p,a.p))
    const f=clamp(dot(sub(p,a.p),v)/Math.max(.000001,dot(v,v)),0,1)
    const gap=dist(xy(add(a.p,mul(v,f))),p)
    if(gap<distance){lo=a.d;hi=b.d;distance=gap;station=lo+f*(hi-lo)}
 }
 if(t.bends.length){
   const gap=(d:number)=>dist(xy(along(t,d)),p)
   for(let i=0;i<20;i++){
      const a=(lo*2+hi)/3,b=(lo+hi*2)/3
      if(gap(a)<gap(b))hi=b
      else lo=a
   }
   const k=(lo+hi)/2
   if(gap(k)<gap(station))station=k
 }
 return clamp(station,0,t.length)
}
const pointAt=(t:TubeModel,end:ExtraEnd)=>along(t,clamp(end.fromB?t.length-end.at:end.at,0,t.length))
const marker=(t:TubeModel,p:V,fromB=false)=>{
 const d=closestStation(t,p)
 return {at:clamp(tenth(fromB?t.length-d:d),0,t.length),fromB}
}
const frameLayers={...firstPrefs.layers,bags:true}
function viewport(scene:Scene,whole:boolean,w:number,h:number){
 const {s}=scene,{p}=s,{g}=scene.doc.design
 const members=[...hostIds(scene),...(scene.doc.design.extraTubes??[]).map(t=>t.id)]
 const points=members.flatMap(k=>s.tubes[k]?.outlines??[])
 if(whole){
    for(const [a,r] of [[p.rear,g.rearDia/2],[p.front,g.frontDia/2]] as const)points.push(off(a,-r,-r),off(a,r,r))
    points.push(p.saddle,p.barEnd,...(s.bags??[]).flatMap(p=>p.outline))
 }
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
 const x0=Math.min(0,...xs),x1=Math.max(0,...xs),y0=Math.min(0,...ys),y1=Math.max(0,...ys)
 const scale=Math.min(Math.max(50,w-66)/Math.max(10,x1-x0),Math.max(50,h-52)/Math.max(10,y1-y0))
 const x=w/2-(x1+x0)*scale/2,y=h/2+(y1+y0)*scale/2
 const screen=(p:V)=>pt(x+p.x*scale,y-p.y*scale)
 return {screen,transform:'translate('+x+' '+y+') scale('+scale+' '+(-scale)+')'}
}
type Trace={path:V[],origin:V}
function hostTrace(t:TubeModel,q:ExtraEnd):Trace{
 const distance=clamp(q.fromB?t.length-q.at:q.at,0,t.length)
 const stations=t.stations.filter(k=>q.fromB?k.d>distance:k.d<distance)
 if(q.fromB)stations.reverse()
 const origin=q.fromB?t.b:t.a
 return {path:[origin,...stations.map(s=>s.p),along(t,distance)],origin}
}
type Move={side:End,value:ExtraEnd}
type Drag={
 side:End,initial:ExtraEnd,host?:TubeModel,a:V,b:V,view:ReturnType<typeof viewport>,
 id:number,inverse:DOMMatrix,delta:V
}
function point(m:DOMMatrix,e:React.PointerEvent){
 const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m)
 return pt(p.x,p.y)
}

function LayoutView({scene,id,whole,move,pick,locked}:{
 scene:Scene,id:string,whole:boolean,move:(next:Move)=>void,pick:(id:string)=>void,locked:boolean
}){
 const {el,w,h}=useBox()
 const world=useRef<SVGGElement>(null)
 const drag=useRef<Drag|undefined>(undefined)
 const [ghost,preview]=useState<Move>()
 const {s}=scene,{g}=scene.doc.design
 const rows=scene.doc.design.extraTubes??[]
 const row=rows.find(x=>x.id===id),active=s.tubes[id]
 const view=drag.current?.view??viewport(scene,whole,w,h)
 const {screen}=view
 const end=(side:End)=>ghost?.side===side?ghost.value:row?.[side]
 const at=(side:End)=>{
   const q=end(side)
   if(ghost?.side!==side||!q)return active[side]
   return q.tube==='free'?add(active.a,vec(q.angle!,q.at)):pointAt(s.tubes[q.tube],q)
 }
 const grab=(e:React.PointerEvent<SVGGElement>,side:End)=>{
    if(!row||!active||!e.isPrimary||e.button!==0||locked)return
    const svg=e.currentTarget.ownerSVGElement,inverse=world.current?.getScreenCTM()?.inverse()
    if(!svg||!inverse)return
    const initial=row[side],host=s.tubes[initial.tube]
    svg.setPointerCapture(e.pointerId)
    drag.current={side,initial,host,a:active.a,b:active.b,view,inverse,id:e.pointerId,
      delta:sub(xy(active[side]),point(inverse,e))}
    preview({side,value:initial})
 }
 const onMove=(e:React.PointerEvent<SVGSVGElement>)=>{
    const d=drag.current
    if(!d||e.pointerId!==d.id)return
    const dst=add(point(d.inverse,e),d.delta)
    const axis=xy(sub(dst,d.a))
    const value:ExtraEnd=d.host?{tube:d.initial.tube,...marker(d.host,dst,d.initial.fromB)}:
       {tube:'free',at:clamp(tenth(dist(dst,xy(d.a))),1,10000),angle:tenth(angle(axis))}
    preview({side:d.side,value})
    move({side:d.side,value})
 }
 const release=(e:React.PointerEvent<SVGSVGElement>)=>{
    const d=drag.current
    if(!d||e.pointerId!==d.id)return
    if(e.type==='pointercancel')move({side:d.side,value:d.initial})
    drag.current=undefined
    preview(undefined)
 }
 const member=(key:string)=>{
   const t=s.tubes[key]
   if(!t)return null
   const extra=slots.includes(key),chosen=key===id
   return <g data-extra-layout={key} key={key} className={extra&&!chosen?'extraClickable':''}
      onClick={extra&&!chosen?()=>pick(key):undefined}>
     <path d={linePath(t.outlines,true)} fill={chosen?'#304864':extra?'#a0b3c9':'#e0e8f0'} stroke={chosen?'#1b324d':extra?'#5a738f':'#9baebf'}
         vectorEffect="non-scaling-stroke" strokeWidth={1.2}/>
     <path d={linePath(t.stations.map(t=>t.p))} stroke={chosen?'#bfd5ee':'#91a7bd'} fill="none"
        strokeDasharray="5 4" strokeWidth={1} vectorEffect="non-scaling-stroke"/>
     {extra&&<title>{tag(key)}</title>}
   </g>
 }
 const trace=(side:End)=>{
   const q=end(side),host=q&&s.tubes[q.tube]
   if(!q||!host)return null
   const {path,origin}=hostTrace(host,q),p=screen(origin)
   return <g key={side} stroke={paint[side]} fill="none" strokeWidth={1.7} pointerEvents="none">
     <path d={linePath(path.map(screen))} strokeDasharray="4 3"/>
     <circle cx={p.x} cy={p.y} r={4.5} fill="white"/>
   </g>
 }
 const drawHandle=(side:End)=>{
   const q=end(side)
   if(!q||!active)return null
   const p=screen(at(side)),other=screen(at(side==='a'?'b':'a')),span=dist(p,other)
   const direction=span<.01?pt(side==='a'?-1:1,0):unit(sub(p,other))
   const c=span<39?add(p,mul(direction,(39-span)*.5)):p
   const min=q.tube==='free'?1:0,max=s.tubes[q.tube]?.length??10000
   const nudge=(e:React.KeyboardEvent)=>{
     if(locked||!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return
     e.preventDefault();e.stopPropagation()
     const amount=(e.shiftKey?10:e.altKey?.1:1)*(e.key==='ArrowUp'||e.key==='ArrowRight'?1:-1)
     move({side,value:{...q,at:clamp(tenth(q.at+amount),min,max)}})
   }
   return <g key={side} data-extra-end={side} className="extraHandle" role="slider" tabIndex={locked?-1:0} aria-disabled={locked}
      aria-label={'Move end '+side.toUpperCase()} aria-valuemin={min} aria-valuemax={max} aria-valuenow={q.at}
      aria-valuetext={compact(q.at)+' mm · '+hostName(q.tube)} onKeyDown={nudge} onPointerDown={e=>grab(e,side)}>
      <title>{'Move '+side.toUpperCase()+(q.tube==='free'?' freely':' along '+hostName(q.tube).toLowerCase())}</title>
      {span<39&&<><path d={linePath([p,c])} fill="none" stroke={paint[side]} strokeWidth={2}/><circle cx={p.x} cy={p.y} r={3} fill={paint[side]}/></>}
      <circle className="extraGrip" cx={c.x} cy={c.y} r={17} fill="transparent"/>
      <circle cx={c.x} cy={c.y} r={12.5} stroke="white" strokeWidth={2} fill={paint[side]}/>
      <text x={c.x} y={c.y+4.1} fontSize={12} fontWeight={720} fill="white" textAnchor="middle">{side.toUpperCase()}</text>
   </g>
 }
 return <div className="extraSketch" ref={el}>
   <svg viewBox={'0 0 '+Math.max(w,1)+' '+Math.max(h,1)} aria-label="Extra tube layout"
      onPointerMove={onMove} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <g ref={world} transform={view.transform}>
        {whole&&<g opacity=".52" pointerEvents="none"><Bike scene={scene} layers={frameLayers} mode="bike" uid="extra-layout"/></g>}
        {hostIds(scene).map(member)}
        {rows.filter(k=>k.id!==id).map(k=>member(k.id))}
        {active&&member(id)}
        {g.bbPresent&&<circle r={scene.doc.design.tubes.bb.h/2} fill="white" stroke="#8194a7" strokeWidth={1.5} vectorEffect="non-scaling-stroke"/>}
      </g>
      {rows.filter(t=>t.id!==id).map(t=>{
        const model=s.tubes[t.id]
        if(!model)return null
        const p=screen(along(model,model.length/2))
        return <g key={t.id} className="extraClickable" onClick={()=>pick(t.id)} transform={'translate('+p.x+' '+p.y+')'}>
           <rect x="-14" width="28" y="-9" height="18" rx="5" fill="white" stroke="#a9b6c5"/>
           <text textAnchor="middle" y={3.5} fill="#486381" fontSize={10.5} fontWeight={630}>{tag(t.id)}</text>
        </g>
      })}
      {active&&row&&<>
        {trace('a')}{trace('b')}
        {ghost&&<path d={linePath([screen(at('a')),screen(at('b'))])} stroke="#b74818" strokeWidth={2} strokeDasharray="5 3" fill="none"/>}
        {drawHandle('a')}{drawHandle('b')}
      </>}
   </svg>
 </div>
}

function StartIcon({kind}:{kind:Start}){
 const member={mid:'M11 20L27 14',gusset:'M25 9L29 12',link:'M19 17L16 11',free:'M11 20L21 20'}
 return <svg aria-hidden="true" width={38} height={31} viewBox="0 0 38 31" fill="none" strokeLinecap="round" strokeLinejoin="round">
   <path d="M5 4L13 28L34 8L32 3L8 13" stroke="currentColor" strokeWidth="1.9"/>
   {kind==='link'&&<path d={member.mid} stroke="currentColor" strokeWidth="1.9"/>}
   <path d={member[kind]} stroke="var(--blue)" strokeWidth="3.4"/>
 </svg>
}

function widthAt(t:TubeModel,d:number){
 const i=t.stations.findIndex(p=>p.d>=d)
 if(i<0)return t.stations.at(-1)?.w
 if(!i)return t.stations[0].w
 const a=t.stations[i-1],b=t.stations[i]
 return a.w+(b.w-a.w)*clamp((d-a.d)/Math.max(.000001,b.d-a.d),0,1)
}
function notices(scene:Scene,row:ExtraTube){
 const tube=scene.s.tubes[row.id]
 if(!tube)return []
 const checks=scene.s.issues.filter(i=>i.area===row.id).map(i=>i.text)
 if(isHeld(tube)){
   const oversize:string[]=[]
   for(const side of ['a','b'] as const){
      const q=row[side],host=scene.s.tubes[q.tube]
      if(!host)continue
      const width=widthAt(tube,side==='a'?0:tube.length)
      const receiver=widthAt(host,q.fromB?host.length-q.at:q.at)
      if(width&&receiver&&width>receiver+.001){
         oversize.push('At '+side.toUpperCase()+', the tube is '+compact(width,3)+' mm wide and the receiver is '+compact(receiver,3)+' mm wide. Try a smaller outside diameter.')
      }
   }
   checks.unshift('Cut on hold. '+(oversize.join(' ')||'Review the profile, bends and joint geometry before making this tube.'))
 }
 if(row.a.tube===row.b.tube&&!tube.bends.length)checks.unshift('Both ends are on the same tube. Check for overlap before cutting.')
 return [...new Set(checks)]
}
export function ExtraDialog(){
 const v=useV(),u=v.prefs.unit
 const base=useRef(v.data).current,{doc}=base
 const initial=useMemo<Draft>(()=>({items:doc.design.extraTubes??[],stock:{}}),[doc])
 const [draft,change]=useState(initial)
 const [id,pick]=useState(()=>initial.items.find(t=>t.id===v.id)?.id??initial.items[0]?.id??'')
 const [whole,zoom]=useState<'triangle'|'bike'>('triangle')
 const [saving,store]=useState(false)
 const [last,show]=useState<{draft:Draft,scene:Scene}>({draft:initial,scene:base})
 const [error,fail]=useState<{draft:Draft,text:string}>()
 const locked=!!doc.setups?.locked||saving
 const patch=useMemo(()=>proposal(draft),[draft])
 useEffect(()=>{
    if(last.draft===draft)return
    let live=true
    const timer=setTimeout(async()=>{
       try{
          const next=await rpc<Doc>('update',{doc,patch})
          if(!live)return
          const solved=await solveDesign(next)
          if(live)show({draft,scene:{doc:next,s:solved}})
       }catch(e){if(live)fail({draft,text:errorText(e)})}
    },65)
    return ()=>{live=false;clearTimeout(timer)}
 },[draft,doc,patch,last])
 const {scene}=last,items=draft.items
 const issue=error?.draft===draft?error.text:''
 const ready=last.draft===draft&&!issue
 const pending=!ready&&!issue
 const index=items.findIndex(k=>k.id===id)
 const q=items[index],model=scene.s.tubes[id],stock=draft.stock[id]
 const changed=draft!==initial&&(items.length>0||initial.items.length>0)
 const hosts=[...hostIds(scene),...items.slice(0,index).map(row=>row.id)]
 // Reserve saved IDs until the deletion is applied. Reusing one in
 // the same patch would keep its old bends, tube, paint and weight.
 const free=slots.find(key=>!items.some(x=>x.id===key)&&!initial.items.some(x=>x.id===key))
 const uses=q&&inUse(doc,items,q.id)
 const checks=items.filter(t=>notices(scene,t).length)
 const warnings=q?notices(scene,q):[]
 const enabled=(kind:Start)=>!!free&&!locked&&ready&&
    (kind!=='link'||!!q&&!!model)&&(kind!=='gusset'||hosts.includes('tt')&&hosts.includes('dt'))
 const addTube=(kind:Start)=>{
    if(!free||!enabled(kind))return
    const member=createMember(kind,scene,free,q)
    change(prev=>({items:[...prev.items,member],stock:{...prev.stock,[free]:{od:kind==='link'?19.05:25.4,wall:.8}}}))
    pick(free)
 }
 const remove=()=>{
    if(!q||uses||locked)return
    const stock={...draft.stock}
    delete stock[id]
    const keep=items.filter(x=>x.id!==id)
    change({items:keep,stock})
    pick(keep[Math.max(0,index-1)]?.id??'')
 }
 const move=({side,value}:Move)=>{
    if(locked)return
    change(prev=>({...prev,items:prev.items.map(t=>t.id===id?{...t,[side]:value}:t)}))
 }
 const tune=(edit:Partial<Stock>)=>change(prev=>({...prev,stock:{...prev.stock,[id]:{...prev.stock[id],...edit}}}))
 const chooseHost=(side:End,tube:string)=>{
    if(tube==='free'){
       const chord=model?xy(sub(model.b,model.a)):pt(160,0)
       move({side,value:{tube,at:clamp(model?.chord??160,1,10000),angle:angle(chord)}})
       return
    }
    const host=scene.s.tubes[tube]
    if(!host)return
    const old=q[side]
    const ref=old.tube==='free'&&model?marker(host,xy(model[side])):{at:tenth(host.length/2),fromB:!!old.fromB}
    move({side,value:{tube,...ref}})
 }
 const fields=(side:End)=>{
    const p=q[side],cap=side.toUpperCase(),freeEnd=p.tube==='free'
    const host=scene.s.tubes[p.tube]
    const length=host?.length??0
    const ends=hostEnds(p.tube,items)
    const set=(edit:Partial<ExtraEnd>)=>move({side,value:{...p,...edit}})
    const options=side==='a'?hosts:[...hosts,'free']
    return <div className="extraEnd" key={side}>
       <div className="extraHost">
          <b style={{background:paint[side]}}>{cap}</b>
          <Select aria={'End '+cap+' host'} value={p.tube} disabled={locked}
            options={options.map(key=>[key,hostName(key)])} set={key=>chooseHost(side,key)}/>
       </div>
       {freeEnd?<>
          <NumberBox label="B chord length" v={p.at} set={at=>set({at})} min={1} max={10000} digits={3} convert={u} disabled={locked}/>
          <NumberBox label="B angle" unit="°" v={p.angle??0} set={angle=>set({angle})} min={-360} max={360} disabled={locked}/>
          <small>Square end. Zero points forward. Positive angles turn counterclockwise.</small>
       </>:host&&ends?<>
          <Select label={'Measure '+cap+' from'} inline disabled={locked} value={p.fromB?'b':'a'}
             options={[['a',slots.includes(p.tube)?tag(p.tube)+' A · '+ends[0]:ends[0]],['b',slots.includes(p.tube)?tag(p.tube)+' B · '+ends[1]:ends[1]]]}
             set={key=>set({fromB:key==='b',at:clamp(length-p.at,0,length)})}/>
          <NumberBox label={cap+' distance'} v={p.at} set={at=>set({at})} min={0} max={length} digits={3} convert={u} disabled={locked}/>
          <small>{hostName(p.tube)} centerline · {fmtU(length,u,v.prefs.digits)} {u}</small>
       </>:<Hint warning>Choose a solved tube to receive this end.</Hint>}
    </div>
 }
 const restore=()=>{
    change(last.draft)
    if(!last.draft.items.some(row=>row.id===id))pick(last.draft.items.at(-1)?.id??'')
 }
 const save=async(profile:boolean)=>{
    if(!ready||locked)return
    store(true)
    if(changed&&!await v.tryPatch(patch,true,doc)){store(false);return}
    if(q||profile){
       v.inspect('Tubes')
       v.setId(id)
    }else if(slots.includes(v.id))v.setId('st')
    if(changed)v.layers({frame:true})
    v.dismiss()
 }
 const editIssue=issue&&items.find(row=>issue.includes(row.id)&&row.id!==id)
 const text=issue?'Layout needs attention':pending?'Checking joints…':items.length+' of 8 extra tubes'
 const profile=scene.doc.design.tubes[id]
 return <ModalBox units title="Extra tubes" tag="Frame · Tube layout" extra="extraDialog" wide cycleTab x={!saving} foot={<>
    <span className="minor" role="status">{text}</span>
    {!!checks.length&&ready&&<button className="textlink extraCheck" onClick={()=>pick((checks.find(row=>items.indexOf(row)>index)??checks[0]).id)}>
      Review {checks.length} {checks.length===1?'tube':'tubes'} <ArrowRight size={14}/>
    </button>}
    <div className="grow"/>
    <Button onClick={v.dismiss} disabled={saving}>{doc.setups?.locked?'Done':'Cancel'}</Button>
    {q&&!doc.setups?.locked&&<Button icon={SlidersHorizontal} disabled={!ready||saving} onClick={()=>save(true)}>{changed?'Apply & edit profile':'Edit profile'}</Button>}
    {!doc.setups?.locked&&<Button kind="primary" icon={Check} disabled={!changed||!ready||saving} onClick={()=>save(false)}>Apply tubes</Button>}
 </>}>
   <div className="extraStarts" role="group" aria-label="Add an extra tube">
      <b>Add a tube</b>
      {starts.map(k=><button key={k} type="button" disabled={!enabled(k)} onClick={()=>addTube(k)} aria-label={'Add '+titles[k].toLowerCase()}
        title={k==='link'?(q?'Connect '+tag(id)+' to another tube':'Add a tube first'):k==='gusset'?'Connect the top and down tubes near the head tube':titles[k]}>
         <StartIcon kind={k}/>{titles[k]}<Plus size={14}/>
      </button>)}
   </div>
   <div className="extraGrid">
    <div className="extraFields">
      {doc.setups?.locked&&<Hint>Frame locked. Unlock the frame to edit tube attachments.</Hint>}
      {!free&&<Hint>{items.length===8?'This frame has all eight extra tubes.':'Apply the removals before reusing those tube numbers.'}</Hint>}
      {q?<>
         <div className="extraPick">
           <Select aria="Selected extra tube" accent value={id} set={pick} options={items.map(x=>[x.id,rowName(x)])}/>
           <IconButton title="Remove extra tube" icon={Trash2} disabled={!!uses||locked} onClick={remove}/>
         </div>
         {uses&&<div className="extraDependency">{uses.text}
           {uses.child&&<button className="textlink" onClick={()=>pick(uses.child!)}>Edit {tag(uses.child)} <ArrowRight size={13}/></button>}
         </div>}
         {fields('a')}{fields('b')}
         {stock?<div className="extraStock">
            <b>Round steel stock</b>
            <Select inline label="Outside diameter" value={String(stock.od)} set={od=>tune({od:+od})} disabled={locked}
              options={millimeterParts.map(n=>[String(n),odName(n)])}/>
            <NumberBox label="Wall" min={.1} max={stock.od/2-.01} digits={3} convert={u} v={stock.wall} set={wall=>tune({wall})} disabled={locked}/>
         </div>:profile&&<div className="extraStock">
            <b>{profile.label}</b>
            <small>{profile.material} · {profile.bends.length?profile.bends.length+' bends':'Straight'} · {fmtU(profile.wall,u,v.prefs.digits)} {u} wall</small>
         </div>}
      </>:<div className="extraStartCopy">
         <h3>Start with a mid tube</h3>
         <p>Add a tube between the seat and {doc.design.g.downPresent?'down':'head'} tubes, or choose another starting shape above.</p>
         <p>Change either attachment, then drag A and B into position. A connector can land on an earlier extra tube.</p>
         <Hint>Extra tubes have their own profiles, bends and cut lengths. The original cross brace stays under Frame members.</Hint>
      </div>}
    </div>
    <div className="extraPreview">
       <div className="extraToolbar">
          <Segment label="Layout view" value={whole} onChange={zoom} options={[['triangle','Front triangle'],['bike','Whole bike']]}/>
          {q&&<span>{issue?'Last valid layout':rowName(q)}</span>}
       </div>
       <div className="extraViewport" aria-busy={pending}>
          <LayoutView scene={scene} id={id} move={move} pick={key=>{if(items.some(x=>x.id===key))pick(key)}} whole={whole==='bike'} locked={locked}/>
       </div>
       {issue?<div className="extraIssue" role="alert">
          <Hint warning>{issue}</Hint>
          <div>{editIssue&&<Button onClick={()=>pick(editIssue.id)}>Edit {tag(editIssue.id)}</Button>}
            <Button icon={Undo2} onClick={restore}>Restore last layout</Button>
          </div>
       </div>:q&&model&&<>
          <div className="extraReadout" aria-busy={!ready}>
             <div><span>Centerline length</span><strong>{fmtU(model.length,u,v.prefs.digits)} {u}</strong></div>
             <div><span>Straight chord</span><strong>{fmtU(model.chord,u,v.prefs.digits)} {u}</strong></div>
             <div><span>Tip to tip</span><strong className={isHeld(model)?'extraCheck':''}>{isHeld(model)?'On hold':fmtU(model.blank,u,v.prefs.digits)+' '+u}</strong></div>
          </div>
          {!!warnings.length&&<div className="extraWarnings" key={id}><Hint warning>{warnings.map((warning,i)=><span key={i}>{warning}</span>)}</Hint></div>}
          <p className="extraNote">{!locked&&(q.b.tube==='free'?'Drag A along its tube or move B freely. ':'Drag A or B along its tube. ')}Distances follow the tube centerline through bends. Check joint cuts in Notching.</p>
       </>}
    </div>
   </div>
 </ModalBox>
}
