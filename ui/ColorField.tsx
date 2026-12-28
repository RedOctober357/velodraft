import React,{useEffect,useRef,useState} from 'react'

export function ColorField({label,color,change}:{label:string,color:string,change:(c:string)=>void}){
 const [input,edit]=useState(color),[draft,pick]=useState(''),ref=useRef<HTMLInputElement>(null)
 useEffect(()=>{edit(color);pick('')},[color])
 const apply=()=>{
    const q=input.trim().replace(/^#/,'')
    if(!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(q)){edit(color);return}
    const c='#'+(q.length===3?[...q].map(ch=>ch+ch).join(''):q).toLowerCase()
    if(c!==color)change(c);edit(c)
 }
 return <div className="colorfield">
  <span>{label}</span>
  <div>
   <label title={'Choose '+label.toLowerCase()} style={{background:draft||color}}>
    <input type="color" ref={ref} aria-label={'Pick '+label} value={draft||color} onChange={e=>{pick(e.target.value);change(e.target.value)}}/>
   </label>
   <input className="chiphex" aria-label={label+' hex'} value={input} maxLength={7} onChange={e=>edit(e.target.value)} onBlur={apply} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();if(e.key==='Escape')edit(color)}}/>
  </div>
 </div>
}
