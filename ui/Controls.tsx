import React,{useRef,useState,useEffect,type ReactNode} from 'react'
import {arranged,lists,presetKey,mark,type Favorites} from './partFavorites'
import {Star,ChevronDown,ChevronRight,Info,X,AlertTriangle,Check,Lock,MoveRight,SlidersHorizontal} from 'lucide-react'
import {fmt,fmtU,compact,compactU,parseLength,parseField,clamp} from './math'
import {useV} from './studio'
import {G,Key,NumberKey,Unit,DimKey,Standard,Preset,Choices,series,references} from './types'
export function Button({children,icon:Icon,kind='',className='',...rest}:{icon?:any,kind?:string}&React.ButtonHTMLAttributes<HTMLButtonElement>){
 return <button type="button" className={`btn ${kind} ${className}`} {...rest}>{Icon&&<Icon size={16} strokeWidth={1.9}/>}{children}</button>
}
export function IconButton({icon:Icon,title,active=false,size=17,...rest}:{icon:any,title:string,active?:boolean,size?:number}&React.ButtonHTMLAttributes<HTMLButtonElement>){
 return <button aria-label={title} title={title} type="button" className={'iconbtn'+(active?' active':'')} {...rest}><Icon size={size} strokeWidth={1.85}/></button>
}
export function Segment<T extends string>({value,options,onChange,label,className=''}:{value:T,options:readonly (readonly [T,string,any?])[],onChange:(s:T)=>void,label?:string,className?:string}){
 return <div className={'segments '+className} role="group" aria-label={label}>
  {options.map(([v,n,Icon])=><button type="button" key={v} aria-pressed={v===value} className={v===value?'active':''} onClick={()=>onChange(v)}>{Icon&&<Icon size={15}/>}{n}</button>)}
 </div>
}
export function Section({name,children,action,open=true,help,icon:Icon}:{name:string,children:ReactNode,action?:ReactNode,open?:boolean,help?:string,icon?:any}){
 const [shown,set]=useState(open)
 return <section className="section"><div className="sectiontitle"><button className="sectiontoggle" onClick={()=>set(!shown)} aria-expanded={shown}>
 {Icon&&<Icon size={15}/>}<span>{name}</span>{help&&<span title={help}><Info size={13}/></span>}{shown?<ChevronDown size={15}/>:<ChevronRight size={15}/>}</button>{action}</div>
 {shown&&<div className="sectionbody">{children}</div>}</section>
}
export function Hint({children,warning=false}:{children:ReactNode,warning?:boolean}){
 return <div className={'hint'+(warning?' warning':'')}>{warning?<AlertTriangle size={15}/>:<Info size={15}/>}<span>{children}</span></div>
}
export function Switch({value,set,label,sub,disabled=false}:{value:boolean,set:(n:boolean)=>void,label:string,sub?:string,disabled?:boolean}){
 return <button type="button" className="switchrow" role="switch" disabled={disabled} aria-checked={!!value} onClick={()=>set(!value)}>
  <span>{label}{sub&&<small>{sub}</small>}</span><i className={value?'on':''}/>
 </button>
}
type Opt=string|readonly [string,string]
export function Select({value,set,options,label,aria,disabled=false,accent=false,inline=false}:{value:string,set:(v:string)=>void,options:readonly Opt[],label?:string,aria?:string,disabled?:boolean,accent?:boolean,inline?:boolean}){
 return <label className={'selectfield'+(inline?' inline':'')+(accent?' accent':'')}>
  {label&&<span>{label}</span>}
  <div className="selectwrap"><select disabled={disabled} value={value} onChange={e=>set(e.target.value)} aria-label={aria||label}>
    {options.map(row=>Array.isArray(row)?<option key={row[0]} value={row[0]}>{row[1]}</option>:<option key={row as string} value={row as string}>{row}</option>)}
  </select><ChevronDown size={14}/></div>
 </label>
}
export function StandardSelect({category,value,onPick,label,live=false,filter,custom='Custom',small=false}:{category:keyof Choices,value?:string,onPick:(id:string)=>void,label?:string,live?:boolean,filter?:(p:Preset)=>boolean,custom?:string,small?:boolean}){
 const list=series(category==='rear'||category==='front'?'wheel':category).filter(p=>!filter||filter(p))
 const {setModal,setSub,prefs,pref}=useV()
 const [frozen,keep]=useState<Favorites>()
 const shelf=lists(prefs),{favorite,recent,rest}=arranged(list,category,frozen??shelf)
 const groups=[...new Set(rest.map(v=>v.group||''))]
 const item=list.find(q=>q.id===value)
 const id=item&&presetKey(category,item.id),starred=!!id&&shelf.starred.includes(id)
 const note=item?.source&&references[item.source]
 const option=(o:Preset)=><option key={o.id} value={o.id}>{o.title}</option>
 return <div className={'preset'+(small?' small':'')}><div className="starChoice"><label className="selectfield">
 {label&&<span>{label}</span>}
 <div className="selectwrap"><select aria-label={label||String(category)} onFocus={()=>keep(shelf)} onBlur={()=>keep(undefined)} value={item?value:''} onChange={e=>{if(e.target.value)onPick(e.target.value)}}>
  <option value="" disabled>{custom}</option>
  {!!favorite.length&&<optgroup label="Favorites">{favorite.map(option)}</optgroup>}
  {!!recent.length&&<optgroup label="Recent">{recent.map(option)}</optgroup>}
  {groups.map(k=>!k?rest.filter(o=>!o.group).map(option):<optgroup key={k} label={k}>{rest.filter(o=>o.group===k).map(option)}</optgroup>)}
 </select><ChevronDown size={14}/></div>
 </label>
 {live&&id&&<IconButton icon={Star} title={(starred?'Remove from favorites · ':'Add to favorites · ')+item.title} aria-pressed={starred} onClick={()=>pref({componentLists:mark(shelf,id)})}/>}
 </div>
 {live&&note&&<button type="button" className="source" title={note.note} onClick={()=>{setSub(item!.source!);setModal('sources')}}><Info size={12}/>{note.title}</button>}
 </div>
}
export function LengthUnits(){
 const {prefs,pref}=useV()
 const set=(unit:Unit)=>{if(unit!==prefs.unit)pref({unit})}
 return <span className="lengthUnits" role="group" aria-label="Length units" title="Switch display units">
   <button type="button" aria-label="Millimeters" aria-pressed={prefs.unit==='mm'} onClick={()=>set('mm')} title="Millimeters · remembered on this computer">mm</button>
   <button type="button" aria-label="Inches" aria-pressed={prefs.unit==='in'} onClick={()=>set('in')} title="Inches · remembered on this computer">in</button>
 </span>
}
type NumProps={label:string,v:number,unit?:string,set:(v:number)=>void,validity?:(valid:boolean)=>void,convert?:Unit,digits?:number,step?:number,focus?:boolean,disabled?:boolean,min?:number,max?:number,help?:string,code?:string,auto?:boolean}
export function NumberBox({label,v,unit='mm',set,validity,convert,digits=2,step,focus,disabled,min=-20000,max=20000,help,code,auto}:NumProps){
 const input=useRef<HTMLInputElement>(null),old=useRef(v)
 const {say,failure,version,prefs}=useV()
 const display=convert??prefs.unit
 const inch=display==='in'&&unit==='mm'
 const places=unit==='mm'?prefs.digits:digits
 const previousUnit=useRef(inch),edited=useRef(false)
 const parse=(str:string)=>unit==='mm'?parseLength(str,display):parseField(str)
 const factor=inch?25.4:1
 const view=(n:number)=>compact(n/factor,places)
 // Keep a positive lower bound readable even when the display precision
 // would round it to zero, especially inch-size measurement tolerances.
 const bound=(n:number)=>validity&&n&&view(n)==='0'?compact(n/factor,8):view(n)
 const [value,change]=useState(view(v)),[bad,invalid]=useState(false)
 useEffect(()=>{if(failure&&document.activeElement!==input.current)change(view(v))},[failure])
 React.useLayoutEffect(()=>{
   if(document.activeElement!==input.current||v!==old.current||inch!==previousUnit.current){
     old.current=v;previousUnit.current=inch;change(view(v));invalid(false)
   }
 },[v,inch,places,version])
 useEffect(()=>{if(focus||auto){input.current?.focus();input.current?.select()}},[focus])
 const apply=(str:string)=>{
   // Passing through a field must retain its exact measurement. Retyping the
   // displayed length is an explicit edit, even if it looks the same.
   if(!str.trim()||(str===view(v)&&!edited.current)){change(view(v));invalid(false);validity?.(true);return}
   const n=parse(str)
   if(!Number.isFinite(n)||n<min||n>max){invalid(true);validity?.(false);change(view(v));say(`Check ${label} · enter ${bound(min)} to ${bound(max)}${unit?' '+(inch?'in':unit):''}. `,'error');return}
   change(view(n));invalid(false);validity?.(true);if(n!==v)set(n)
 }
 return <label className={'numeric'+(disabled?' locked':'')+(bad?' bad':'')} title={help}>
   <span>{code&&<i className="fieldCode">{code}</i>}{label}</span>
   <div className="well">{disabled&&<Lock size={11}/>}<input ref={input} type="text" inputMode="decimal" aria-label={label} aria-invalid={bad||undefined} value={value} readOnly={disabled}
    onFocus={e=>{edited.current=false;e.target.select();invalid(false)}}
    onInput={()=>{edited.current=unit==='mm'}} onChange={e=>change(e.target.value)}
    onBlur={e=>apply(e.target.value)} onKeyDown={e=>{
      if(e.key==='Escape'){e.preventDefault();edited.current=false;change(view(v));e.currentTarget.value=view(v);e.currentTarget.blur();e.stopPropagation()}
      if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
      if((e.key==='ArrowUp'||e.key==='ArrowDown')&&!disabled){
       e.preventDefault();edited.current=false;const dir=e.key==='ArrowUp'?1:-1
       const entered=value===view(v)?v:parse(value)
       const val=(Number.isFinite(entered)?entered:v)+(step??(unit==='°'?.1:unit==='mm'&&inch?.3175:1))*dir*(e.shiftKey?10:e.altKey?.1:1)
       const n=clamp(Math.round(val*1e6)/1e6,min,max);invalid(false);validity?.(true);set(n);change(view(n))
      }
    }}/>
    <small>{inch?'in':unit}</small>
   </div>
 </label>
}
export function Num({k,label,unit,disabled=false,value,...props}:{k:NumberKey,label:string,unit?:string,value?:number,disabled?:boolean}&Partial<Omit<NumProps,'set'|'v'|'label'>>){
 let {g,prefs,geo,focus,setFocus}=useV()
 return <NumberBox v={value??g[k]} label={label} unit={unit} disabled={disabled} convert={prefs.unit} set={n=>{geo({[k]:n});setFocus(undefined)}} focus={focus===k} {...props}/>
}
// Convert plain numeric values and grouped physical spans. Keep annotated
// catalog text and stock identifiers in their original unit.
function displayValue(value:number|string,u:string,d:number,unit:Unit,places:number){
 if(u==='mm'){
   if(typeof value==='number')return [fmtU(value,unit,places),unit]
   if(/^[+−-]?\d+(?:\.\d+)?(?:\s*[×/–]\s*[+−-]?\d+(?:\.\d+)?)*$/.test(value))
      return [value.replace(/\d+(?:\.\d+)?/g,n=>unit==='mm'&&(n.split('.')[1]?.length??0)<=places?n:compactU(+n,unit,places)),unit]
   if(value==='—'||value==='Hold')return [value,unit]
 }
 return [typeof value==='number'?fmt(value,d):value,u]
}
export function Metric({name,value,unit='mm',digits=1,tip,highlight=false,muted=false}:{name:string,value:number|string,unit?:string,digits?:number,tip?:string,highlight?:boolean,muted?:boolean}){
 const prefs=useV()?.prefs
 const [text,suffix]=displayValue(value,unit,digits,prefs?.unit??'mm',prefs?.digits??2)
 return <div className={'metric'+(highlight?' highlight':'')+(muted?' muted':'')} title={tip}><span>{name}</span><b>{text}{suffix&&<small>{suffix}</small>}</b></div>
}
export function Stat({label,n,u='mm',warn=false,d=1}:{label:string,n:number|string,u?:string,warn?:boolean,d?:number}){
 const {prefs}=useV()
 const [text,suffix]=displayValue(n,u,d,prefs.unit,prefs.digits)
 return <div className={'stat'+(warn?' warn':'')}><span>{label}</span><b>{n===999?'—':text}<small>{n===999?'':suffix}</small></b></div>
}
function cycleDialogTab(e:React.KeyboardEvent<HTMLDivElement>){
 if(e.key!=='Tab')return
 const target=e.currentTarget
 const tabs=Array.from(target.querySelectorAll<HTMLElement>('button,input,textarea,select,summary,a[href],[tabindex]'))
   .filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&el.getClientRects().length>0)
 const first=tabs[0],last=tabs.at(-1)
 if(!first||!last||e.target!==target&&e.target!==(e.shiftKey?first:last))return
 e.preventDefault()
 const next=e.shiftKey?last:first
 next.focus()
}
export function ModalBox({title,children,foot,wide=false,small=false,close,x=true,tag,extra='',cycleTab=false,units=false}:{title:string,children:ReactNode,foot?:ReactNode,wide?:boolean,small?:boolean,close?:()=>void,x?:boolean,tag?:string,extra?:string,cycleTab?:boolean,units?:boolean}){
 const {dismiss}=useV()
 const done=close??dismiss
 const modal=useRef<HTMLDivElement>(null)
 React.useLayoutEffect(()=>{
    const dialog=modal.current
    if(!cycleTab||!dialog)return
    const previous=document.activeElement as HTMLElement|null
    if(!dialog.contains(previous))dialog.focus({preventScroll:true})
    return ()=>{if(previous?.isConnected&&dialog.contains(document.activeElement))previous.focus({preventScroll:true})}
 },[cycleTab])
 return <div className="scrim" onMouseDown={e=>{if(e.target===e.currentTarget&&x)done()}}><div className={`modal ${wide?'wide':''} ${small?'small':''} ${extra}`} ref={modal} tabIndex={cycleTab?-1:undefined} role="dialog" aria-modal="true" aria-label={title} onKeyDown={cycleTab?cycleDialogTab:undefined}>
  <div className="modalHead"><div>{tag&&<div className="overline">{tag}</div>}<h2>{title}</h2></div>{units&&<LengthUnits/>}{x&&<IconButton title="Close" icon={X} onClick={done}/>}</div>
  <div className="modalBody">{children}</div>{foot&&<div className="modalFoot">{foot}</div>}
 </div></div>
}
export const frontMethods=[['stack','Reach + stack'],['front','Front-center + head tube'],['horizontal','Horizontal FC + head tube'],['wheelbase','Wheelbase + head tube'],['top','Effective top tube + slope'],['actual','Actual top tube + slope'],['bar','Handlebar X + Y'],['triangle','Compartment + BB to bar'],['hands','BB to hands + angle']]
export const fieldPairs:Record<string,[NumberKey,string,string?][]>={
 stack:[['reach','Reach'],['stack','Stack']],front:[['frontCenter','Front-center'],['headLength','Head tube']],horizontal:[['frontX','Horizontal FC'],['headLength','Head tube']],wheelbase:[['frontCenter','Wheelbase'],['headLength','Head tube']],top:[['topLength','Effective top tube'],['topAngle','Top tube slope','°']],actual:[['topLength','Actual top tube'],['topAngle','Top tube slope','°']],bar:[['barX','Bar center X'],['barY','Bar center Y']],hands:[['handDistance','BB to hands'],['handAngle','Hand angle','°']],triangle:[['compartment','Saddle to bar'],['barDistance','BB to bar']]
}
export const nameDim:Record<DimKey,string>={reach:'Reach',stack:'Stack',headAngle:'Head angle',seatAngle:'Seat angle',wheelbase:'Wheelbase',chainstay:'Chainstay',frontCenter:'Front-center',headLength:'Head tube',seatCT:'Seat tube C–T',seatCC:'Seat tube C–C',topLength:'Effective TT',drop:'BB drop',bbHeight:'BB height',standover:'Standover',trail:'Trail',forkAC:'Axle to crown',barX:'Bar X',barY:'Bar Y',saddleHeight:'Saddle height',downLength:'Down tube',actualTop:'Actual TT',chainX:'Rear X',saddleDrop:'Bar drop'}

