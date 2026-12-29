import type {Cable,CableKey,Layers,Pin,Scene,V} from '../types'
import {add,clamp,compact,dist,dot,mid,mul,off,polar,pt,rot,sub,unit,vec,xy} from '../math'
import {transmission} from '../chain'
import {hasLine,tensionParts} from '../driveParts'
import {forkLeg} from '../forkParts'
import {axis,caliper,fittingCenter,hoseEnds,pin,Rail,Rails,resolvePin,targets} from './anchors'

export const lines:[CableKey,string,string][]=[
 ['brake','Rear brake','#06746f'],['frontBrake','Front brake','#2365ca'],['shift','Shifter','#8352bf'],
 ['dropper','Dropper','#c35420'],['power','Auxiliary wire','#9d6814']
]
export const empty=():Cable=>({pins:[],manual:false,bow:100,hidden:false})
export type Stop={p:V|null,port:boolean,name:string,order:number,problem:string,axis?:V,pin?:Pin,row?:number,index?:number}
type Node={p:V,port:boolean,name:string,axis?:V,stop?:Stop}
export type Span={a:V,b:V,c:V,d:V,inside:boolean,after:number}
export type Run={
 key:CableKey,name:string,color:string,line:Cable,stops:Stop[],nodes:Node[],spans:Span[],automatic:boolean,
 reason:string,blocked:boolean,warnings:string[],electrical:boolean,length:number,outside:number,ends:[string,string]
}
export const allowed=(key:CableKey,l:Layers,wired:boolean)=>{
 if(!l.cables)return false
 if(key==='power')return l.frame
 if(key==='frontBrake')return l.cockpit&&l.fork&&l.brakes
 if(!l.frame)return false
 if(key==='shift')return (wired||l.cockpit)&&l.drive
 return l.cockpit&&(key!=='brake'||l.brakes)
}
function disabled(scene:Scene,key:CableKey){
 const {g}=scene.doc.design
 if(key==='brake'||key==='frontBrake'){
   if(g.brakes==='none')return 'Brakes are off in Components → Brakes.'
   if(g.brakes==='disc'&&(key==='brake'?g.rearRotor:g.frontRotor)<=0)return 'Select a rotor in Components → Brakes.'
 }
 if(key==='shift'){
   if(!g.bbPresent||g.drive!=='derailleur')return 'Choose a rear derailleur in Components → Drivetrain.'
   if(g.shiftControl==='wireless')return 'Wireless shifting uses no shift cable.'
   if(!hasLine(g))return 'Choose cable or wired shifting in Components → Drivetrain.'
 }
 if(key==='dropper'&&g.postType!=='dropper')return 'Choose a dropper in Components → Seatpost.'
 return ''
}

function lowerArm(scene:Scene,rails:Rails,key:CableKey){
 const code=rails.AR?'AR':scene.doc.design.linkage?.layout==='twin'?'BR':'AB'
 return (key==='brake'?rails.csL||rails[code+'L']:rails.cs)||rails[code]
}

// Suggested points reference real frame stations. No inferred entry or
// exit becomes a workshop port unless the builder explicitly adds one.
function suggested(scene:Scene,front:V,key:CableKey,rails:Rails,electrical:boolean):Pin[]{
 const {s,doc}=scene,{g}=doc.design
 if(key==='power')return []
 if(key==='frontBrake'){
   if(!rails.fork||g.brakes==='rim')return []
   const along=rot(sub(g.forkType==='suspension'?s.p.front:front,s.p.crown),g.headAngle),l=along.x
   const leg=forkLeg(g,l),susp=g.forkType==='suspension'
   const f=susp?clamp((leg.wiper+24)/Math.max(l,1),.26,.78):.4
   const edge=(u:number)=>doc.design.forkBuild?-rails.fork.radius(u):susp?leg.line-leg.r+3-along.y*u:-12-along.y*u*.33
   const guide=(u:number)=>({...pin('fork',u,edge(u)),lower:susp||undefined})
   return [guide(f),...f<.64?[guide(.73)]:[]]
 }
 const route:Pin[]=[]
 const down=rails.dt||rails.tt||rails.st
 if(!electrical&&down){
   const rank=key==='shift'?0:key==='brake'?1:2
   const f=clamp(1-(78+rank*34)/down.length,.42,.94)
   route.push(pin(down.id,f,down.radius(f)*.58,true))
   if(down.id==='tt')route.push(pin('tt',.035))
   const base=down.id==='tt'?rails.st:down
   if(base.id!=='st'||key!=='dropper')route.push(pin(base.id,.07))
 }
 if(key==='dropper')return route
 if(key==='brake'&&hoseEnds(scene).length)return route
 if(key==='brake'&&g.brakes==='rim'){
   const stay=rails.ssL||rails.ss||rails.BCL||rails.BC||rails.CRL||rails.CR||rails.RFL||rails.RF
   if(stay)route.push(pin(stay.id,stay.id.startsWith('CR')?.12:.88,0,true))
   return route
 }
 // Left and right leave from their own stay or the moving lower member.
 const arm=lowerArm(scene,rails,key)
 if(arm){
   const endAtRear=['AR','AB','BR'].includes(arm.id.slice(0,2))
   const f=clamp((key==='brake'?142:96)/arm.length,.12,.43)
   if(s.motion){
     // Do not draw an internal line across a moving joint. Leave the fixed
     // tube before the pivot and show the short loop back into the arm.
     if(!electrical&&route.length){
       const exit=route[route.length-1]
       exit.port=true
       exit.at=.11
       exit.offset=rails[exit.target].radius(.11)*.6
     }
     route.push(pin(arm.id,.14,0,!electrical&&route.length>0))
   }else route.push(pin(arm.id,.97))
   route.push(pin(arm.id,endAtRear?1-f:f,0,true))
 }
 return route
}
const side=(a:V,b:V)=>unit(xy(sub(b,a)))
function cockpit(scene:Scene,key:CableKey){
 const {g}=scene.doc.design,{p}=scene.s,drop=g.barStyle==='drop'
 const base=drop?p.bar:p.hands
 const point=drop?pt(g.barReach+(key==='frontBrake'?18:6),-9):
  key==='shift'?pt(23,-18):key==='dropper'?pt(3,-9):pt(key==='frontBrake'?21:15,-6)
 return add(xy(base),rot(point,g.barAngle))
}
function controlPoints(scene:Scene,front:V,key:CableKey,wired:boolean):[Node,Node]{
 const {s,doc}=scene,{p}=s,{g}=doc.design
 const start=wired?xy(p.postEnd||p.stTop):cockpit(scene,key)
 const input=wired?'Internal junction':key==='shift'?'Shifter':key==='dropper'?'Dropper remote':'Brake lever'
 let end=caliper(scene,front,key==='frontBrake').p
 let output=key==='frontBrake'?'Front caliper':'Rear caliper'
 if(key==='shift'){
   const {elbow}=tensionParts(g,transmission(g,s))
   end=xy(wired?elbow:polar(elbow,167,20))
   output='Rear derailleur'
 }else if(key==='dropper'){
   output='Post actuator'
   end=xy(p.postEnd||p.stTop)
 }
 return [{p:start,name:input,port:false},{p:end,name:output,port:false}]
}
// Guide-only files predate the path editor. Honor the real attachments
// and suggest turns where an otherwise straight chord would span the
// front triangle. Editing a suggestion makes it an ordinary sketch pin.
function guided(scene:Scene,rails:Rails,key:CableKey,stops:Stop[],wired:boolean){
 if(key==='power'||key==='frontBrake'||wired)return stops
 const active=stops.filter(st=>!st.problem)
 if(!active.length)return stops
 const spec=(s:Stop)=>scene.s.routes[s.row!].spec
 const first=spec(active[0]),last=spec(active.at(-1)!)
 const above=(c:string)=>/^(tt|dt|st|brace|x[1-8])$/.test(c)
 const result=[...stops]
 const insert=(i:number,r:Rail|undefined,t:number,normal:number)=>{
    if(r)result.splice(i,0,sketchStop(pin(r.id,t,normal*(r.radius(t)+3)),rails,i))
 }
 const stay=key==='brake'?rails.csL:rails.cs
 const upper=key==='brake'?rails.ssL:rails.ss
 const main=rails.dt||rails.tt||rails.st
 if(!above(first.tube)){
   const top=first.tube.startsWith('ss')&&rails.tt
   if(top){
     insert(0,top,.065,1)
     insert(0,top,.88,1)
   }else{
     insert(0,main,.065,-1)
     insert(0,main,.87,-1)
   }
 }
 if(!above(last.tube))return result
 const inside=active.filter(q=>q.port).length%2===1
 if(last.tube==='tt'&&upper&&key==='brake'){
    if((active.at(-1)!.p?.x||0)>scene.s.p.ttA.x+70)insert(result.length,rails.tt,.07,inside?0:1)
    insert(result.length,upper,.91,inside?0:1)
    if(scene.doc.design.g.brakes==='disc')insert(result.length,upper,.24,inside?0:1)
 }else{
    const tube=last.tube==='tt'?rails.st:rails[last.tube]
    if(last.tube==='tt')insert(result.length,rails.tt,.06,inside?0:1)
    if(tube&&active.at(-1)!.p!.y>95)insert(result.length,tube,.07,inside?0:last.clock>90&&last.clock<270?-1:1)
    if(key!=='dropper'){
      const arm=lowerArm(scene,rails,key)
      if(arm){
        const sign=inside?0:stay?-1:1
        insert(result.length,arm,stay?.91:.09,sign)
        insert(result.length,arm,stay?.28:.72,sign)
      }
    }
 }
 return result
}

export function manualStops(scene:Scene,key:CableKey,line:Cable,rails:Rails,origin:V){
 const stops:Stop[]=line.pins.map((q,index)=>sketchStop(q,rails,index))
 scene.s.routes.forEach((row,i)=>{
    const f=row.spec
    if(f.service!==key||f.kind==='boss')return
    const p=fittingCenter(row)
    stops.push({row:i,p,port:f.kind==='port',order:f.order||0,name:(f.kind==='port'?'Port':'Guide')+' #'+(i+1),
      axis:row.mark?unit(xy(row.mark.axis)):undefined,
      problem:!f.enabled?'Disabled':row.holds[0]||(!p?'No valid station':'')})
 })
 // Old drawings have no sequence. Keep the inferred order until the first
 // edit and never shuffle fitting numbers to change the path.
 return stops.sort((a,b)=>{
    if(a.order||b.order)return (a.order||Infinity)-(b.order||Infinity)
    if(a.pin||b.pin)return a.pin&&b.pin?0:a.pin?-1:1
    return (a.p?dist(origin,a.p):Infinity)-(b.p?dist(origin,b.p):Infinity)
 })
}
export function sketchStop(q:Pin,rails:Rails,index:number):Stop{
 const p=resolvePin(rails,q),r=rails[q.target]
 return {index,pin:q,p,port:q.port,order:q.order,name:q.target==='free'?'Free point':r?.name||q.target,
   axis:r?axis(r,q.at):undefined,problem:p?'':'Attachment is missing on this frame.'}
}
function route(scene:Scene,front:V,rails:Rails,record:[CableKey,string,string],override?:Stop[]):Run{
 const [key,name,color]=record
 const {g,cables}=scene.doc.design,line=cables?.[key]||empty()
 const electrical=key==='shift'&&g.shiftControl==='wired'
 const reason=disabled(scene,key)
 const aux=key==='power'
 const [from,to]=aux||reason?[null,null]:controlPoints(scene,front,key,electrical)
 let stops=override||manualStops(scene,key,line,rails,from?.p||xy(scene.s.p.hands))
 const assist=!override&&!reason&&!aux&&!line.manual&&!line.pins.length
 const automatic=assist&&!stops.some(k=>!k.problem)
 if(automatic)stops=[...suggested(scene,front,key,rails,electrical).map((q,i)=>sketchStop(q,rails,i)),...stops]
 else if(assist)stops=guided(scene,rails,key,stops,electrical)
 const nodes:Node[]=from?[from]:[]
 const warnings:string[]=[]
 let blocked=false
 const hold=(text:string)=>{if(blocked)warnings.push(text);else warnings.unshift(text);blocked=true}
 for(const st of stops){
    if(st.problem&&st.problem!=='Disabled')hold(st.name+' · '+st.problem)
    if(!st.problem&&st.p)nodes.push({name:st.name,p:st.p,port:st.port,axis:st.axis,stop:st})
 }
 if(key==='brake'&&automatic){
   const [anchor,end]=hoseEnds(scene)
   if(anchor&&end)nodes.push({p:anchor,port:true,name:'Frame hose anchor'},{p:end,port:false,name:'Moving hose anchor'})
 }
 if(to)nodes.push(to)
 const spans:Span[]=[]
 const incomplete=!aux&&!automatic&&nodes.length===2
 if(incomplete&&!reason)hold('Place a point between the endpoints to start the path.')
 let inside=electrical,outer=0,total=0
 if(!reason&&!incomplete)for(let i=0;i<nodes.length-1;i++){
   if(nodes[i].port)inside=!inside
   const a=nodes[i].p,d=nodes[i+1].p
   const after=nodes[i].stop?stops.indexOf(nodes[i].stop!):-1
   const n=dist(a,d)
   if(n<.01){
     hold('Two stops coincide. Check their positions.')
     continue
   }
   if(i>0&&nodes[i].stop&&dot(side(nodes[i-1].p,a),side(a,d))<-.72){
     warnings.push('The line doubles back at point '+(after+1)+'. Check the order.')
   }
   const [b,c]=controls(scene,key,line,nodes,i,inside,electrical)
   const span={a,b,c,d,inside,after}
   spans.push(span)
   const length=spanLength(span)
   total+=length
   if(!inside)outer+=length
   if(inside&&nodes[i+1].stop?.row!=null&&!nodes[i+1].port)hold(nodes[i+1].name+' is on an internal run. Check the port order.')
 }
 if(!reason&&!incomplete&&!aux&&inside&&key!=='dropper')hold('The line ends inside the frame. Add an exit or check the port order.')
 if(!reason&&!incomplete&&key==='dropper'&&!inside)hold('Check the entry to the internal post actuator.')
 if(!reason&&key==='brake'&&!automatic&&hoseEnds(scene).length)warnings.push('Custom path. Suspension still uses its own hose anchors for clearance.')
 return {key,name,color,line,reason,blocked,electrical,stops,automatic,nodes,spans,warnings,outside:outer,length:total,ends:[from?.name||'Start',to?.name||'Finish']}
}
export const buildRuns=(scene:Scene,front:V,rails=targets(scene,front))=>lines.map(spec=>route(scene,front,rails,spec))
export const previewRun=(scene:Scene,front:V,key:CableKey,rails:Rails,stops:Stop[])=>route(scene,front,rails,lines.find(a=>a[0]===key)!,stops)

// Use limited, common tangents at adjoining spans. In particular, a short
// step between two guides must not overshoot when its neighbor is long.
function tangent(nodes:Node[],i:number,inside:boolean){
 const stop=nodes[i],a=nodes[i-1]?.p||stop.p,c=nodes[i+1]?.p||stop.p
 const forward=unit(add(side(a,stop.p),side(stop.p,c)))
 if(!inside&&stop.axis&&!stop.port&&Math.abs(dot(stop.axis,forward))>.22){
   return mul(stop.axis,dot(stop.axis,forward)<0?-1:1)
 }
 return forward
}
function controls(scene:Scene,key:CableKey,line:Cable,nodes:Node[],i:number,inside:boolean,wired:boolean):[V,V]{
 const a=nodes[i].p,z=nodes[i+1].p,n=dist(a,z),g=scene.doc.design.g
 const gain=line.bow/100
 const reach=(k:number,j:number)=>Math.min(n*.34,nodes[j]?dist(nodes[k].p,nodes[j].p)*.52:Infinity)
 let b=add(a,mul(tangent(nodes,i,inside),reach(i,i-1)))
 let c=sub(z,mul(tangent(nodes,i+1,inside),reach(i+1,i+2)))
 if(inside)return [b,c]
 if(!i&&key!=='power'&&!wired){
   const drop=g.barStyle==='drop'
   const fall=clamp((a.y-z.y)*.43,0,n*.47)
   if(key==='frontBrake'){
     const swing=clamp(n*.34,42,146)*gain
     const leg=unit(vec(-g.headAngle))
     b=drop?off(a,-Math.min(swing,n*.4),-fall*.36):off(a,swing,-fall*.09)
     c=sub(z,mul(leg,Math.min(n*.46,170)))
     if(!drop)c=off(c,swing*.51,0)
   }else{
     const lane=key==='dropper'?2:key==='brake'?1:0
     const sweep=(drop?66:80)+lane*20
     const r=Math.min(sweep,n*.56)*gain
     const dx=Math.min(a.x,z.x)
     b=pt(Math.max(a.x-n*.54,dx-r*.86),a.y-fall*.13)
     c=pt(Math.max(z.x-n*.33,dx-r*.51),z.y+fall*.62)
     if(!nodes[i+1].port&&nodes[i+1].axis){
       const ref=tangent(nodes,i+1,false)
       c=sub(z,mul(ref,Math.min(n*.3,90)))
     }
   }
   // Blend into a straight lead for zero sweep. Limit the first control
   // on extremely short segments near a lever.
   const weight=clamp(n/68,0,1)*Math.min(1,gain)
   b=mid(mid(a,z,1/3),b,weight)
   c=mid(mid(a,z,2/3),c,weight)
 }
 if(i===nodes.length-2){
   if(key==='shift'&&!wired){
     // Enter the barrel adjuster from behind, tangent to the housing.
     const bend=Math.min(78,n*.53)
     if(i&&n<250)b=off(a,-bend*.96,Math.min(n*.14,24))
     c=polar(z,167,bend)
   }else if(key==='brake'&&i&&g.brakes==='disc'&&n<210){
     const bend=Math.min(29,n*.44)
     b=off(a,-bend,0)
     c=off(z,bend,bend*.24)
   }else if(key==='frontBrake'&&i&&g.brakes==='disc')c=off(z,0,Math.min(54,n*.39))
 }
 return [b,c]
}
export function onSpan(s:Span,t:number){
 const a=mid(s.a,s.b,t),b=mid(s.b,s.c,t),c=mid(s.c,s.d,t)
 return mid(mid(a,b,t),mid(b,c,t),t)
}
function spanLength(s:Span){
 let a=s.a,n=0
 for(let i=1;i<=32;i++){
   const b=onSpan(s,i/32)
   n+=dist(a,b);a=b
 }
 return n
}
export function insertion(run:Run,p:V){
 let best=Infinity,index=run.stops.length
 for(const s of run.spans){
   let a=s.a
   for(let i=1;i<=24;i++){
     const b=onSpan(s,i/24),v=sub(b,a)
     const u=clamp(dot(sub(p,a),v)/Math.max(1e-8,dot(v,v)),0,1)
     const d=dist(mid(a,b,u),p)
     if(d<best){best=d;index=s.after+1}
     a=b
   }
 }
 return index
}
const coord=(p:V)=>compact(p.x,3)+' '+compact(p.y,3)
export const pathData=(s:Span)=>'M'+coord(s.a)+' C'+coord(s.b)+' '+coord(s.c)+' '+coord(s.d)
