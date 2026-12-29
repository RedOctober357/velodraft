import React,{useEffect,useMemo,useRef,useState} from 'react'
import type {Scene,V,Unit} from '../types'
import type {Attachment,Bag,BagPlan} from '../bagModel'
import type {Face,Update} from './panelMath'
import type {Tie} from './mounts'
import {attachmentProjection,type AttachmentProjection} from './attachmentProjection'
import {clamp,fmtU,linePath,pt,sub} from '../math'
import {attachmentRows,openStations,nearest,mirrorPair,type Band} from './attachmentSpace'

export type AttachmentEdit={row:number,select:(row:number)=>void,group:boolean}
type Handle={tie:Tie,path:AttachmentProjection,row:number,member:number}
type Gesture={item:Handle,grab:V,id:number,at:number,whole:boolean,host:SVGGElement,free:Band[]}
type Props={scene:Scene,plan:BagPlan,q:Bag,face:Face,project:(p:V)=>V,point:(e:React.PointerEvent)=>V,edit:AttachmentEdit,update:Update,units:Unit,digits:number}

// A solved station may have more precision than the drag increment.
// Returning to it must leave the original row and spacing untouched.
export function dragStation(original:number,station:number,lo:number,hi:number){
 return Math.abs(station-original)<1e-6?original:clamp(Math.round(station*10)/10,lo,hi)
}

// Extract just the moved strap from a repeated group. Preserve the spacing,
// width, offsets and order of every other strap. Linked lacing moves as one.
export function placedRows(rows:Attachment[],row:number,member:number,at:number,whole:boolean){
 const a=rows[row]
 if(a.mirrored)return {attachments:rows.map((v,i)=>i===row?mirrorPair(a,at):v),row}
 if(whole||a.count===1)return {attachments:rows.map((v,i)=>i===row?{...a,at:at-member*a.pitch}:v),row}
 const before=member?[{...a,count:member}]:[]
 const after=member+1<a.count?[{...a,count:a.count-member-1,at:a.at+(member+1)*a.pitch}]:[]
 return {attachments:[...rows.slice(0,row),...before,{...a,count:1,at},...after,...rows.slice(row+1)],row:row+before.length}
}
export function AttachmentHandles({scene,plan,q,face,project,point,edit,update,units,digits}:Props){
 const gesture=useRef<Gesture|null>(null)
 const [preview,set]=useState<{item:Handle,at:number,whole:boolean}>()
 const rows=attachmentRows(q,plan)
 const items=useMemo(()=>{
   const paths=new Map<string,AttachmentProjection>()
   const order=Array.from(new Set((plan.ties??[]).map(t=>t.row)))
   return (plan.ties??[]).flatMap((tie):Handle[]=>{
     if(tie.side==='left'&&q.side==='both'||tie.spec.kind==='bolts'||tie.spec.kind==='cage')return []
     const key=tie.side+':'+tie.spec.tube
     const path=paths.get(key)??attachmentProjection(scene,tie,face,plan.poses?.find(p=>p.side===tie.side))
     if(!path)return []
     paths.set(key,path)
     const row=q.attachments?tie.row-1:order.indexOf(tie.row)
     return [{tie,path,row,member:tie.number-1}]
   })
 },[scene,plan,face,q])
 const selected=items.find(v=>v.row===Math.min(edit.row,rows.length-1))
 const guide=selected?.path
 const cancel=()=>{
   const g=gesture.current
   gesture.current=null;set(undefined)
   if(g?.host.hasPointerCapture(g.id))g.host.releasePointerCapture(g.id)
 }
 useEffect(()=>{
   const esc=(e:KeyboardEvent)=>{
     if(!gesture.current||e.key!=='Escape')return
     e.preventDefault();e.stopImmediatePropagation();cancel()
   }
   window.addEventListener('keydown',esc,true)
   return ()=>window.removeEventListener('keydown',esc,true)
 },[])
 const move=(e:React.PointerEvent)=>{
   const g=gesture.current
   if(!g||g.id!==e.pointerId)return
   e.stopPropagation()
   const {path,tie,member}=g.item,a=tie.spec
   const lo=path.min+(g.whole&&!a.mirrored?member*a.pitch:0),hi=path.max-(g.whole&&!a.mirrored?(a.count-member-1)*a.pitch:0)
   if(hi<lo)return
   const station=path.station(sub(point(e),g.grab),g.at)
   const target=dragStation(tie.station,station,lo,hi)
   // Leave the original value untouched on a no-op, even on an older
   // layout that was saved with an overlap or an out-of-range position.
   g.at=target===tie.station?target:nearest(g.free,target,g.at)??tie.station
   set({item:g.item,at:g.at,whole:g.whole})
 }
 const begin=(e:React.PointerEvent<SVGGElement>,item:Handle,direct=false)=>{
   if(!e.isPrimary||e.button!==0||e.shiftKey||gesture.current)return
   const {tie,path,row,member}=item
   if(!rows[row])return
   e.stopPropagation();e.preventDefault()
   e.currentTarget.ownerSVGElement?.focus({preventScroll:true})
   const whole=!!tie.spec.mirrored||edit.group||tie.spec.kind==='lace'||e.ctrlKey||e.metaKey
   edit.select(row)
   if(!whole&&rows.length+Number(member>0)+Number(member+1<tie.spec.count)>32)return
   const grab=direct?pt(0,0):sub(point(e),path.point(tie.station))
   const split=placedRows(rows,row,member,tie.station,whole)
   const moving=split.attachments[split.row]
   const shift=whole&&!moving.mirrored?member*moving.pitch:0
   const allowed=openStations(scene,plan,q,split.attachments,moving,split.row)
   const free=moving.mirrored&&member===1?allowed.map(([l,h]):Band=>[-h,-l]).reverse():
      allowed.map(([l,h]):Band=>[l+shift,h+shift])
   gesture.current={item,grab,at:tie.station,whole,id:e.pointerId,host:e.currentTarget,free}
   e.currentTarget.setPointerCapture(e.pointerId)
   if(direct)move(e)
 }
 const finish=(e:React.PointerEvent)=>{
   const g=gesture.current
   if(!g||g.id!==e.pointerId)return
   e.stopPropagation()
   const {row,member,tie}=g.item
   cancel()
   if(Math.abs(g.at-tie.station)<1e-6)return
   const placed=placedRows(rows,row,member,g.at,g.whole)
   update({attachments:placed.attachments})
   edit.select(placed.row)
 }
 const events={onPointerMove:move,onPointerUp:finish,onPointerCancel:cancel,onLostPointerCapture:cancel}
 const trace=guide?linePath(Array.from({length:101},(_,i)=>project(guide.point(guide.min+(guide.max-guide.min)*i/100)))):''
 const to=(h:Handle)=>{
   let at=h.tie.station
   if(preview&&preview.item.row===h.row&&(preview.whole||preview.item.member===h.member)){
     const sign=h.tie.spec.mirrored&&preview.item.member!==h.member?-1:1
     at+=sign*(preview.at-preview.item.tie.station)
   }
   return project(h.path.point(at))
 }
 const marker=preview&&to(preview.item)
 return <g data-bag-ties="">
    {selected&&<g data-bag-support={selected.tie.spec.tube} cursor="crosshair" {...events} onPointerDown={e=>begin(e,selected,true)}>
      <title>Click the dashed line to move the selected attachment</title>
      <path d={trace} fill="none" stroke="transparent" strokeWidth={13}/>
      <path d={trace} fill="none" stroke="#247aad" strokeWidth={1.5} strokeDasharray="6 5" pointerEvents="none"/>
    </g>}
    {items.map(h=>{
        const p=to(h),hot=h.row===selected?.row
        return <g key={h.row+':'+h.member} transform={'translate('+p.x+' '+p.y+')'} className="bagGrip"
           data-bag-tie={h.row+1} data-strap={h.member+1} data-station={h.tie.station}
           onPointerDown={e=>begin(e,h)} {...events}>
           <title>{'Group '+(h.row+1)+' · '+fmtU(h.tie.station,units,digits)+' '+units+' · drag to position'}</title>
           <circle r={12} fill="transparent"/>
           <circle className="bagVertex" r={hot?6.5:5} fill={hot?'#b64317':'white'} stroke={hot?'white':'#164d78'} strokeWidth={2}/>
           {hot&&<circle r={2} fill="#fff" pointerEvents="none"/>}
        </g>
    })}
    {marker&&preview&&<g pointerEvents="none" transform={'translate('+marker.x+' '+marker.y+')'}>
       <rect x={-43} y={-34} width={86} height={21} rx={5} fill="#1e2838"/>
       <text y={-20} fill="#fff" textAnchor="middle" fontSize={12}>{fmtU(preview.at,units,digits)} {units}</text>
    </g>}
 </g>
}
