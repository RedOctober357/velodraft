import React,{useState} from 'react'
import {useV} from './studio'
import {numeric,quantity,formatCost} from './cost'

export function Entry({label,v,on,places=2,empty=false,placeholder,limit=1e9,locked=false}:{label:string,v:number|null,on:(n:number|null)=>void,places?:number,empty?:boolean,placeholder?:string,limit?:number,locked?:boolean}){
 const {say}=useV()
 const text=v==null?'':places===3?quantity(v):formatCost(v)
 const [draft,edit]=useState<string>()
 return <input type="text" className={'benchInput costNum '+(v==null&&!locked?'unset':'')} inputMode="decimal" aria-label={label} value={draft??text}
    placeholder={placeholder} readOnly={locked} onFocus={e=>e.target.select()} onChange={e=>edit(e.target.value)} onBlur={e=>{
       const n=numeric(e.target.value,places,limit)
       edit(undefined)
       if(n===null&&!empty||Number.isNaN(n)){say('Check '+label+'. Enter a positive amount or zero with up to '+places+' decimal places.','error');return}
       if(n!==v)on(n)
    }} onKeyDown={e=>{
      if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
      if(e.key==='Escape'){e.stopPropagation();edit(undefined);e.currentTarget.value=text;e.currentTarget.blur()}
    }}/>
}
