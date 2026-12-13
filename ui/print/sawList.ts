import {C,Sheet,newSheet,head,foot,note,pageMargin,table} from './draft'
import type {Batch} from './book'
import {activeIds,shopName} from '../types'
import {sawSize,sawRange,passName} from '../shop'

export function sawList(b:Batch,only?:string[]){
 const all=activeIds(b.doc.design,b.s)
 const ids=only??all
 const jobs=b.pats.filter(p=>ids.includes(p.id)).flatMap(p=>p.setups.map((s,i)=>{
    const diameter=p.issue?null:s.holeSaw?.kind==='exact'?s.holeSaw.diameter:p.trial?.diameter
    const taper=s.holeSaw?.kind==='taper'
    const label=p.issue?'HOLD':diameter?sawSize(p,s):'Profile cut'
    const detail=p.issue?'Resolve joint first':taper?sawRange(s):!diameter?'Check the contour':p.approximation?'Verify stock section':'Round receiver'
    return {d:diameter??Infinity,items:[label,shopName(p.id),p.end,passName(p,i),detail],warning:!diameter||taper||p.approximation}
 })).sort((a,b)=>a.d-b.d)
 const sizes=Array.from(new Set(jobs.filter(v=>Number.isFinite(v.d)).map(v=>v.items[0])))
 const m=pageMargin(b),total=sizes.length+' sizes   /   '+jobs.length+' passes'
 const pages:Sheet[]=[]
 for(let j=0;j<jobs.length;){
    const q=newSheet(b,'Hole saw list'+(j?' · '+(pages.length+1):'')),w=q.w-2*m
    const y=head(q,b,ids.length===all.length?'Hole saw list':'Hole saw list · selected tubes','Grouped by diameter for gathering tools. Follow pass order on the individual setup sheets.',total)
    const n=Math.max(1,Math.floor((q.h-m-52-y)/8.7)-1)
    const group=jobs.slice(j,j+n)
    const end=table(q,m,y,w,[['Saw',-36],['Stock',-39],['End',-14],['Receiver',-39],['Contact',-57]],group.map(u=>u.items),{size:3.05,h:8.7,warn:group.flatMap((v,i)=>v.warning?[i]:[]),accent:[0]})
    note(q,{x:m,y:end+6,w,h:26},'Tapered receivers   /   Some handfile cleanup required',[
       'Min and max are the diameters along the contact line. The proposed saw is for roughing at the effective angle.',
       'Measure the actual cut diameter and check the wrap on an offcut. A profile cut has no single matching round saw.',
       'Review all holds and estimates. Individual mill angles and paired Stay Slayer readings use different references.'
    ])
    foot(q,b,'Hole saw list    /    mm    /    Verify the receiving tube and tool before cutting.')
    pages.push(q)
    j+=group.length
 }
 return pages
}
