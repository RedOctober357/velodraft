import React,{useEffect,useMemo,useState} from 'react'
import {ArrowLeft,CopyPlus,FileSpreadsheet,FolderDown,RotateCcw} from 'lucide-react'
import {useV} from './studio'
import {Button,Section,NumberBox,Hint,IconButton,Select,Switch} from './Controls'
import {WorkHeader,WorkReveal} from './Stays'
import {compactU,compact} from './math'
import {rpc,saveOutput} from './bridge'
import {dimensions,outputs,angle,sizeReady,sizeMetric,familyFrom,solveSize,sizeTargets,familyCsv,sizeZip,defaultFamily,type Family,type Sized,type Member} from './sizeFamily'
import {activeIds,type Doc,type V} from './types'
import './sizeRun.css'

const colors=['#1767ad','#048472','#7451b0','#c2491d','#b22d66']
function Overlay({plans,active,select}:{plans:(Sized|undefined)[],active:number,select:(i:number)=>void}){
 const drawings=plans.flatMap((r,i)=>{
   if(!r?.s||!r.doc)return []
   const {p,tubes}=r.s
   const ids=activeIds(r.doc.design,r.s).filter(id=>!['bb','ssL','csL','fbL','fcL'].includes(id))
   const lines=ids.map(id=>{
     const t=tubes[id]
     return t.form_ok&&t.bends.length&&t.stations.length>1?t.stations.map(v=>v.p):[t.a,t.b]
   })
   // Bridge hardware seats to the axle and projected seat-tube axis.
   // The lightweight drawing is schematic. Never export these lines as cuts.
   const pose=r.s.motion?.unloaded
   if(pose){
     for(const b of [...pose.bars,...pose.shock])if(b.side!=='Brake')lines.push([b.start,b.end])
   }else{
     if(tubes.cs)lines.push([p.rear,tubes.cs.a],[tubes.cs.b,p.bb])
     if(tubes.ss){
       lines.push([p.rear,tubes.ss.a])
       if(tubes.st){
         const axis=lines[ids.indexOf('st')],seat=tubes.ss.b
         let nearest=axis[0],best=Infinity
         for(let n=1;n<axis.length;n++){
           const a=axis[n-1],b=axis[n],dx=b.x-a.x,dy=b.y-a.y
           const u=Math.max(0,Math.min(1,((seat.x-a.x)*dx+(seat.y-a.y)*dy)/Math.max(1e-8,dx*dx+dy*dy)))
           const x=a.x+u*dx,y=a.y+u*dy,dis=Math.hypot(x-seat.x,y-seat.y)
           if(dis<best){nearest={x,y,z:0};best=dis}
         }
         lines.push([seat,nearest])
       }
     }
   }
   if(!tubes.fb)lines.push([p.htBottom,p.crown,p.front])
   else{
     lines.push([p.front,tubes.fb.a])
     if(r.doc.design.forkBuild?.kind==='socket')lines.push([tubes.fb.b,p.forkSeat])
   }
   return [{i,ids,lines,axles:[p.rear,p.front],p}]
 }).sort((a,b)=>Number(a.i===active)-Number(b.i===active))
 if(!drawings.length)return <div className="sr-empty">No solved sizes to overlay.</div>
 const points=drawings.flatMap(d=>[...d.lines.flat(),...d.axles])
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
 for(const q of points){
   left=Math.min(left,q.x);right=Math.max(right,q.x);top=Math.min(top,-q.y);bottom=Math.max(bottom,-q.y)
 }
 const xy=(v:V)=>v.x+','+-v.y
 return <svg className="sr-plot" role="img" aria-label="Size comparison aligned at the bottom bracket" viewBox={[left-65,top-65,right-left+130,bottom-top+130].join(' ')}>
   {drawings.map(({i,ids,lines,axles,p})=><g key={i} onClick={()=>select(i)} stroke={colors[i]} strokeLinecap="round" fill="none" opacity={i===active?1:.58} strokeWidth={i===active?8:4}>
     {lines.map((line,j)=><polyline key={j} data-member={ids[j]} points={line.map(xy).join(' ')}/>)}
     {axles.map((a,j)=><circle key={j} cx={a.x} cy={-a.y} r={11}/>)}
     <circle cx={p.htTop.x} cy={-p.htTop.y} r={9} fill={colors[i]}/>
     <circle cx={p.bb.x} cy={-p.bb.y} r={20} fill="var(--base)"/>
     {i===active&&<path strokeDasharray="10 12" strokeWidth={2} d={'M'+xy(p.bb)+'V'+-p.htTop.y+'H'+p.htTop.x}/>}
   </g>)}
 </svg>
}
export function SizeRun(){
 const v=useV(),{doc,s,prefs}=v
 const f=useMemo(()=>familyFrom(doc),[doc])
 const [sel,select]=useState(f.source),[saving,save]=useState(false)
 const [result,show]=useState<{doc:Doc,plans:(Sized|undefined)[]}>()
 const ready=result?.doc===doc,plans=ready?result.plans:[],all=plans.filter((p):p is Sized=>!!p)
 const row=f.rows[sel],item=plans[sel],targets=sizeTargets(s.m,f,sel)
 const unlocked=all.filter(sizeReady).length
 const write=(family:Family)=>v.draw({family})
 function change(p:Partial<Member>){
   write({...f,rows:f.rows.map((r,i)=>i===sel?{...r,...p}:r)})
 }
 useEffect(()=>{
   let live=true
   const solve=async()=>{
     const next:(Sized|undefined)[]=[]
     for(const [i,r] of f.rows.entries()){
       if(!live)return
       next.push(r.enabled?await solveSize(doc,s,f,i):undefined)
     }
     if(live)show({doc,plans:next})
   }
   const timer=setTimeout(()=>void solve(),100)
   return ()=>{clearTimeout(timer);live=false}
 },[doc,s,f])
 async function output(kind:'csv'|'zip'|'velo'){
   if(!ready||saving)return
   save(true)
   try{
     const path=kind==='velo'&&sizeReady(item)?await rpc<string|null>('save',{doc:item.doc,path:'',variant:true}):
       kind==='velo'?null:await saveOutput(doc.name+' - Size run',kind,kind==='zip'?sizeZip(all):familyCsv(all))
     if(path)v.say(kind==='velo'?'Saved a separate bike.':'Saved the size run.','ok')
   }catch(e){v.problem(e)}finally{save(false)}
 }
 const fmt=(n:number,k:string)=>angle(k)?compact(n,2)+'°':compactU(n,prefs.unit,prefs.digits)
 return <>
 {!v.collapsed&&<aside className="inspector shopcol sr-controls" aria-label="Frame family settings">
  <WorkHeader title="Size run"/>
  <div className="scroll">
   <button className="textlink" onClick={()=>v.inspect('Geometry')}><ArrowLeft size={14}/>Geometry</button>
   <Section name="Master bike">
     <Select value={String(f.source)} label="Base size" set={val=>{const source=Number(val);select(source);write({...f,source})}} options={f.rows.map((r,i)=>[String(i),r.label||'Size '+(i+1)] as [string,string])}/>
     <Hint>Each step starts from the master geometry. Save the drawing to keep your size rules.</Hint>
   </Section>
   <Section name="Change per size" action={<IconButton title="Reset growth" icon={RotateCcw} onClick={()=>write({...f,step:defaultFamily(!!doc.design.linkage).step})}/>}>
    {dimensions.map(([k,n])=><NumberBox key={k} label={n} v={f.step[k]} set={val=>write({...f,step:{...f.step,[k]:val}})} unit={angle(k)?'°':'mm'} min={-500} max={500}/>)}
   </Section>
   <Hint>Copies use the active riding setup. They keep the same parts, bags and rider. Check fit, placement and clearance in each copy.</Hint>
  </div>
 </aside>}
 <div className="sr-main" role="region" aria-label="Frame family">
  <WorkReveal/>
  <div className="sr-body">
   <div className="sr-title"><div><span>Geometry / {doc.name}</span><h2>Frame family</h2></div>
    <div><Button icon={FileSpreadsheet} disabled={!all.length||saving} onClick={()=>output('csv')}>Size chart CSV</Button>
     <Button icon={FolderDown} disabled={!unlocked||saving} kind="primary" onClick={()=>output('zip')}>Export {ready?unlocked:''} {unlocked===1?'bike':'bikes'}</Button></div>
   </div>
   <div className="sr-tabs" role="group" aria-label="Size to edit" aria-busy={!ready}>{f.rows.map((r,i)=><button key={i} title={r.label||'Unnamed'} aria-pressed={sel===i} onClick={()=>select(i)}>
     <i style={{background:colors[i]}}/><strong>{r.label||'Unnamed'}</strong><span>{!r.enabled?'Excluded':!ready?'Solving…':plans[i]?.holds.length?'Held':plans[i]?.warnings.length?'Review':i===f.source?'Master':'Solved'}</span>
   </button>)}</div>
   <div className="sr-layout">
    <div className="sr-card sr-picture">
      <h3>Frame centerlines <small>Aligned at BB</small></h3>
      {!ready?<div className="sr-empty" role="status">Solving sizes…</div>:!all.length?<div className="sr-empty" role="status">Include a size to compare or export it.</div>:<Overlay plans={plans} active={sel} select={select}/>}
      <div className="sr-metrics">{[['reach','Reach'],['stack','Stack'],['wheelbase','Wheelbase']].map(([k,label])=><div key={k}>{label}<b>{item?.s?fmt(item.s.m[k],k)+' '+prefs.unit:'—'}</b></div>)}</div>
    </div>
    <div className="sr-card sr-edit" role="group" aria-label={'Edit size '+(row.label||String(sel+1))}>
     <h3><input key={sel+'-'+row.label} maxLength={20} aria-label="Size name" defaultValue={row.label} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();e.currentTarget.value=row.label;e.currentTarget.blur()}else if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{const label=e.target.value.trim();if(label!==row.label)change({label})}}/><Switch value={row.enabled} label="Include" set={enabled=>change({enabled})}/></h3>
     {!row.enabled?<Hint>Excluded from the chart and exports. This step still counts when calculating other sizes.</Hint>:sel===f.source?<Hint>This size follows the open bike. Change its dimensions in Geometry.</Hint>:<p>Edit a value to keep it fixed for this size.</p>}
     {dimensions.map(([k,n])=>{
       const fixed=sel!==f.source&&row.overrides[k]!=null
       return <div className={'sr-value'+(fixed?' fixed':'')} key={k}>
        <NumberBox label={n} unit={angle(k)?'°':'mm'} disabled={sel===f.source} v={targets[k]} set={val=>change({overrides:{...row.overrides,[k]:val}})}/>
        <IconButton icon={RotateCcw} title={'Use growth for '+n} disabled={!fixed} onClick={()=>{const overrides={...row.overrides};delete overrides[k];change({overrides})}}/>
       </div>
     })}
     {item?.holds.length?<Hint warning>{item.holds[0]}</Hint>:null}
     <Button icon={CopyPlus} disabled={!sizeReady(item)||saving} onClick={()=>output('velo')}>Save size as new bike</Button>
    </div>
   </div>
   {all.some(p=>p.holds.length||p.warnings.length)&&<div className="sr-card sr-checks">
    <h3>Checks <small>Held sizes stay out of the ZIP</small></h3>
    {all.filter(p=>p.holds.length||p.warnings.length).map((p,i)=><details key={i} open={item===p}><summary>{p.label} · {p.holds.length?'Held':'Review'} · {p.holds.length+p.warnings.length} {p.holds.length+p.warnings.length===1?'check':'checks'}</summary>{[...p.holds,...p.warnings].map((m,j)=><p key={j}>{m}</p>)}</details>)}
   </div>}
   <div className="sr-card">
    <h3>Size chart <small>Lengths in {prefs.unit} · CSV in mm</small></h3>
    <div className="sr-table"><table aria-label="Size chart"><thead><tr><th scope="col">Dimension</th>{all.map((r,i)=><th key={i} scope="col">{r.label||'Unnamed'}</th>)}</tr></thead>
     <tbody>{[...dimensions,...outputs].map(([k,n])=><tr key={k}><th scope="row">{n}</th>{all.map((r,i)=>{const value=sizeMetric(r,k);return <td key={i} className={r===item?'current':''}>{value==null?'—':fmt(value,k)}</td>})}</tr>)}</tbody></table></div>
   </div>
  </div>
 </div>
 </>
}
