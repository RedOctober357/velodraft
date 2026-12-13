import type {Patch} from '../types'
import type {Pair,Points,Report} from './model'

// Keep all significant digits. A round trip must never move an unchanged locked point.
export function coordinateTable(r:Report){
 return ['ID,X,Y',...r.nodes.map(({id})=>[id,...r.setup.points[id]].join(',')),'Stroke,'+r.stroke].join('\n')
}

export function coordinateEdit(r:Report,text:string){
 const points:Points={},patch:Patch={},seen=new Set<string>(),changed:string[]=[]
 const lines=text.trim().split(/\r?\n/).filter(s=>s.trim()&&!s.trim().startsWith('#'))
 let stroke:number|undefined
 const parse=(raw:string,sep:string,id:string)=>{
   const v=sep===','?raw:raw.replace(',','.')
   if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v)||!Number.isFinite(+v))
     throw Error('Enter numbers in mm for '+id+'.')
   return +v
 }
 for(const line of lines){
   const sep=line.includes('\t')?'\t':line.includes(';')?';':','
   const cells=line.split(sep).map(x=>x.trim().replace(/^"([^"]*)"$/,'$1'))
   const id=cells[0].toUpperCase()
   if(!seen.size&&['ID','POINT'].includes(id)&&/^x(?: ?\[mm\]|_mm)?$/i.test(cells[1])&&/^y(?: ?\[mm\]|_mm)?$/i.test(cells[2])&&cells.length===3)continue
   if(seen.has(id))throw Error('Repeated row for '+id+'.')
   seen.add(id)
   if(id==='STROKE'){
     if(cells.length!==2&&!(cells.length===3&&!cells[2]))throw Error('Use one number for Stroke in mm.')
     const n=parse(cells[1],sep,'Stroke')
     if(n!==r.stroke){stroke=n;changed.push('Stroke')}
     continue
   }
   if(!r.nodes.some(n=>n.id===id))throw Error('Use point IDs from this layout. Check “'+id.slice(0,20)+'”.')
   if(cells.length!==3)throw Error('Enter '+id+', X, Y in mm, with one point per line.')
   const q:Pair=[parse(cells[1],sep,id),parse(cells[2],sep,id)]
   if(q.every((x,i)=>Math.abs(x-r.setup.points[id][i])<1e-9))continue
   if(id==='R'){
     if(q[0]>=0)throw Error('R must be behind the BB. Enter a negative X.')
     patch.g={bbMode:'drop',drop:q[1],rearMode:'horizontal',chainX:-q[0]}
   }else points[id]=q
   changed.push(id)
 }
 if(!seen.size)throw Error('Enter one or more point rows.')
 if(stroke!==undefined||Object.keys(points).length)patch.linkage={...(stroke!==undefined?{stroke}:{}),points}
 return {patch,changed}
}
