import React,{useLayoutEffect,useId,useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Check,ChevronDown,Search} from 'lucide-react'
import {description,nameOf,fittings,type Slot,type RearPart} from './rearPartsData'

const fold=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
export function BodyPicker({slot,rows,selected,onPick}:{slot:Slot,rows:RearPart[],selected:RearPart,onPick:(row:RearPart)=>void}){
 const label=slot==='dropout'?'Dropout':'Yoke'
 const list=rows.map(r=>({
   id:r.id,group:r.brand,label:r.title,note:description(r,slot),badge:r.id.startsWith('local-')?'Local':'',
   keywords:[r.brake,r.hanger,r.kind,...fittings(r).flatMap(a=>[a.id,a.title]),r.inserts?'slider sliding paragon thru axle UDH':r.travel?'slider sliding':'',r.note].filter(Boolean).join(' '),
   name:nameOf(r)
 }))
 return <HardwareMenu rows={list} selected={selected.id} display={nameOf(selected)} title={label+' model'} noun={slot}
  hint={slot==='dropout'?'Find a brand, model or interface':'Find a brand, model or tube size'}
  onPick={id=>{const item=rows.find(r=>r.id===id);if(item)onPick(item)}}/>
}

export type MenuRow={id:string,group:string,label:string,note:string,name:string,keywords:string,badge?:string}
type Props={title:string,noun:string,hint:string,display:string,rows:MenuRow[],selected:string,onPick:(id:string)=>void}
export function HardwareMenu({title,noun,hint,rows,selected,display,onPick}:Props){
 const [open,show]=useState(false),[search,query]=useState(''),[index,focus]=useState(0)
 const input=useRef<HTMLInputElement>(null),trigger=useRef<HTMLButtonElement>(null),menu=useRef<HTMLDivElement>(null)
 const list=useId()
 const names=search.trim().toLowerCase().split(/\s+/).map(fold).filter(Boolean)
 const groups=new Map<string,MenuRow[]>()
 for(const row of rows){
   const searchText=fold([row.group,row.label,row.id,row.name,row.keywords,row.badge,row.note].join(' '))
   if(!names.every(n=>searchText.includes(n)))continue
   if(!groups.has(row.group))groups.set(row.group,[])
   groups.get(row.group)!.push(row)
 }
 const filtered=Array.from(groups.values()).flat()
 const close=(restore=true)=>{show(false);query('');if(restore)trigger.current?.focus({preventScroll:true})}
 const choose=(r:MenuRow)=>{onPick(r.id);close()}
 const begin=(q='')=>{query(q);focus(q?0:Math.max(0,filtered.findIndex(r=>r.id===selected)));show(true)}
 useLayoutEffect(()=>{
   if(!open||!trigger.current||!menu.current)return
   const box=menu.current,button=trigger.current
   const place=()=>{
     const r=button.getBoundingClientRect(),w=Math.min(428,innerWidth-24)
     const above=r.top>innerHeight-280&&r.top>innerHeight-r.bottom
     Object.assign(box.style,{top:above?'auto':r.bottom+6+'px',bottom:above?innerHeight-r.top+6+'px':'auto',maxHeight:Math.max(140,Math.min(474,(above?r.top:innerHeight-r.bottom)-18))+'px',left:Math.max(12,Math.min(r.left,innerWidth-w-12))+'px',width:w+'px'})
   }
   place()
   input.current?.focus({preventScroll:true})
   const outside=(e:Event)=>{if(!box.contains(e.target as Node)&&!button.contains(e.target as Node))close(false)}
   window.addEventListener('pointerdown',outside,true)
   window.addEventListener('resize',place)
   window.addEventListener('scroll',place,true)
   return()=>{window.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true)}
 },[open])
 useLayoutEffect(()=>{
   if(open)document.getElementById(list+'-'+index)?.scrollIntoView({block:'nearest'})
 },[open,index,search])
 useEffect(()=>{if(open&&index>=filtered.length)focus(0)},[open,index,filtered.length])
 const keys=(e:React.KeyboardEvent)=>{
    e.stopPropagation()
    if(e.key==='Tab'){close();return}
    if(e.key==='Escape'){e.preventDefault();close();return}
    if(!filtered.length)return
    if(e.target===input.current&&search.length&&(e.key==='Home'||e.key==='End'))return
    if(e.key==='Enter'){e.preventDefault();choose(filtered[index]||filtered[0]);return}
    if(['ArrowDown','ArrowUp','PageUp','PageDown','Home','End'].includes(e.key)){
      e.preventDefault()
      const d=({ArrowUp:-1,ArrowDown:1,PageDown:7,PageUp:-7} as Record<string,number>)[e.key]||0
      focus(e.key==='Home'?0:e.key==='End'?filtered.length-1:Math.max(0,Math.min(filtered.length-1,index+d)))
    }
 }
 return <>
   <button ref={trigger} className="hnTrigger" aria-label={title} aria-haspopup="listbox" aria-expanded={open} aria-controls={open?list:undefined} title={display} data-selected={selected}
    onClick={()=>open?close():begin()} onKeyDown={e=>{
     if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();begin()}
     else if(e.key.length===1&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key!==' '){e.preventDefault();begin(e.key)}
    }}>
     <span>{display}</span><ChevronDown size={17}/>
   </button>
   {open&&createPortal(<div className="hnFlyout" data-picker={noun} ref={menu} onKeyDown={keys}>
     <div className="hnFind">
       <Search size={16}/>
       <input ref={input} placeholder={hint} role="combobox" aria-expanded="true" aria-label={'Search '+noun+'s'} aria-autocomplete="list" aria-controls={list} aria-activedescendant={filtered[index]?list+'-'+index:undefined} value={search} onChange={e=>{query(e.target.value);focus(0)}}/>
       <small aria-live="polite">{filtered.length}</small>
     </div>
     <div id={list} role="listbox" aria-label={title+' choices'} className="hnList">
       {Array.from(groups,([brand,items])=><div role="group" aria-label={brand} key={brand}>
         <div className="hnHead" aria-hidden="true"><strong>{brand}</strong><span>{items.length} {noun==='dropout'||noun==='yoke'?(items.length===1?'model':'models'):(items.length===1?'option':'options')}</span></div>
         {items.map(r=>{
           const i=filtered.indexOf(r),active=selected===r.id
           return <button role="option" key={r.id} id={list+'-'+i} tabIndex={-1} aria-selected={active} aria-label={r.name} aria-description={r.note||undefined} data-id={r.id} className={index===i?'hot':''} title={[r.name,r.note].filter(Boolean).join(' · ')} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(r)}>
             <span>{r.label}{r.badge&&<small>{r.badge}</small>}</span><em>{r.note}</em>
             {active?<Check size={14}/>:<i/>}
           </button>
         })}
       </div>)}
       {!filtered.length&&<p>No matching {noun}. Try a shorter model number or clear the search.</p>}
     </div>
   </div>,document.body)}
 </>
}
