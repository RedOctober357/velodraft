import React from 'react'
import {Button,Hint} from './Controls'
import {useV} from './studio'
import {V} from './types'
import {fmt,pt,compact} from './math'
import {receive} from './shop'
import {C,PrintCtx,Sheet,head,foot,newSheet,pageMargin} from './print/draft'
import {SheetPreview} from './print/svg'
import {focusOn,missed,reason,span} from './print/contact'
import {JointTrials,JointOption,SideCheck,side,sideOf,sideIssues,Amount,formatCheck,differences} from './jointReview'

const prefix=(r:JointTrials)=>r.tube.startsWith('cs')?'Chainstays':'Seatstays'
const change=(a:Amount,b:Amount,trial:boolean)=>formatCheck(a)+(trial&&formatCheck(b)!==formatCheck(a)?' → '+formatCheck(b):'')
const end=(row:SideCheck,k:string)=>row.ends.find(e=>e.end===k)
const name=(row:SideCheck,k:string)=>{
 const e=end(row,k)
 return k+' · '+(e?receive(e.into):k==='A'?'Dropout datum':row.attached?'Receiver unavailable':'Yoke / free datum')
}
const status=(row:SideCheck,k:string)=>{
 const e=end(row,k)
 if(!row.form)return 'Layout hold'
 if(!e)return 'No cut modeled'
 if(!e.issue)return 'Closed'
 const first=e.coverage?.sectors[0]
 return first?reason[first.cause]:'Hold'
}
const cause=(row:SideCheck,o:JointOption)=>{
 if(!row.form)return (o.issues.find(i=>i.area===row.id&&i.target==='bend')?.text||'Check the bend layout first.')+' Both ends depend on this layout.'
 const p=row.ends.find(e=>e.issue)
 if(p){
   const arc=p.coverage?.sectors[0]
   return p.end+' · '+(arc?reason[arc.cause]+' · '+span(arc)+' · '+missed(p)+'. ':p.issue+' ')+focusOn(p)
 }
 if(!row.attached)return 'B has no modeled receiver. Check the yoke, tab or missing tube against the actual parts.'
 if(!row.closed)return 'Check this stay and its receivers before cutting.'
 return ''
}
const readings=(a:SideCheck,b:SideCheck,trial:boolean,r:JointTrials)=>{
 const cells:{label:string,value:string,flag:boolean}[]=[]
 const item=(label:string,v:Amount,w:Amount,min?:number)=>{
   if(v==null&&w==null&&!(a.id.startsWith('cs')&&(label==='Chainring gap'||label==='Crank gap')))return
   cells.push({label,value:change(v,w,trial),flag:min!=null&&w!=null&&w+1e-5<min})
 }
 item('Length to tips / datum',a.blank,b.blank)
 item('Tire gap',a.tire,b.tire,r.target)
 item('Chainring gap',a.ring,b.ring,r.target)
 item('Crank gap',a.arm,b.arm,r.target)
 item('Edge to center¹',a.edge,b.edge,0)
 for(let i=0;i<b.bends.length;i++){
    const x=a.bends[i],y=b.bends[i]
    item('Bend '+(i+1)+(b.profile==='feed'?' · straight in':' · station %'),x?(a.profile==='feed'?x.straight:x.at):null,b.profile==='feed'?y.straight:y.at)
    item('Bend '+(i+1)+' · angle °',a.turns[i]??null,b.turns[i]??null)
 }
 for(const m of b.marks){
   const before=a.marks.find(n=>n.label===m.label)
   item(m.label+' · from A',before?.at??null,m.at)
   if(before?.point&&m.point){
     const u=before.point,p=m.point,d=Math.hypot(p.x-u.x,p.y-u.y,p.z-u.z)
     if(trial&&d>.005)cells.push({label:m.label+' · moved',value:fmt(d,2),flag:true})
   }
 }
 return cells
}
const dimensions=(x:SideCheck,y:SideCheck,k:string,trial:boolean,clear:number)=>{
 const a=end(x,k),b=end(y,k)
 if(!a&&!b)return []
 return (['straight','depth','land','face'] as const).map((key,i)=>({
    label:['Straight','Cut depth','Left','To face'][i],
    value:change(a?.[key]??null,b?.[key]??null,trial),
    flag:k==='B'&&key==='land'&&b?.land!=null&&b.land+1e-5<clear
 }))
}
// Orthographic through the line between the dropout and inboard ends.
// One transform for both sides and both states, even with independent bends.
export function plan(r:JointTrials,trial?:JointOption){
 const q=new Sheet(204,55,'Stay pair')
 const o=trial??r.current,states=trial?[r.current,trial]:[r.current]
 const base=r.current.rows[0].axis,a=base[0],b=base.at(-1)!
 const len=Math.hypot(b.x-a.x,b.y-a.y)||1
 const along=(p:V)=>((p.x-a.x)*(b.x-a.x)+(p.y-a.y)*(b.y-a.y))/len
 const pts=states.flatMap(s=>s.rows.flatMap(x=>[...x.axis,...x.tangents,...x.marks.flatMap(m=>m.point?[m.point]:[])]).concat(s.bridge?[s.bridge.a,s.bridge.b]:[]))
 const lo=Math.min(...pts.map(along)),hi=Math.max(...pts.map(along))
 const scale=Math.min(174/Math.max(hi-lo,1),20/Math.max(...pts.map(p=>Math.abs(p.z)),1))
 const map=(p:V)=>pt(102+scale*(along(p)-(lo+hi)/2),27.5-p.z*scale)
 q.fill(0,0,204,55,C.paper)
 q.line(7,27.5,197,27.5,.22,C.line,[2,1])
 q.text(6,5,'DRIVE',3,C.navy,'bold')
 q.text(6,52,'NON-DRIVE',3,C.navy,'bold')
 q.text(198,5,trial?'Dashed original    /    Solid trial':'Current centerlines',3,C.muted,'plain','end')
 q.circle(163,51,1.11,.46,C.navy,C.paper)
 q.text(198,52,'Tangent      +  Fitting',3,C.muted,'plain','end')
 for(const s of states){
   const old=s!==o
   if(s.bridge){
     const {a,b,ok}=s.bridge
     q.lines([map(a),map(b)],old?.45:1.25,old?C.line:ok?C.green:C.red,old?[1,1]:[])
   }
   for(const row of s.rows){
     const col=old?C.muted:row.form?C.blue:C.red
     const points=row.axis.map(map)
     q.lines(points,old?.58:.9,col,old?[2.4,1.4]:[])
     if(old)continue
     if(row.form)for(const t of row.tangents){
        const p=map(t)
        q.circle(p.x,p.y,1.11,.46,C.navy,C.paper)
     }
     for(const m of row.marks)if(m.point){
       const p=map(m.point)
       q.line(p.x-1.45,p.y,p.x+1.45,p.y,.57,C.orange)
       q.line(p.x,p.y-1.45,p.x,p.y+1.45,.57,C.orange)
     }
     for(const k of ['A','B']){
       const p=points[k==='A'?0:points.length-1],e=end(row,k)
       const c=!row.form||e?.issue?C.red:e?C.green:C.muted
       q.circle(p.x,p.y,1.4,.4,c,c)
       q.text(p.x+(k==='A'?-4:4),p.y+1,k,3.25,c,'bold','middle')
     }
   }
 }
 return q
}
function summary(o:JointOption){
 const g=o.bridge
 return g?(g.ok?'Bridge checked':'Bridge on hold')+' · tire gap '+formatCheck(g.gap)+' · blank '+formatCheck(g.blank)+' mm':''
}
export function PairReview({r,opt,inspect}:{r:JointTrials,opt?:JointOption,inspect:(id:string)=>void}){
 const v=useV(),o=opt??r.current
 const notices=sideIssues(r,o)
 const groups=new Map<string,string[]>()
 for(const row of o.rows){
    const msg=cause(row,o)
    if(!msg)continue
    const text=msg.replace(/^.*? · (?=Bend layout|Bends|Bend \d)/,'')
    groups.set(text,[...(groups.get(text)??[]),side(row.id)])
 }
 return <div className="jointInspect pairInspect">
   <div className="jointCap"><div><b>{prefix(r)} · {r.linked?'Linked bend inputs':'Independent bends'}</b>
     <span>From dropout A toward B · shared scale · mm · {opt?'Current → trial':'Current'}</span></div>
     <strong className={opt&&!opt.applicable?'pairHold':''}>{opt?differences(opt,v.g.ssMount==='topTube'):'Current design'}</strong>
   </div>
   {!!groups.size&&<div className="pairAlerts">{Array.from(groups,([msg,names])=><p key={msg}><b>{names.join(' + ')}</b> · {msg}</p>)}</div>}
   <div className="pairPlan"><SheetPreview sheet={plan(r,opt)} className="pairArt"/></div>
   <div className="pairTargets"><span>B straight ≥ {compact(r.clear)} mm</span><span>Gap target {compact(r.target)} mm</span>{o.bridge&&<span className={!o.bridge.ok?'pairHold':''}>{summary(o)}</span>}</div>
   <div className="pairGrid">
    {o.rows.map(row=>{
      const a=sideOf(r.current,row.id)
      const original=cause(a,r.current)
      return <section key={row.id} className="jointTable">
       <div className="pairCap"><b>{side(row.id)}</b><button type="button" className="linkBtn" onClick={()=>inspect(row.id)}>Inspect B →</button></div>
       {['A','B'].map(k=>{
         const list=dimensions(a,row,k,!!opt,r.clear)
         const from=status(a,k),to=status(row,k)
         return <div className="pairEnd" key={k}>
           <div><strong>{name(row,k)}</strong><span className={!row.form||end(row,k)?.issue?'pairHold':''}>{from}{from!==to?' → '+to:''}</span></div>
           {!!list.length&&<div>{list.map(cell=><div key={cell.label} className={cell.flag?'pairHold':''}><small>{cell.label}</small><b>{cell.value}</b></div>)}</div>}
         </div>
       })}
       {opt&&original&&original!==cause(row,o)&&<p className="pairBefore">Current · {original}</p>}
       <table><tbody>{readings(a,row,!!opt,r).map(item=><tr key={item.label}><td>{item.label}</td><td className={item.flag?'short':''}>{item.value}</td></tr>)}</tbody></table>
       <div className="pairCap"><button type="button" className="linkBtn" onClick={()=>{v.setStay(row.id);v.setModal('flange')}}>Dropout flange</button>
       <button type="button" className="linkBtn" onClick={()=>{v.dismiss();v.setStay(row.id);v.setSub('find-stay/bends');v.go('Stays')}}>Edit bends</button></div>
      </section>
    })}
   </div>
   {r.current.bridge&&opt&&<small>Original · {summary(r.current)}</small>}
   {!!notices.length&&<div className="pairAlerts">{notices.map(n=><p key={n}>{n}</p>)}</div>}
   {o.issues.length>0&&<details className="jointFlags"><summary>{o.issues.length} frame checks · {opt?'trial':'current'}</summary>{o.issues.map((i,n)=><p key={n}>{i.text}</p>)}</details>}
   {v.doc.sourceWarnings.length>0&&<details className="jointFlags" open><summary>Imported approximations · {v.doc.sourceWarnings.length}</summary>{v.doc.sourceWarnings.map((n,i)=><p key={i}>{n}</p>)}</details>}
   <small>¹ Full tube width before trimming. To face is the smallest axial margin on a straight receiver or pad. Left runs from the deepest notch to the next tangent or opposite datum. A dash means unavailable. Held contours cannot be used for tooling. Add workholding stock and check the actual parts.</small>
 </div>
}

// The same projection and numerical rows as the shop view. Divide long
// fittings lists across pages, without dropping holds or source warnings.
export function pairSheets(ctx:PrintCtx,r:JointTrials,opt?:JointOption){
 const m=pageMargin(ctx),o=opt??r.current
 const pages:Sheet[]=[]
 const next=()=>{
   const q=newSheet(ctx,'Stay pair '+(pages.length+1))
   const y=head(q,ctx,prefix(r)+'  /  '+(opt?'Trial review':'Pair review'),
    (r.linked?'Linked bend inputs':'Independent bends')+'    /    '+(opt?'Current to trial · '+differences(opt,ctx.doc.design.g.ssMount==='topTube'):'Current design')+'    /    B straight '+compact(r.clear)+' mm minimum    /    Gaps '+compact(r.target)+' mm','Inspection only    /    mm')
   foot(q,ctx,'Stay pair    /    Review '+(pages.length+1)+'    /    No cutting or workholding instructions')
   pages.push(q)
   return {q,y}
 }
 let {q,y}=next()
 const art=plan(r,opt),w=q.w-2*m,scale=w/art.w
 q.place(art,m,y,scale)
 y+=art.h*scale+3
 const ensure=(dy:number)=>{if(y+dy>q.h-m-10)({q,y}=next())}
 const line=(msg:string,warn=false)=>{
   const words=msg.split(/\s+/)
   let row=''
   const write=()=>{ensure(5);q.text(m+1,y+3.4,row,3.02,warn?C.red:C.muted,'plain','start',w-2);y+=5;row=''}
   for(const word of words){
     if(row.length+word.length>w/1.73&&row)write()
     row+=(row?' ':'')+word
   }
   if(row)write()
 }
 const table=(cols:string[],sizes:number[],bold=false,alert=false)=>{
    ensure(6.2)
    q.fill(m,y,w,6.1,bold?C.dark:C.sheet)
    let x=m
    cols.forEach((v,i)=>{
       const width=sizes[i]*w
       q.text(x+1.25,y+4.24,v,3,bold?C.paper:alert?C.red:C.ink,bold?'bold':'plain','start',width-2.5)
       x+=width
    })
    y+=6.2
 }
 const sizes=[.23,.205,.15,.145,.135,.135]
 const header=()=>table(['Part / receiver','Contour','Straight','Cut depth','Left','To face'],sizes,true)
 header()
 for(const row of o.rows){
    const a=sideOf(r.current,row.id)
    for(const k of ['A','B']){
      const prev=status(a,k),now=status(row,k),data=dimensions(a,row,k,!!opt,r.clear)
      table([side(row.id)+' '+name(row,k),prev===now?now:prev+' → '+now,...data.map(i=>i.value)],sizes,false,!row.form||!!end(row,k)?.issue||data.some(i=>i.flag))
    }
 }
 y+=3
 const items=o.rows.map(row=>readings(sideOf(r.current,row.id),row,!!opt,r))
 const widths=[.28,.22,.28,.22]
 const cap=()=>table(['Drive',opt?'Current → trial':'Current','Non-drive',opt?'Current → trial':'Current'],widths,true)
 ensure(13);cap()
 for(let i=0;i<Math.max(...items.map(a=>a.length));i++){
    if(y+6.2>q.h-m-10){ensure(14);cap()}
    const cells=items.map(a=>a[i])
    table(cells.flatMap(c=>[c?.label??'',c?.value??'']),widths,false,cells.some(a=>a?.flag))
 }
 y+=3
 if(r.current.bridge)line('Current · '+summary(r.current),!r.current.bridge.ok)
 if(opt?.bridge)line('Trial · '+summary(opt),!opt.bridge.ok)
 for(const state of opt?[r.current,opt]:[r.current])for(const row of state.rows){
   const why=cause(row,state)
   if(why)line((state===opt?'Trial':'Current')+' · '+side(row.id)+' · '+why,true)
 }
 for(const msg of new Set([...sideIssues(r,o),...o.issues.map(i=>i.text),...ctx.doc.sourceWarnings.map(a=>'Import · '+a)]))line(msg,true)
 line('1. Edge uses full width before notching. To face is the least axial margin to a straight receiver face or pad edge. Left is measured to the next tangent or datum. A dash indicates unavailable data. Check fittings, actual stock and die grip in the fixture.')
 return pages
}
