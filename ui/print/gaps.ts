import {Contact,Scene,shopName,shortName,V,TubeModel,profile} from '../types'
import {fmt,compact,add,sub,pt,unit,perp,dist,len,mul,sin,cos,xy,off,clamp,mid,times} from '../math'
import {PrintCtx,Sheet,C,head,foot,table,newSheet,pageMargin,note} from './draft'
export const gapKey=(c:Contact)=>c.kind+'-'+c.id+'-'+c.index
export const hardware=(ctx:Scene,c:Contact)=>{
 const g=ctx.doc.design.g
 if(c.kind==='tire')return 'Rear tire'
 if(c.kind==='arm')return c.id==='cs'?'Right crank':'Left crank'
 return compact([g.ring,g.ring2,g.ring3][c.index])+'T ring'
}
export const gapColor=(ctx:Scene,c:Contact)=>!c.valid||c.gap<0?C.red:c.gap<ctx.doc.design.g.minGap?C.orange:C.green
export const condition=(ctx:Scene,c:Contact)=>!c.valid?'Check bends':c.gap<0?'Interference':c.gap<ctx.doc.design.g.minGap?'Below target':'Meets target'
export function ringName(c:Contact){return ['Main ring','Inner ring','Third ring'][c.index]}
const cross=(a:V,b:V)=>pt(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
const radial=(v:V,o:V)=>Math.hypot(v.x-o.x,v.y-o.y)

// A radial map collapses the rotational symmetry of the wheel, ring or
// crank. The signed separation between the highlighted points is true
// distance. This is a view of the occupied space, not a cutting template.
export function gapMap(ctx:Scene,c:Contact,wide=false){
 const {doc,s}=ctx,g=doc.design.g,selected=s.tubes[c.id],mate=s.tubes[c.id.endsWith('L')?c.id.slice(0,2):c.id+'L']
 const color=gapColor(ctx,c),tire=c.kind==='tire',w=164,h=92
 const q=new Sheet(w,h,'Radial clearance'),art=new Sheet(w,h)
 const showBoth=wide&&c.kind==='arm'
 const mateArm=showBoth?s.gaps.find(o=>o.kind==='arm'&&o.id!==c.id):undefined
 const maxR=Math.max(c.high,mateArm?.high??0)
 const axis=c.axis,ref=mid(c.target,c.surface),mx=showBoth?maxR*.76:radial(ref,axis),sign=c.id.endsWith('L')?-1:1
 const span=wide?(tire?Math.max(177,g.rearTire+110):showBoth?Math.max(204,g.qFactor+32,maxR*.95):190):clamp(Math.abs(c.gap)*2.65+28,44,148)
 const k=74/span,cy=43,cx=w/2
 const z0=wide?0:ref.z,step=span>125?20:span>60?10:5
 const X=(r:number)=>cx+(r-mx)*k,Y=(z:number)=>cy+(z-z0)*k
 const to=(v:V)=>pt(X(radial(v,axis)),Y(v.z))
 const l=12,r=w-3,b=h-10,t=5
 q.fill(l,t,r-l,b-t,'#FCFDFF')
 for(let i=Math.max(0,Math.ceil((mx-(cx-l)/k)/step))*step;X(i)<r;i+=step){
   art.line(X(i),t,X(i),b,.13,C.soft)
   q.text(X(i),b+3.6,compact(i),2.45,C.muted,'mono','middle')
 }
 for(let i=Math.ceil((z0-(cy-t)/k)/step)*step;Y(i)<b;i+=step){
   art.line(l,Y(i),r,Y(i),i===0?.34:.13,i===0?C.line:C.soft,i===0?[3,1]:[])
   q.text(l-1.7,Y(i)+.85,(i>0?'+':'')+compact(i),2.55,C.muted,'mono','end')
 }
 const limit=Math.max(0,g.minGap)
 if(mateArm?.outline?.length){
    const outline=mateArm.outline.map(([r,z])=>pt(X(r),Y(-sign*z)))
    const end=Y(-sign*g.qFactor/2)
    art.lines([pt(X(mateArm.low),end),...outline,pt(X(mateArm.high),end)],.26,C.line,[2,1.2],true,'#eff2f5')
 }
 if(tire){
   const x=X((c.high+c.low)/2),radius=c.thickness/2*k
   art.layer='TIRE'
   art.circle(x,Y(0),radius+limit*k,.3,C.orange,'#fff5e8',[1.5,1.1])
   art.circle(x,Y(0),radius,.45,C.dark,'#dce5ee')
   art.circle(x,Y(0),Math.max(.5,radius-3*k),.18,C.line,'',[1.3,.85])
   art.cross(x,Y(0),2,C.muted)
 }else if(c.outline?.length){
   const points=c.outline.map(([r,inside])=>pt(X(r),Y(sign*inside)))
   const outer=Y(sign*Math.max(g.qFactor/2,...c.outline.map(p=>p[1]+1)))
   const profile=[pt(X(c.low),outer),...points,pt(X(c.high),outer)]
   art.layer='SWEEP'
   if(limit>0){
     // Minkowski sum with a disk, using round ends at every station.
     const radius=limit*k
     const fill=(r:number,col:string)=>{
       for(let i=1;i<profile.length;i++){
        const a=profile[i-1],b=profile[i],n=mul(unit(perp(sub(b,a))),r)
        art.lines([add(a,n),add(b,n),sub(b,n),sub(a,n)],0,'',[],true,col)
       }
       for(const p of profile)art.circle(p.x,p.y,r,0,'',col)
     }
     fill(radius,C.orange);fill(Math.max(.01,radius-.25),'#fff2dd')
   }
   art.lines(profile,.28,C.dark,[],true,'#dce5ee')
   art.lines(points,.52,C.ink)
   for(const a of points)art.circle(a.x,a.y,.68,.18,C.ink,C.paper)
 }else{
   const a=X(c.low),z=Y(c.face),dx=(c.high-c.low)*k
   const y=Y(c.face+sign*c.thickness)
   art.layer='SWEEP'
   art.line(a,z,a+dx,z,.2,C.line)
   if(limit>0){
    const margin=limit*k
    const arc=(cx:number,start:number)=>times(19).map(i=>pt(cx+margin*cos(start-i*5),z-sign*margin*sin(start-i*5)))
    art.lines([pt(a-margin,y),...arc(a,180),...arc(a+dx,90),pt(a+dx+margin,y)],.32,C.orange,[1.5,1],true,'#fff2dd')
   }
   art.box(a,Math.min(z,y),dx,c.thickness*k,.4,C.dark,'#dce5ee')
   art.line(a,z,a+dx,z,.52,C.ink)
 }
 const drawTube=(m:TubeModel,active:boolean)=>{
   const stations=m.stations
   const axisPoints=stations.map(s=>to(s.p))
   const side=(i:number,edge:number)=>{
     const j=stations[i]
     const tangent=unit(sub(stations[Math.min(i+1,stations.length-1)].p,stations[Math.max(0,i-1)].p))
     const width=cross(tangent,unit(perp(tangent)))
     return to(add(j.p,mul(width,j.w*edge/2)))
   }
   const skin=[...stations.map((_,i)=>side(i,1)),...stations.map((_,i)=>side(i,-1)).reverse()]
   art.layer='STAY'
   art.lines(skin,.32,active?C.blue:C.line,[],true,active?'#deebff':'#e7edf5')
   art.lines(axisPoints,.19,active?C.blue:C.muted,[3,1,.65,1])
 }
 if(wide&&(tire||showBoth)&&mate)drawTube(mate,false)
 drawTube(selected,true)
 const n=unit(perp(c.tangent)),across=cross(c.tangent,n)
 const ellipse=times(90).map(i=>to(add(c.center,add(mul(n,cos(i*4)*c.h*.5),mul(across,sin(i*4)*c.w*.5)))))
 art.layer='CONTACT'
 art.lines(ellipse,.35,C.navy,[],true,'#b8d4ff')
 const a=to(c.surface),target=to(c.target),center=mid(a,target)
 art.line(a.x,a.y,target.x,target.y,1.45,C.paper)
 art.line(a.x,a.y,target.x,target.y,.64,color)
 for(const p of [a,target])art.circle(p.x,p.y,1.1,.38,color,C.paper)
 const lx=showBoth?clamp(center.x+32,cx+14,r-16):cx+36,ly=showBoth?cy+sign*9:cy-13
 art.lines([center,pt(lx-20,ly),pt(lx-13,ly)],.3,color)
 art.fill(lx-14,ly-4,29,8,color)
 art.text(lx+.5,ly+1.3,c.valid?fmt(c.gap,2)+' mm':'HOLD',3.6,C.paper,'bold','middle',27)
 q.place(art,0,0,1,{x:l,y:t,w:r-l,h:b-t})
 q.box(l,t,r-l,b-t,.16,C.soft)
 q.text(l,t-1.4,'− Non-drive',2.72,C.navy,'bold')
 q.text(r,t-1.4,'Lateral position   /   mm',2.6,C.muted,'plain','end')
 q.text(l,b+8.4,'+ Drive side',2.72,C.navy,'bold')
 q.text(r,b+8.4,(tire?'Radius from rear axle':'Radius from BB')+'   /   mm',2.65,C.muted,'plain','end')
 return q
}

export function gapLocation(ctx:Scene,c:Contact){
 const {doc,s}=ctx,{g}=doc.design
 const q=new Sheet(122,92,'Station on the frame')
 const sel=s.tubes[c.id],left=c.id.endsWith('L'),pair=['cs','ss'].map(id=>id+(left?'L':''))
 const ids=['st',...pair],color=gapColor(ctx,c)
 const y0=-35,x0=s.p.rear.x-38,dx=56-x0
 const top=Math.max(...ids.flatMap(i=>s.tubes[i].stations.map(u=>u.p.y)))+30
 const k=Math.min(107/dx,77/(top-y0)),x=61-k*dx/2,y=43+(top-y0)*k/2
 const to=(p:V)=>pt(x+(p.x-x0)*k,y-(p.y-y0)*k)
 const art=new Sheet(q.w,q.h),rear=to(s.p.rear),bb=to(s.p.bb)
 art.circle(rear.x,rear.y,g.rearDia*k/2,.35,C.line,'',[2,1])
 art.circle(rear.x,rear.y,(g.rearDia/2-g.rearTire)*k,.18,C.soft)
 if(c.kind!=='tire'){
   art.circle(bb.x,bb.y,c.high*k,.28,C.orange,'',[2,1])
   art.circle(bb.x,bb.y,c.low*k,.24,C.orange)
 }
 for(const id of ids){
   const a=s.tubes[id]
   art.lines(a.outlines.map(to),.27,c.id===id?C.blue:C.muted,[],true,c.id===id?'#bcd9ff':C.sheet)
 }
 art.circle(bb.x,bb.y,doc.design.tubes.bb.h/2*k,.4,C.navy,C.paper)
 art.cross(bb.x,bb.y,1.8)
 art.circle(rear.x,rear.y,1.5,.4,C.navy,C.paper)
 const a=to(sel.a),b=to(sel.b),m=to(c.center)
 art.lines(sel.stations.map(v=>to(v.p)),.22,C.blue,[2,1])
 art.tag(a.x-1.6,a.y-4.9,'A',2.9,C.dark)
 art.tag(b.x+4.1,b.y-4.3,'B',2.9,C.dark)
 art.circle(m.x,m.y,2.1,.5,C.paper,color)
 art.circle(m.x,m.y,3.5,.38,color)
 const forward=m.x<q.w*.56
 const tx=clamp(m.x+(forward?20:-24),18,q.w-18),ty=clamp(m.y+(m.y>q.h/2?-17:17),10,q.h-12)
 art.line(m.x,m.y,tx,ty,.32,color)
 art.fill(tx-15,ty-3.7,30,7.4,color)
 art.text(tx,ty+1.18,c.valid?fmt(c.station)+' mm':'HOLD',3.45,C.paper,'bold','middle',28)
 q.place(art,0,0,1,{x:1,y:1,w:q.w-2,h:q.h-8})
 q.text(q.w/2,q.h-1.8,'Along tube centerline from A   /   mm',3,C.muted,'plain','middle')
 return q
}



export const highlightedGap=(ctx:Scene,key='')=>ctx.s.gaps.find(c=>gapKey(c)===key)??ctx.s.gaps.reduce((a,b)=>!a.valid?a:!b.valid||b.gap<a.gap?b:a)
export function gapsReport(ctx:PrintCtx,key=''){
 const {s,doc}=ctx,g=doc.design.g
 const q=newSheet(ctx,'Stay clearance'),m=pageMargin(ctx),w=q.w-2*m
 const c=highlightedGap(ctx,key)
 const start=head(q,ctx,'Stay clearance','Modeled at design sag. The highlighted row sets the two views. All dimensions in mm.','Target    '+compact(g.minGap)+' mm')
 const col=gapColor(ctx,c),title=hardware(ctx,c)+'  /  '+shopName(c.id)
 q.text(m,start+3.4,title,4.1,C.navy,'bold','start',w*.57)
 q.text(q.w-m,start+3.4,c.valid?fmt(c.gap,2)+' mm  ·  '+condition(ctx,c):'HOLD  /  Check bend layout',4,col,'bold','end',w*.42)
 const map=gapMap(ctx,c),site=gapLocation(ctx,c),k=(w-5)/(map.w+site.w)
 q.place(map,m,start+7,k);q.place(site,q.w-m-site.w*k,start+7,k)
 const y=start+11+map.h*k
 const rows=s.gaps.map(a=>[shortName(a.id),hardware(ctx,a),a.kind==='tire'?compact(a.thickness)+' × Ø'+compact(a.high*2):a.kind==='arm'?compact(a.low)+'–'+compact(a.high)+' R'+(a.origin?.startsWith('SRAM')?a.id==='cs'?' · W5':' · SRAM':a.measured?' · input':' · flat'):'Ø'+compact(a.high*2)+(a.measured?'':' est.'),a.kind==='tire'?'—':fmt(a.face,2),a.valid?fmt(a.station,2):'—',a.valid?fmt(a.gap,2):'HOLD',condition(ctx,a)])
 const rowH=Math.min(8,(q.h-m-59-y)/(rows.length+1))
 const end=table(q,m,y,w,[['Stay',-18],['Against',-31],['Envelope',-35],['Face Z',20],['From A',21],['Gap',20],['Check',-34]],rows,{size:Math.min(3.1,rowH*.55),h:rowH,accent:[5],warn:s.gaps.flatMap((a,i)=>!a.valid||a.gap<g.minGap?[i]:[])})
 const j=s.gaps.findIndex(a=>gapKey(a)===gapKey(c))
 q.box(m,y+(1+j)*rowH,w,rowH,.38,C.blue)
 const other=['seatTireGap','bbTireGap',...g.enableCSBridge?['bridgeCSClear']:[],...g.enableSSBridge?['bridgeSSClear']:[]]
 const label=(key:string)=>({seatTireGap:'Seat tube',bbTireGap:'BB shell',bridgeCSClear:'Chainstay bridge',bridgeSSClear:'Seatstay bridge'} as Record<string,string>)[key]
 q.text(m,end+6.5,'Other tire gaps    /    '+other.filter(k=>s.m[k]!==999).map(k=>label(k)+'   '+fmt(s.m[k],2)).join('      '),3.08,C.ink,'bold','start',w)
 note(q,{x:m,y:end+10,w,h:33},'Check the actual build'+(g.armBoot?'    /    Boots +'+compact(g.armBoot)+' mm':'') ,[
   'Measure along the tube from the dropout datum A. Positive Z points toward the drive side. Face Z is the inboard face.',
   'Round tire section. Rings use the outer 14 mm band. Check guards, spider, bolts, chain and actual arm shape.',
   s.gaps.some(z=>z.origin?.startsWith('SRAM'))?'SRAM drawing. Drive arm uses W5 over the outer range only. Left uses interpolated W1–W7. Verify the drive root.':g.armMode==='measured'?'Arms use your measured inside offsets only between the first and last radii on each side.':'Arm estimates use a flat inside face over the specified radii.',
   g.referenceCrank?'Crankset was hidden in the source. Verify the installed chainline, sprockets and crank before relying on estimates.':'The section shows a radial projection. Negative gaps flag interference. This sheet is for reference only.',
   g.yoke?'The yoke shape is not included. Verify the yoke with the actual ring, crank and tire.':'Allow for knobs, rim setup, mud, flex and fabrication tolerances. Verify each side before committing stock.'
 ],g.yoke||s.gaps.some(a=>!a.valid||a.gap<g.minGap))
 foot(q,ctx,'Stay clearance    /    Static geometry    /    Measure the mounted components')
 return q
}

