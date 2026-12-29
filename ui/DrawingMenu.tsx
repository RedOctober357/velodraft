import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,Eye,EyeOff,Layers,LockKeyhole,MousePointer2,Pencil,RotateCcw,Scan} from 'lucide-react'
import {bagTitle} from './bagModel'
import {lines} from './cables/paths'
import {loadName} from './mountModel'
import {Studio,useV} from './studio'
import {forkId,Layers as LayerValues,tubeLabel} from './types'
import './DrawingMenu.css'

type Layer=keyof LayerValues
type Item={title:string,layer:Layer,open?:()=>void,kind?:string,locked?:boolean}
export type DrawingContext={root:SVGSVGElement,target:Element,x:number,y:number,keyboard?:boolean}
export type HiddenPart={selector:string,title:string,note?:string}
type Props={request:DrawingContext,names:[Layer,string][],hiddenParts:HiddenPart[],setHiddenParts:(parts:HiddenPart[])=>void,close:()=>void}
const hit='[data-part],[data-drawing-part],[data-bag],[data-row],[data-bottle],[data-fitting],[data-caliper],[data-control],[data-drawing-extra],[data-yoke-model],[data-placed-part],[data-interface],[data-hood],[data-run]'
const layers='[data-drawing-layer],[data-handle],[data-mark],.dimensions'
const affects:Partial<Record<Layer,string>>={
 frame:'Includes stays, hardware, bags and mounts',wheels:'Hides both wheels',cockpit:'Includes the saddle and seatpost',
 extras:'Includes mounts, racks, fenders and guides',bags:'Hides all bags',bottles:'Keeps the mounting bosses visible',
 drive:'Includes gears, cranks and shifter',brakes:'Includes calipers, levers and rotors',cables:'Hides all cable runs',fork:'Includes fork and front caliper'
}

// Cables are deliberately transparent to normal pointer events. Only test their
// actual painted stroke here, and only above objects they overlap in paint order.
function targetAt({root,target,x,y,keyboard}:DrawingContext){
 if(!keyboard&&!target.closest(layers)){
   const rect=root.getBoundingClientRect(),p=new DOMPoint(rect.left+x,rect.top+y)
   const paths=root.querySelectorAll<SVGPathElement>('[data-drawing-main] [data-run] > path:first-of-type')
   for(const line of Array.from(paths).reverse()){
     if(!line.getClientRects().length)continue
     if(target!==root&&!(target.compareDocumentPosition(line)&Node.DOCUMENT_POSITION_FOLLOWING))continue
     const matrix=line.getScreenCTM()
     if(matrix&&line.isPointInStroke(p.matrixTransform(matrix.inverse())))return line
   }
 }
 return target
}

function resolve(el:Element,v:Studio):Item|undefined{
 const locked=!!v.doc.setups?.locked
 const component=(topic:string)=>()=>{v.inspect('Parts');v.setTopic(topic)}
 const mark=el.getAttribute('data-mark')
 if(mark&&mark!=='preview')return {title:'Markup '+(v.doc.drawing.marks.findIndex(q=>q.id===mark)+1),kind:'markup',layer:'annotations',open:()=>{v.inspect('Drawing');v.setSub(mark)}}
 if(el.hasAttribute('data-handle'))return {title:'Drag handles',layer:'handles'}
 if(el.matches('.dimensions'))return {title:'Dimensions',layer:'dims',open:()=>v.setModal('dimensions')}
 const drawingLayer=el.getAttribute('data-drawing-layer')
 if(drawingLayer==='ground')return {title:'Ground line',layer:'ground'}
 if(drawingLayer==='clear')return {title:'Clearances',layer:'clear',open:()=>v.go('Clearance'),kind:'clearances'}
 // Exclude snapshot and setup overlays, which may have different components.
 if(!el.closest('[data-drawing-main]'))return
 if(drawingLayer==='center')return {title:'Centerlines',layer:'center'}
 const data=(el as SVGElement).dataset
 if(data.bag){
   const i=Number(data.bag),q=v.s.bags[i-1]?.spec
   if(q)return {title:bagTitle(q)+' · '+i,kind:'bag',layer:'bags',open:()=>{v.go('Frame Bags');v.setSub('bag-'+i)}}
 }
 if(data.bottle||data.row){
   const i=data.bottle||data.row
   const row=v.s.mounts[Number(i)-1]
   const title=data.bottle&&row?loadName(row.spec):'Mount row'
   return {title:title+' · '+i,kind:'mount row',layer:data.bottle?'bottles':'extras',locked,open:()=>{v.setSub('mount/'+i);v.setModal('mounts')}}
 }
 if(data.fitting)return {title:'Fitting · '+data.fitting,kind:'fitting',layer:'extras',locked,open:()=>{v.setSub('fitting/'+data.fitting);v.setModal('routes')}}
 if(data.run)return {title:'Cable · '+lines.find(([key])=>key===data.run)?.[1],kind:'cable routing',layer:'cables',open:()=>{v.setSub('cable/'+data.run);v.go('Cable routing')}}
 if(data.drawingExtra){
   const [end,kind]=data.drawingExtra.split('-')
   return {title:(end==='front'?'Front ':'Rear ')+kind,kind:'cargo',layer:'extras',open:component('Cargo')}
 }
 if(data.caliper)return {title:data.caliper==='front'?'Front caliper':'Rear caliper',kind:'brakes',layer:'brakes',open:component('Brakes')}
 if(data.control)return {title:'Shifter',kind:'drivetrain',layer:'drive',open:component('Drivetrain')}
 if(data.placedPart==='yoke'||data.yokeModel)return {title:'Yoke',layer:'frame',locked,open:()=>v.inspect('Yokes')}
 if(data.interface||data.hood){
   const [id,end]=(data.interface||data.hood!).split('-')
   // A continuous hood spans both stays. It has no single stay-end editor.
   if(!/^(cs|ss)L?$/.test(id))return {title:'Dropouts',layer:'frame',locked,open:()=>v.inspect('Dropouts')}
   const side=end==='B'?'B':'A'
   return {title:tubeLabel[id]+' · end '+side,kind:'hardware fit',layer:'frame',locked,open:()=>{v.setStay(id);v.setEnd(side);v.setSub('');v.setModal('hardwareFit')}}
 }
 const id=data.drawingPart||data.part||data.placedPart
 if(!id)return
 if(id==='saddle'||id==='headset'){
   const title=id==='saddle'?'Saddle':'Headset'
   return {title,layer:'cockpit',open:component(title)}
 }
 if(id==='levers')return {title:'Brake levers',kind:'brakes',layer:'brakes',open:component('Brakes')}
 const open=()=>v.pick(id)
 if(id==='front'||id==='rear')return {title:id==='front'?'Front wheel':'Rear wheel',layer:'wheels',open}
 if(id==='bar'||id==='stem')return {title:id==='bar'?'Handlebar':'Stem',kind:'cockpit',layer:'cockpit',open:()=>v.pick('bar')}
 if(id==='post')return {title:'Seatpost',layer:'cockpit',open}
 if(id==='drive')return {title:'Drivetrain',layer:'drive',open}
 if(id==='rear-gears')return {title:'Rear gears',kind:'drivetrain',layer:'drive',open:()=>v.pick('drive')}
 if(id==='fork'||forkId(id))return {title:tubeLabel[id]||'Fork',kind:v.doc.design.forkBuild?'custom fork':'fork',layer:'fork',locked:locked&&!!v.doc.design.forkBuild,open}
 if(id==='dropout')return {title:'Dropouts',layer:'frame',locked,open}
 if(id==='linkage')return {title:'Suspension linkage',layer:'frame',locked,open}
 if(tubeLabel[id])return {title:tubeLabel[id],layer:'frame',locked,open}
}

// Only offer temporary hiding when a painted object can be isolated. Never
// use a project name or part title to form a selector. Visibility is scoped
// to the interactive bike, outside the SVG and all document/export state.
function independent(el:Element,item:Item):HiddenPart|undefined{
 if(!el.closest('[data-drawing-main]'))return
 const data=(el as SVGElement).dataset
 const entry=(selector:string,note?:string)=>({selector,title:item.title,note})
 const match=(name:string,value:string)=>'[data-'+name+'="'+CSS.escape(value)+'"]'
 for(const name of ['bag','bottle','fitting','run','caliper','control','drawing-extra']){
   const value=el.getAttribute('data-'+name)
   if(value)return entry(match(name,value),name==='bottle'?'Mounting bosses stay visible':undefined)
 }
 if(data.row)return entry(match('row',data.row)+' > :not([data-bottle])','All bosses in this row')
 const id=data.drawingPart||data.part
 if(!id)return
 if(id==='post')return entry('[data-drawing-only="post"]','Includes clamp and collar')
 if(id==='bar')return entry('[data-drawing-only="bar"]','Levers and stem stay visible')
 if(id==='fork'){
   if(el.querySelector('[data-custom-fork]'))return
   return entry('[data-part="fork"]',el.querySelector('[data-caliper]')?'Includes front caliper':'Fork assembly')
 }
 if(id==='front'||id==='rear')return entry(match('part',id),'Includes the rotor when fitted')
 if(id==='linkage'||id==='dropout'||id==='drive')return
 if(data.drawingPart)return entry(match('drawing-part',id))
 if(tubeLabel[id])return entry(match('part',id),'Attachments stay in place')
}

function visibleParts(root:SVGSVGElement,v:Studio,hidden:HiddenPart[]){
 const items=new Map<string,Element>()
 for(const el of root.querySelectorAll(hit+',[data-mark]')){
   const item=resolve(el,v)
   if(!item?.open||items.has(item.title))continue
   const rect=el.getBoundingClientRect()
   if(!rect.width&&!rect.height)continue
   const part=independent(el,item)
   if(part&&hidden.some(q=>q.selector===part.selector))continue
   items.set(item.title,el)
 }
 return [...items].sort(([a],[b])=>a.localeCompare(b))
}

export function DrawingMenu({request,names,hiddenParts,setHiddenParts,close}:Props){
 const v=useV(),ref=useRef<HTMLDivElement>(null)
 const [section,setSection]=useState<'main'|'parts'|'hidden'|'restore'>('main')
 const [selected,select]=useState<Element>()
 const target=useMemo(()=>targetAt(request).closest(hit+','+layers),[request])
 const node=selected??target
 const item=node?resolve(node,v):undefined
 const part=node&&item?independent(node,item):undefined
 const hidden=names.filter(([key])=>v.layer[key]===false&&!(v.doc.design.loadout==='bike'&&(key==='bottles'||key==='bags')))
 const label=(key:Layer)=>names.find(([k])=>k===key)?.[1]
 const dismiss=()=>{close();request.root.focus({preventScroll:true})}
 const act=(fn:()=>void)=>()=>{dismiss();fn()}
 const back=()=>{if(section==='main'&&selected){select(undefined);setSection('parts')}else setSection('main')}
 useLayoutEffect(()=>{
   const menu=ref.current!,box=menu.parentElement!
   const position=()=>{
     menu.style.left=Math.max(6,Math.min(request.x,box.clientWidth-menu.offsetWidth-6))+'px'
     menu.style.top=Math.max(6,Math.min(request.y,box.clientHeight-menu.offsetHeight-6))+'px'
   }
   position()
   menu.scrollTop=0
   menu.querySelector('button')?.focus({preventScroll:true})
   const observer=new ResizeObserver(position)
   observer.observe(box);observer.observe(menu)
   return ()=>observer.disconnect()
 },[request,section,selected])
 useEffect(()=>{
   const outside=(e:Event)=>{
     // Let Feedback capture the menu itself before its dialog takes focus.
     if((e.target as Element)?.closest?.('.fbTrigger'))return
     if(!ref.current?.contains(e.target as Node))close()
   }
   document.addEventListener('pointerdown',outside,true)
   document.addEventListener('focusin',outside,true)
   window.addEventListener('blur',close)
   return ()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('focusin',outside,true);window.removeEventListener('blur',close)}
 },[close])
 const keyDown=(e:React.KeyboardEvent<HTMLDivElement>)=>{
   if(['Control','Meta','Shift','Alt'].includes(e.key))return
   if(e.ctrlKey||e.metaKey||/^[1-9]$/.test(e.key)){close();return}
   e.stopPropagation()
   if(e.key==='Tab'){dismiss();return}
   if(e.key==='Escape'){e.preventDefault();dismiss();return}
   if(e.key==='ArrowLeft'){e.preventDefault();back();return}
   const buttons=Array.from(e.currentTarget.querySelectorAll('button'))
   const i=buttons.indexOf(document.activeElement as HTMLButtonElement)
   if(e.key==='ArrowRight'&&buttons[i]?.hasAttribute('aria-haspopup')){e.preventDefault();buttons[i].click();return}
   const next={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:buttons.length-1}[e.key]
   if(next!=null){e.preventDefault();buttons[(next+buttons.length)%buttons.length].focus()}
 }
 const row={className:'rowbtn',role:'menuitem',tabIndex:-1,type:'button'} as const
 const heading=section==='hidden'?'Hidden layers':section==='parts'?'Choose a part':section==='restore'?'Hidden parts':item?.title||'Bike drawing'
 return <div ref={ref} className="pop drawingMenu" role="menu" aria-label={heading} onKeyDown={keyDown}>
   <div className="drawingMenuTitle">{heading}
     {section==='main'&&item?.locked&&<small><LockKeyhole size={12}/> Frame locked</small>}
     {section==='restore'&&<small>Temporary hides reset when the design or view changes. Layer settings stay separate.</small>}
   </div>
   {section==='main'?<>
     {item?.open&&<button {...row} onClick={act(item.open)}>{item.locked?<Eye size={15}/>:<Pencil size={15}/>}{item.locked?'View':'Edit'} {item.kind||item.title.toLowerCase()}</button>}
     {part&&<button {...row} aria-label="Hide only this part" aria-describedby="drawing-part-effect" onClick={act(()=>setHiddenParts([...hiddenParts,part]))}>
       <EyeOff size={15}/><span>Hide only this part<small id="drawing-part-effect">This view only{part.note&&' · '+part.note}</small></span>
     </button>}
     {item&&<button {...row} aria-label={'Hide '+label(item.layer)+' layer'} aria-describedby={affects[item.layer]?'drawing-layer-effect':undefined} onClick={act(()=>v.layers({[item.layer]:false}))}>
       <Layers size={15}/><span>Hide {label(item.layer)} layer{affects[item.layer]&&<small id="drawing-layer-effect">{affects[item.layer]}</small>}</span>
     </button>}
     <button {...row} aria-haspopup="menu" onClick={()=>setSection('parts')}><MousePointer2 size={15}/>Choose a part<ChevronRight size={14}/></button>
     {!item&&<button {...row} onClick={act(v.fit)}><Scan size={15}/>Fit drawing</button>}
     {hiddenParts.length>0&&<button {...row} aria-haspopup="menu" onClick={()=>setSection('restore')}><Eye size={15}/>Show hidden parts ({hiddenParts.length})<ChevronRight size={14}/></button>}
     {hiddenParts.length>0&&<button {...row} onClick={act(()=>setHiddenParts([]))}><RotateCcw size={15}/>Restore all parts</button>}
     {hidden.length>0&&<button {...row} aria-haspopup="menu" onClick={()=>setSection('hidden')}><Layers size={15}/>Show hidden layers ({hidden.length})<ChevronRight size={14}/></button>}
     {v.model!=='bike'&&<button {...row} onClick={act(()=>{v.setModel('bike');v.fit()})}><Eye size={15}/>Complete bike view</button>}
   </>:<>
     {section==='parts'?visibleParts(request.root,v,hiddenParts).map(([title,el])=><button {...row} key={title} aria-haspopup="menu" onClick={()=>{select(el);setSection('main')}}>{title}<ChevronRight size={14}/></button>):
       section==='restore'?<>
         <button {...row} onClick={act(()=>setHiddenParts([]))}><RotateCcw size={15}/>Restore all parts</button>
         {hiddenParts.map(part=>{
           const el=request.root.querySelector('[data-drawing-main] '+part.selector)
           const parent=el&&hiddenParts.find(other=>other!==part&&el.parentElement?.closest(other.selector))
           const blocked=!el?'Its layer is still hidden':parent?parent.title+' is still hidden':''
           return <button {...row} key={part.selector} onClick={act(()=>setHiddenParts(hiddenParts.filter(q=>q!==part)))}>
             <Eye size={15}/><span>{blocked?'Restore':'Show'} {part.title}{blocked&&<small>{blocked}</small>}</span>
           </button>
         })}
       </>:
       hidden.map(([key,name])=>{
         const extra:Layer[]=key==='bottles'||key==='bags'?['frame']:[]
         const reveal=extra.filter(k=>v.layer[k]===false)
         const bike=(key==='bags'&&v.model==='frame')||v.model!=='bike'&&['bottles','cockpit','drive','brakes','cables'].includes(key)
         const also=[...reveal.map(label),...bike?['Complete bike view']:[]]
         return <button {...row} key={key} onClick={act(()=>{
           v.layers({[key]:true,...Object.fromEntries(reveal.map(k=>[k,true]))})
           if(bike){v.setModel('bike');v.fit()}
         })}><Eye size={15}/><span>Show {name} layer{also.length>0&&<small>Also shows {also.join(', ')}</small>}</span></button>
       })}
     <button {...row} onClick={back}><ChevronLeft size={14}/>Back</button>
   </>}
 </div>
}
