import type {PinReading} from './board'
import {split} from './compare'
import type {Report,Row} from './model'

export const references={
 eye:'Eye to eye · mm',shock:'Shock used · mm',travel:'Wheel rise · mm',
 shockPercent:'Shock used · %',travelPercent:'Wheel rise · %'
}
export type Ref=keyof typeof references
export function readAt(axis:Ref,r:Report,row:Row){
 return Number(({eye:row.eye,shock:row.s,travel:row.travel,shockPercent:100*row.s/r.stroke,travelPercent:100*row.travel/r.travel})[axis].toFixed(8))
}
const num=(text:string)=>{
 const clean=text.trim().replace(/^−/,'-').replace(',','.')
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean))return NaN
 return Number(clean)
}
export function readPin(r:Report,point:string,axis:Ref,at:string,x:string,y:string):PinReading{
 if(!Object.hasOwn(references,axis))throw Error('Use eye, shock, travel, shockPercent or travelPercent.')
 if(!r.nodes.some(t=>t.id===point))throw Error('Choose a pin on this layout.')
 const [position,u,v]=[at,x,y].map(num)
 if(![u,v].every(d=>Number.isFinite(d)&&Math.abs(d)<=10000))throw Error('Enter X and Y in mm from the bottom bracket.')
 const low=axis==='eye'?r.eye-r.stroke:0,high=axis==='eye'?r.eye:axis==='shock'?r.stroke:axis==='travel'?r.travel:100
 // A common gauge or CSV rounded to 0.01 mm can fall just beyond the
 // terminal position. Only normalize the exact rounded end label.
 const fix=(n:number)=>n===Number(low.toFixed(2))&&n<low?low:n===Number(high.toFixed(2))&&n>high?high:n
 const value=fix(position)
 if(!Number.isFinite(value)||value<low-.00000001||value>high+.00000001)throw Error('Choose a reading from '+low.toFixed(2)+' to '+high.toFixed(2)+(axis.endsWith('Percent')?'%.':' mm.'))
 return {point,axis,at:Math.min(high,Math.max(low,value)),measured:[u,v]}
}
export function pastePins(r:Report,text:string){
 if(text.length>64000)throw Error('Paste up to 64 readings.')
 const lines=text.trim().split(/\r?\n/).filter(line=>line.trim())
 if(lines.length<2)throw Error('Include Point, Axis, At, X and Y with one or more readings.')
 if(lines.length>65)throw Error('Paste up to 64 readings.')
 const sep=lines[0].includes('\t')?'\t':lines[0].includes(';')?';':','
 const head=split(lines[0],sep).map(s=>s.trim().toLowerCase().replace(/^measured /,''))
 const fields=['point','axis','at','x','y'].map(k=>{
   if(head.filter(s=>s===k).length!==1)throw Error('Use one column each for Point, Axis, At, X and Y.')
   return head.indexOf(k)
 })
 return lines.slice(1).map((line,i)=>{
   try{
     const row=split(line,sep)
     if(row.length!==head.length)throw Error('Column count changed. Separate decimal commas with tabs or semicolons.')
     const [id,axis,at,x,y]=fields.map(k=>row[k])
     const ref=(Object.keys(references) as Ref[]).find(k=>k.toLowerCase()===axis.toLowerCase())
     return readPin(r,id.toUpperCase(),ref??axis as Ref,at,x,y)
   }catch(e){throw Error('Data row '+(i+1)+' · '+(e instanceof Error?e.message:'Check the pasted row.'))}
 })
}
