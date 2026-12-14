import React from 'react'

export function Field({label,value,set,length=100,type='text',placeholder,disabled=false}:{label:string,value:string,set:(s:string)=>void,length?:number,type?:string,placeholder?:string,disabled?:boolean}){
 return <label className="benchField"><span>{label}</span><input disabled={disabled} type={type} value={value} aria-label={label} maxLength={length} onChange={e=>set(e.target.value)} placeholder={placeholder}/></label>
}
export function Check({value,on,label,disabled=false}:{value:boolean,on:(b:boolean)=>void,label:string,disabled?:boolean}){
 return <label className="benchCheck"><input type="checkbox" checked={value} disabled={disabled} onChange={e=>on(e.currentTarget.checked)}/>{label}</label>
}
export function Tiles({cells}:{cells:readonly (readonly [string,React.ReactNode,React.ReactNode?])[]}){
 return <div className="benchTiles">{cells.map(([label,v,sub])=><div key={label}><small>{label}</small><b>{v}</b>{sub!=null&&<small>{sub}</small>}</div>)}</div>
}
