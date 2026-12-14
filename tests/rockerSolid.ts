import assert from 'node:assert/strict'
import {Plate,oriented,stackParts} from '../ui/linkage/plates'
import {Frame,Report,layouts} from '../ui/linkage/model'
import {cheeks,visibleJoint,plateTransform,openingPath} from '../ui/linkage/shapes'
import {pt} from '../ui/math'
import {Doc,Solution,Scene,V} from '../ui/types'
import {boredPlate,rockerModel} from '../ui/scene/rockers'
import {Shell} from '../ui/scene/model'
import {assembly} from '../ui/scene/assembly'

const near=(a:number,b:number,d=.00001)=>assert.ok(Math.abs(a-b)<d,JSON.stringify({a,b,d}))
const dot=(a:V,b:V)=>a.x*b.x+a.y*b.y+a.z*b.z
const cross=(a:V,b:V)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x})

// Integrate the actual triangles and count each oriented edge twice.
// A solid proxy disk would fail the volume, floor and bore checks.
function verify(s:Shell,p:Plate,pose:Frame,sign:number){
 let volume=0
 const edges=new Map<string,number[]>(),levels:Set<number>[]=[new Set(),new Set(),new Set()]
 const key=(v:V)=>[v.x,v.y,v.z].map(k=>Math.round(k*1e6)).join(',')
 const edge=(a:V,b:V)=>{
   const first=key(a),last=key(b),k=first<last?first+'/'+last:last+'/'+first
   assert.notEqual(first,last)
   const list=edges.get(k)||[]
   list.push(first<last?1:-1)
   edges.set(k,list)
 }
 for(const {data} of s.parts()){
   assert.ok(data.every(Number.isFinite))
   for(let i=0;i<data.length;i+=18){
     const [a,b,c]=[0,6,12].map(k=>({x:data[i+k],y:data[i+k+1],z:data[i+k+2]}))
     edge(a,b);edge(b,c);edge(c,a)
     volume+=dot(a,cross(b,c))/6
     for(const v of [a,b,c]){
       assert.ok(v.z*sign>=p.gap/2-.0001&&v.z*sign<=p.outer/2+.0001)
       for(const [idx,h] of p.holes.entries()){
         const [x,y]=pose.points[h.id],r=Math.hypot(x-v.x,y-v.y)
         if(Math.abs(2*r-h.through)<.0002||Math.abs(2*r-h.diameter)<.0002)levels[idx].add(v.z*sign)
       }
     }
   }
 }
 for(const [k,a] of edges)assert.ok(a.length===2&&a[0]===-a[1],'Open or misoriented '+k+' '+a)
 const diff=Math.abs(volume/p.volume!-1)
 assert.ok(diff<.00065,p.key+' volume '+volume+' expected '+p.volume)
 p.holes.forEach((h,i)=>{
   const z=[p.gap/2,p.outer/2]
   if(h.depth)z.splice(1,0,h.face==='inside'?z[0]+h.depth:z[1]-h.depth)
   const result=Array.from(levels[i]).sort((a,b)=>a-b)
   assert.equal(result.length,z.length)
   z.forEach((v,j)=>near(v,result[j]))
 })
 return diff
}

export function checkRockerSolid(call:(cmd:string,args:any)=>any){
 const make=(layout:string,hardware:Record<string,unknown>={plates:{}})=>{
   const doc=call('new',{bike:'trail',layout,patch:{linkage:{hardware}}}) as Doc
   const s=call('solve',{design:doc.design}) as Solution
   return {doc,s} as Scene
 }
 let count=0,worst=0,tracked=0
 for(const layout of Object.keys(layouts)){
   if(layout==='direct')continue
   for(const mixed of [false,true])for(const open of [false,true]){
     const plates=open?(layout==='six'?{window:{},secondWindow:{}}:{window:{}}):{}
     const scene=make(layout,mixed?{rocker:10,plates:{...plates,seats:{C:{face:'outside',land:1,recess:1},D:{face:'through'},...layout==='six'?{G:{face:'outside'}}:{}}},banks:{A:{bearing:'6902'},C:{bearing:'6802'},...layout==='horst'?{B:{bearing:{id:13,od:25,width:7}}}:{}}}:{plates})
     const m=scene.s.motion!,k=scene.doc.design.linkage!.hardware
     assert.equal(m.rockers!.length,layout==='six'?2:1)
     const model=assembly(scene,[],{group:'rear',tires:false,drive:false,spokes:false,travel:0,angle:0,crank:0,active:'',labels:false})
     assert.equal(model.invalid.length,0)
     assert.ok(model.parts.every(chunk=>chunk.data.every(Number.isFinite)))
     const sweep:Report|undefined=open&&!mixed?call('suspension',{design:scene.doc.design,gears:false,clearance:false,samples:401}):undefined
     for(const p of m.rockers!){
       assert.equal(!!p.window,open)
       if(sweep){
         assert.equal(sweep.rows.length,401)
         for(const row of sweep.rows){
           const id=p.key==='GHF'?p.key:'CD'+p.key[2]
           const face={id,side:'Drive',centers:Array.from(id,key=>pt(...row.points[key])),radius:p.radius,thickness:p.thickness,ear:false}
           const map=plateTransform(face,p)
           for(const h of p.holes){
             const q=map(h.local),real=row.points[h.id]
             near(q.x,real[0]);near(q.y,real[1])
           }
           const outline=openingPath(face,p)
           assert.ok(outline.length>40)
           for(const [i,h] of p.holes.entries()){
             const [x,y]=row.points[h.id]
             for(const v of outline)assert.ok(Math.hypot(v.x-x,v.y-y)>=p.window!.webs[i]+h.diameter/2-1e-5)
           }
           tracked++
         }
       }
       assert.equal(p.cutHolds.length,0,p.cutHolds.join(' '))
       assert.ok(rockerModel(p,'split','drive','inside',p.key[0])!.parts.length>4)
       for(const h of p.holes){
         const v=visibleJoint(k,h.id,m.rockers)
         near(v.radius,(h.face==='inside'?h.through:h.diameter)/2)
         near(v.bore,(h.bearing?.bearing.id||h.through)/2)
         const {blocks}=stackParts(p,h)
         for(const q of blocks)assert.ok(q.z1>q.z0&&q.r1>q.r0&&q.r0>=0)
         const shafts=blocks.filter(q=>q.kind==='axle')
         assert.equal(shafts.length,h.stack&&!h.stack.boss?2:1)
         const b=blocks.filter(q=>q.kind==='bearing')
         assert.equal(b.length,h.stack?2:0)
         for(const q of b){
           near(q.z1-q.z0,h.bearing!.bearing.width)
           near((q.z1+q.z0)*q.side/2,h.bearing!.drive)
         }
         assert.deepEqual(oriented(h.local,'drive','inside'),oriented(h.local,'non-drive','outside'))
       }
       for(const frame of [m.unloaded,m.sagged,m.bottomOut]){
         const sides=cheeks(frame,k).filter(q=>p.holes.every(h=>q.id.includes(h.id)))
         assert.equal(sides.length,2)
         for(const face of sides){
           const s=new Shell()
           assert.ok(boredPlate(s,face,p),layout)
           worst=Math.max(worst,verify(s,p,frame,face.side==='Drive'?1:-1))
           count++
         }
       }
     }
   }
 }
 const held=make('horst',{rocker:4,plates:{}}).s.motion!.rockers![0]
 assert.ok(held.cutHolds.length)
 assert.equal(rockerModel(held,'plate','drive','inside','D'),null)
 console.log('PASS',tracked,'opening poses,',count,'rocker solids, closed edges, face depths, axial stacks and volume, max difference',+(100*worst).toFixed(5),'%')
}
