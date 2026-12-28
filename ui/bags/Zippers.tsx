import React,{useId,useRef,useState,useEffect} from 'react'
import {createPortal} from 'react-dom'
import {DialogFeedback} from '../feedback/Feedback'
import {ArrowLeftRight,Check,Plus,Trash2,X} from 'lucide-react'
import {Button,IconButton,NumberBox,Segment,Select,LengthUnits} from '../Controls'
import {useV} from '../studio'
import {clamp,dist,fmtU,linePath,pt} from '../math'
import type {Bag,Zipper,BagPlan} from '../bagModel'
import type {Scene} from '../types'
import {bounds,dataUrl,defaultFinish,surface,useBagTextures} from './finish'
import {run} from './zipper'
import './zippers.css'
type Props={scene:Scene,plan?:BagPlan,q:Bag,update:(patch:Partial<Bag>)=>void}
type Face=Zipper['face']
type XY=[number,number]
type Drag={id:number,item:Zipper,index:number,end:'a'|'b'|'body',start:XY}
const n1=(n:number)=>Math.round(clamp(n,-5000,5000)*10)/10
const coords=(n:XY)=>pt(n[0],n[1])
const length=(z:Zipper)=>dist(coords(z.a),coords(z.b))
function labels(q:Bag):[string,string]{
 if(q.kind==='fork')return ['Outboard','Inboard']
 if(q.kind==='handlebar')return ['Front','Bar side']
 return ['Drive side','Non-drive']
}
export function Zippers({q,scene,plan,update}:Props){
 const modal=useRef<HTMLDialogElement>(null),view=useRef<SVGGElement>(null),drag=useRef<Drag|undefined>(undefined)
 const [rows,store]=useState<Zipper[]>([]),[selected,choose]=useState(0),[side,face]=useState<Face>('outer')
 const [placing,add]=useState(false),[first,start]=useState<XY>(),[pointer,move]=useState<XY>()
 const [inherit,auto]=useState(false)
 const id=useId().replace(/[^a-z0-9_-]/gi,'')+'-zip-clip'
 const {unit:units,digits}=useV().prefs
 useBagTextures(scene)
 const fmt=(n:number)=>fmtU(n,units,digits)+' '+units
 const list=plan?.zippers??q.zippers??[],z=rows[selected],show=z?.face===side&&!placing
 const f=q.finish??defaultFinish(q),words=labels(q)
 const text=(k:Face)=>words[k==='outer'?0:1]
 const points=plan?.profile??[],enabled=q.enabled&&points.length>=3&&plan?.spec.kind===q.kind
 const mirror=(side==='inner')!==(q.kind==='fork'&&q.side==='left')
 const picture=enabled&&plan?surface(scene,plan,side,mirror):undefined
 const {x0,x1,y1,w,h}=bounds(points)
 const pad=Math.max(w,h)*.09
 // Keep the drag targets screen sized across different aspect ratios.
 const [size,resize]=useState([575,340])
 useEffect(()=>{
    const svg=view.current?.ownerSVGElement
    if(!svg)return
    const sensor=new ResizeObserver(([{contentRect:r}])=>{
       if(r.width>0&&r.height>0)resize([r.width,r.height])
    })
    sensor.observe(svg)
    return ()=>sensor.disconnect()
 },[enabled])
 const unit=Math.max((w+pad*2)/size[0],(h+pad*2)/size[1])
 const active=(v:boolean)=>{start(undefined);move(undefined);add(v)}
 const pick=(idx:number)=>{choose(idx);if(rows[idx])face(rows[idx].face);active(false)}
 const open=(place:boolean)=>{
    choose(0);face(list[0]?.face??'outer');store(list);auto(q.zippers===undefined)
    active(place);modal.current?.showModal()
    if(modal.current)modal.current.scrollTop=0
 }
 const apply=()=>{
    update({zippers:inherit?undefined:rows,zipperBasis:!inherit&&rows.length?plan?.zipperBasis:undefined})
    modal.current?.close()
 }
 const change=(p:Partial<Zipper>,i=selected)=>{
    store(arr=>arr.map((v,k)=>i===k?{...v,...p}:v));auto(false)
 }
 const project=(e:React.PointerEvent):XY=>{
    const matrix=view.current!.getScreenCTM()!.inverse()
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix)
    return [n1(p.x),n1(p.y)]
 }
 const locate=(e:React.PointerEvent)=>{
    if(e.button!==0||!placing||rows.length>=16)return
    const p=project(e)
    if(!first){start(p);move(p);return}
    if(dist(coords(p),coords(first))<.1)return
    auto(false);store([...rows,{a:first,b:p,face:side,width:5,color:f.zip}]);choose(rows.length);active(false)
 }
 const begin=(e:React.PointerEvent<SVGElement>,i:number,end:Drag['end'])=>{
   if(e.button!==0||placing)return
   e.stopPropagation();pick(i)
   drag.current={id:e.pointerId,index:i,item:rows[i],end,start:project(e)}
   e.currentTarget.ownerSVGElement!.setPointerCapture(e.pointerId)
 }
 const slide=(e:React.PointerEvent)=>{
    const a=drag.current
    if(placing){if(first)move(project(e));return}
    if(!a||a.id!==e.pointerId)return
    const p=project(e)
    if(a.end==='body'){
       const shift=(v:XY):XY=>[n1(v[0]+p[0]-a.start[0]),n1(v[1]+p[1]-a.start[1])]
       change({a:shift(a.item.a),b:shift(a.item.b)},a.index)
    }else change({[a.end]:p},a.index)
 }
 const reset=()=>{drag.current=undefined}
 const axes=(name:'a'|'b')=><div className="zipFields">
    {(['X','Y'] as const).map((axis,k)=><NumberBox key={axis} label={name.toUpperCase()+' '+axis} min={-5000} max={5000}
        v={z[name][k]} convert={units} set={v=>change({[name]:k?[z[name][0],v]:[v,z[name][1]]})}/>)}
 </div>
 return <div className="bagZips">
   <div className="bagGroupHead">Zippers</div>
   <div className="bagZipBtns">
     <Button disabled={!enabled} onClick={()=>open(false)}>{list.length?'Edit zippers ('+list.length+')':'Manage zippers'}</Button>
     <Button disabled={!enabled||list.length>=16} icon={Plus} onClick={()=>open(true)}>Add zipper</Button>
   </div>
   {list.length>0&&<p className="bagGuide">{q.zippers===undefined?'Suggested · ':''}{q.sideProfile?'Projected lengths · ':''}{list.map(a=>text(a.face)+' '+fmt(length(a))).join(' · ')}</p>}
   {createPortal(<dialog ref={modal} aria-label="Zipper layout" className="zipDialog" onKeyDown={e=>{
      e.stopPropagation();if(placing&&e.key==='Escape'){e.preventDefault();active(false)}
   }} onClose={reset}>
     <header><div><h2>Zipper layout</h2><p>{q.sideProfile?'Lengths are projected onto the front view. Check the full path over slopes and folds.':'Position each opening on its finished panel.'} A is the pull end.</p></div>
       <LengthUnits/>
       <DialogFeedback/>
       <IconButton title="Close zipper layout" icon={X} onClick={()=>modal.current?.close()}/>
     </header>
     <div className="zipBody">
       <div className="zipSheet">
         <div className="zipBar">
           <Segment label="View panel" value={side} options={[[ 'outer',words[0]],['inner',words[1]]]} onChange={v=>{
              face(v);choose(rows.findIndex(r=>r.face===v));start(undefined);move(undefined)
           }}/>
           <span>{rows.filter(r=>r.face===side).length} on this side</span>
         </div>
         {enabled&&<svg aria-label="Place zipper endpoints" role="img" viewBox={[mirror?-x1-pad:x0-pad,-y1-pad,w+2*pad,h+2*pad].join(' ')}
           onPointerDown={locate} onPointerMove={slide} onPointerUp={reset} onLostPointerCapture={reset} onPointerCancel={reset}
           style={{cursor:placing?'crosshair':'default'}}>
          <g transform={mirror?'scale(-1 -1)':'scale(1 -1)'} ref={view}>
           <defs><clipPath id={id}><path d={linePath(points,true)}/></clipPath></defs>
           <path d={linePath(points,true)} stroke={f.trim} strokeWidth={2.3} fill={f.face.color}/>
           {picture&&<g clipPath={'url(#'+id+')'}><image href={dataUrl(picture)} preserveAspectRatio="none" x={x0} y={-y1} width={w} height={h} transform="scale(1 -1)"/></g>}
           {rows.map((r,i)=>{
              if(r.face!==side)return null
              const g=run(r),d=linePath([g.a,g.b]),selectedRun=show&&selected===i
              return <g key={i} data-zipper={i+1} strokeLinecap="round" fill="none" style={{cursor:placing?'crosshair':'move'}}
                       onPointerDown={e=>begin(e,i,'body')}>
                {selectedRun&&<path d={d} stroke="#fafafa" strokeWidth={r.width+unit*4}/>}
                <path d={d} stroke={f.trim} strokeWidth={r.width}/>
                <path d={d} stroke={r.color} strokeWidth={r.width*.46} strokeDasharray="2 1.3"/>
                <path d={d} stroke="transparent" strokeWidth={Math.max(unit*18,r.width)}/>
                {(['a','b'] as const).map(k=><g key={k} data-zip-end={k} transform={'translate('+r[k].join(' ')+') scale('+(mirror?-unit:unit)+' '+(-unit)+')'}
                 onPointerDown={e=>begin(e,i,k)} style={{cursor:placing?'crosshair':'grab'}}>
                  <circle fill="transparent" r={selectedRun?15:11}/>
                  <circle r={selectedRun?11:6} fill={selectedRun?'#b04420':r.color} stroke="white" strokeWidth={1.6}/>
                  {selectedRun&&<text fill="white" y={3.7} fontSize={11} fontWeight={700} textAnchor="middle">{k.toUpperCase()}</text>}
                </g>)}
              </g>
           })}
           {placing&&first&&<>
             {pointer&&<path d={linePath([coords(first),coords(pointer)])} stroke="#ffda92" strokeWidth={4*unit} strokeDasharray={5*unit+' '+2*unit}/>}
             <circle cx={first[0]} cy={first[1]} r={7*unit} stroke="white" strokeWidth={1.5*unit} fill="#b04420"/>
           </>}
          </g>
         </svg>}

         <p className={placing?'zipAction':''}>{placing?first?'Click the second end B'+(pointer?' · '+fmt(dist(coords(pointer),coords(first))):''):'Click the pull end A first.':
           show?'Drag either end or move the whole zipper.':'Choose an opening or draw one on this panel.'}</p>
       </div>
       <div className="zipControls">
         <div className="zipBar">
           <b>Openings · {rows.length}/16</b>
           {placing?<Button onClick={()=>active(false)}>Stop drawing</Button>:<Button disabled={rows.length>=16} icon={Plus} onClick={()=>active(true)}>Draw zipper</Button>}
         </div>
         {!!rows.length&&<Select aria="Selected zipper" value={selected<0?'':String(selected)} set={s=>pick(+s)} options={[
           ...selected<0?[['','Select a zipper'] as const]:[],
           ...rows.map((p,j)=>[String(j),(j+1)+' · '+text(p.face)+' · '+fmt(length(p))] as const)
         ]}/>}
         {show&&<>
           <div className="zipBar">
             <strong>{q.sideProfile?'Projected · ':''}{fmt(length(z))}</strong>
             <Button icon={ArrowLeftRight} onClick={()=>change({a:z.b,b:z.a})}>Reverse pull</Button>
           </div>
           {axes('a')}{axes('b')}
           <NumberBox label="Tape width" v={z.width} min={1} max={50} set={width=>change({width})} convert={units}/>
           <label className="bagTint">Zipper color<input aria-label="Zipper color" type="color" value={z.color} onChange={e=>change({color:e.target.value})}/></label>
           <div className="zipBar">
             <Button onClick={()=>{const v=side==='inner'?'outer':'inner';change({face:v});face(v)}}>Move to {text(side==='inner'?'outer':'inner').toLowerCase()}</Button>
             <IconButton icon={Trash2} title="Remove zipper" onClick={()=>{
               const updated=rows.filter((_,j)=>j!==selected)
               store(updated);auto(false);choose(updated.findIndex(o=>o.face===side))
             }}/>
           </div>
         </>}
         {placing&&<p>Click two points on the fabric. Choose a panel first to put a zipper on the other side.</p>}
         <div className="zipBar">
            <button type="button" className="textlink" disabled={placing||inherit} onClick={()=>{update({zippers:undefined,zipperBasis:undefined});modal.current?.close()}}>Use automatic</button>
            <button type="button" className="textlink" disabled={!rows.length} onClick={()=>{store([]);auto(false);active(false)}}>Remove all</button>
         </div>
       </div>
     </div>
     <footer>
       <p>Review edge and overlap warnings in the bag layout.</p>
       <Button onClick={()=>modal.current?.close()}>Cancel</Button>
       <Button icon={Check} kind="primary" disabled={!!first} onClick={apply}>Set zippers</Button>
     </footer>
   </dialog>,document.querySelector('.app')??document.body)}
 </div>
}
