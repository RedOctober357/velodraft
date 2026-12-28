import {add,sub,mid,xy,dist,unit,dot,perp,mul,clamp,pt} from '../math'
import type {Scene,V} from '../types'
import {bearingAt} from './plates'
import {Frame,xyz} from './model'

// Symbolic fixed supports. The nearest tube centerline is only a drawing
// convention. It is excluded from cut lengths, mass and clearance tests.
export function supports({doc,s}:Scene,f:Frame){
 const a=doc.design.linkage!,k=a.hardware
 const roots=['A','D','G',...(a.layout==='floating'?[]:['E']),...(a.chain==='fixed'?['I']:[]),'N']
 return roots.filter(id=>f.points[id]).map(id=>{
   const eye=xyz(f.points[id])
   let anchor=pt(0,0),d=Infinity,tube=''
   for(const key of ['dt','st','tt','brace','ht',...(doc.design.extraTubes??[]).map(t=>t.id)]){
     const line=s.tubes[key]?.stations||[]
     for(let j=1;j<line.length;j++){
       const x=xy(line[j-1].p),y=xy(line[j].p),v=sub(y,x)
       const q=mid(x,y,clamp(dot(sub(eye,x),v)/Math.max(1e-8,dot(v,v)),0,1))
       const left=dist(eye,q)
       if(left<d){anchor=q;d=left;tube=key}
     }
   }
   const n=perp(unit(sub(eye,anchor))),width=id==='E'?10:Math.max(11,bearingAt(k,id).od*.5+1)
   const boss=s.motion?.rockers?.flatMap(p=>p.holes).find(h=>h.id===id)?.stack
   const root=width+clamp(d*.2,3,18)
   const outline=[add(anchor,mul(n,root)),add(eye,mul(n,width)),sub(eye,mul(n,width)),sub(anchor,mul(n,root))]
   const planes=id==='E'?[k.gapE/2+k.tab/2,-k.gapE/2-k.tab/2]:id==='N'?[k.hoseSide]:id==='I'?[doc.design.g.chainLine]:boss?.boss?[boss.shift+boss.supportWidth*.32,boss.shift-boss.supportWidth*.32]:[k.offsets[id][0],-k.offsets[id][1]]
   return {id,anchor,eye,tube,planes,width,outline,d}
 })
}
