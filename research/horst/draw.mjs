// Vector views use solved positions only. Every dimension on the linkage uses
// the same scale. Text, pin markers and line weights are in screen pixels.
import {keys,names} from './motion.mjs'
import {construction} from './analysis.mjs'

export const f=(t,d=1)=>!Number.isFinite(t)?'—':(Math.abs(t)<.5*10**(-d)?0:t).toFixed(d)
const ink='#213851',steel='#8597ac',link='#3471b7',carrier='#da5229',teal='#087e78',violet='#8255aa'
const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const bb=[0,0]
const vec=(a,b)=>[b[0]-a[0],b[1]-a[1]]
const off=([x,y],u,v)=>[x+u,y+v]
const shift=([x,y],[u,v],k)=>[x+k*u,y+k*v]
export const line=(p,q,color,w=1,dash='')=>`<path d="M${p}L${q}" stroke="${color}" fill="none" stroke-width="${w}" stroke-linecap="round" ${dash?'stroke-dasharray="'+dash+'"':''}/>`
const circle=([x,y],r,fill,stroke='none',w=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
const txt=([x,y],s,col=ink,size=11,anchor='middle',heavy=560,outline=false)=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${heavy}" style="fill:${col}" ${outline?'stroke="#fcfdfe" stroke-width="4" paint-order="stroke" stroke-linejoin="round"':''}>${s}</text>`
const shape=(pts,color,w,dash='',fill='none')=>`<path d="M${pts.join('L')}" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" fill="${fill}" stroke-dasharray="${dash}"/>`
const legend=(items)=>items.map(([a,b])=>`<span><i style="background:${a}"></i>${b}</span>`).join('')
function frame(width,height,points,margin=41){
 const a=points.map(p=>p[0]),b=points.map(p=>p[1])
 const xmin=Math.min(...a),xmax=Math.max(...a),ymin=Math.min(...b),ymax=Math.max(...b)
 const k=Math.min((width-2*margin)/(xmax-xmin||1),(height-2*margin)/(ymax-ymin||1))
 const x0=(width-(xmax+xmin)*k)/2,y0=(height+(ymax+ymin)*k)/2
 const xy=([x,y])=>[x*k+x0,y0-y*k]
 return {xy,k,invert:([x,y])=>[(x-x0)/k,(y0-y)/k]}
}
export function rearView(m,w,h){
 const pts=m.rows.flatMap((p,i)=>i%10===0?[p.R,p.B,p.C,p.F]:[])
 return frame(w,h,[...pts,bb,m.top.E,m.top.A,m.top.D],w<580?32:44)
}
function mechanism(p,k,xy,small=false){
 const [a,b,c,d,e,f0,r]=keys.map(id=>xy(p[id])),z=xy(bb)
 const t=small ? .42 : Math.min(1,Math.max(.62,k*1.38))
 let s=''
 for(const [p1,p2] of [[a,z],[d,a],[e,z],[d,e]])s+=line(p1,p2,'#c9d3dd',10*t)
 s+=shape([b,r,c,b],carrier,2*t,'','#fff2e8')+line(r,c,carrier,7*t)+line(b,r,carrier,9*t)
 s+=line(a,b,link,10*t)+line(a,b,'#6199d2',2*t)
 s+=shape([c,d,f0,c],teal,6*t,'','#bfe7df')
 const end=mix(e,f0,.55)
 s+=line(e,f0,ink,10*t)+line(e,f0,'#b1c0d2',6*t)+line(e,end,ink,17*t)+line(mix(e,end,.22),mix(e,end,.29),'#e9b971',17*t)
 s+=circle(z,14*t,'white',steel,5*t)+circle(z,5*t,steel)
 for(const pt of [a,b,c,d,e,f0,r])s+=circle(pt,6*t,'white',ink,2*t)+circle(pt,2.8*t,ink)
 return s
}
export function linkage(m,p,w,h,edit,active,lockedView){
 const view=lockedView||rearView(m,w,h)
 const {xy,k}=view
 const tight=w<580,t=tight ? .78 : 1
 const base=xy(bb)
 let s=''
 // A partial rim gives context without implying tire or frame clearance.
 const rr=m.config.rearRadius
 s+=circle(xy(p.R),rr*k,'none','#dfe6ed',1.4)+circle(xy(p.R),(rr-16)*k,'none','#e6ebf0',1)
 if(p.s>.001){
  for(const [a,b] of ['AB','BR','RC','CD','DF','FE','BC'])s+=line(xy(m.top[a]),xy(m.top[b]),'#abbacb',1.6,'4 5')
  for(const c of ['B','C','F','R'])s+=circle(xy(m.top[c]),3,'white',steel)
 }
 const path=m.rows.map(row=>xy(row.R))
 s+=shape(path,'#fbe6d0',7)+shape(path,'#a14c13',1.8,'3 3')
 s+=circle(path.at(-1),3,carrier)
 s+=mechanism(p,k,xy)
 const spots={A:[19,-9],B:[14,21],C:[-19,-12],D:[15,15],E:[20,5],F:[9,-19],R:[-22,0]}
 const given=[...keys.map(key=>xy(p[key])),base]
 const labels=[]
 function best(key,q){
  const [dx,dy]=spots[key]
  const choices=[[dx,dy],[-dx,dy],[dx,-dy],[-dx,-dy],...Array.from({length:12},(_,i)=>[26*Math.cos(i*Math.PI/6),26*Math.sin(i*Math.PI/6)])]
  for(const factor of [1,1.6,2.2])for(const [a,b] of choices){
   const v=off(q,a*factor*t,b*factor*t)
   if(v[0]>11&&v[0]<w-11&&v[1]>11&&v[1]<h-11&&given.every(dot=>dist(v,dot)>14*t)&&labels.every(dot=>dist(v,dot)>23*t))return v
  }
  return off(q,dx*t,dy*t)
 }
 for(const key of keys){
  const q=xy(p[key]),v=best(key,q)
  labels.push(v)
  const color=key===active?carrier:ink
  if(edit||key===active)s+=circle(q,10*t,'none',key===active?carrier:'#8499b5',1.4)
  s+=line(q,v,'#9aaabb',.85)+circle(v,10*t+1,color,'white',1.4)+txt(off(v,0,3.6*t),key,'white',11*t,'middle',680)
 }
 if(!tight)s+=txt(off(base,26,4),'BB',steel,11,'start',690,true)
 if(edit)for(const key of keys)s+=`<g data-pin="${key}"><title>Move ${names[keys.indexOf(key)]}</title>${circle(xy(p[key]),12,'transparent')}</g>`
 if(!tight){
  const scale=k*100>105?50:100
  const x=21,y=h-21
  s+=line([x,y],[x+scale*k,y],steel)+line([x,y-4],[x,y+1],steel)+line([x+scale*k,y-4],[x+scale*k,y+1],steel)
  s+=txt([x,y-9],scale+' mm','#526373',10,'start')
  s+=txt([w-20,23],'X forward →',steel,10.5,'end')
 }
 return {s,view,labels:legend([[link,'Chainstay'],[carrier,'Seatstay + axle'],[teal,'Rocker'],[ink,'Shock'],['#e9b375','Axle path']])}
}
export function forces(m,p,w,h){
 const g=construction(p,m.top,m.config),tight=w<550
 const {u,v,backPatch:b,frontPatch:q,front,target}=g
 const flat=t=>[dot(vec(b,t),u),dot(vec(b,t),v)]
 const a=m.config.rearRadius, j=m.config.frontRadius
 const span=m.config.wheelbase, ht=m.config.height
 // Keep the complete percentage range in view, including a gear change
 // that takes anti-squat over 100% or moves the projection below ground.
 const levels=m.rows.flatMap(row=>[row.squat,row.rise].filter(Number.isFinite).map(n=>ht*n/100-(m.config.reference==='fixed'?row.travel:0)))
 const floor=Math.min(-60,m.config.reference==='fixed'?-m.total:0,...levels)
 const ceiling=Math.max(ht*1.16,a*2+40,j*2+40,...levels)
 const view=frame(w,h,[[-a-30,floor],[span+j+60,ceiling]],tight?23:28)
 const {k}=view,xy=t=>view.xy(flat(t))
 let s=''
 s+=line(xy(b),xy(q),'#9aaabc',1.4,m.config.reference==='level'?'':'4 3')
 for(const [c,r] of [[p.R,a],[front,j]])s+=circle(xy(c),r*k,'none','#c7d1dc',3)+circle(xy(c),r*k*.89,'none','#dde3e9')+circle(xy(c),3,ink)
 s+=line(xy(g.rearTangent),xy(g.frontTangent),ink,1)
 s+=circle(xy(p.R),g.rearPitch*k,'none',ink)+circle(xy(bb),g.frontPitch*k,'white',ink)
 s+=mechanism(p,k,xy,true)
 s+=line(xy(shift(q,v,floor)),xy(shift(q,v,ceiling-g.offset)),steel,1.3,'4 3')
 s+=line(xy(target),xy(shift(target,u,-g.span)),steel,1.1,'4 3')
 s+=txt(off(xy(target),-7,-6),'100% · '+f(ht,0)+' mm',steel,10.5,'end',600,true)
 const colors=[carrier,teal],t1=p.squat,t2=p.rise
 for(const [i,value] of [t1,t2].entries()){
  if(value===null)continue
  const end=xy(shift(q,v,ht*value/100))
  s+=line(xy(b),end,colors[i],2.1)+circle(end,4,colors[i],'white',1)
  const y=Math.min(h-8,Math.max(12,end[1]+(Math.abs(t1-t2)*ht*k/100<18?i?14:-6:4)))
  s+=txt([end[0]+7,y],f(value,1)+'%',colors[i],tight?10:12,'start',680,true)
 }
 const point=(v,label,color,up)=>{
   if(!v)return ''
   const c=xy(v)
   if(c[0]<10||c[1]<8||c[0]>w-12||c[1]>h-10)return ''
   return line(xy(p.R),c,'#6c8196',1.2,'4 4')+circle(c,4,color,'white',1.4)+
    txt(off(c,0,up?-10:16),label,color,10.5,'middle',660,true)
 }
 if(g.drivePoint&&Math.abs(g.drivePoint[0])<1e5)s+=line(xy(g.frontTangent),xy(g.drivePoint),ink,1.25,'3 3')
 s+=point(p.ic,'IC',teal,false)+point(g.drivePoint,tight?'Drive':'Chain intersection',carrier,true)
 s+=circle(xy(b),3,ink)+circle(xy(q),3,ink)
 return {s,view,labels:legend([[carrier,'Anti-squat'],[teal,'Rear anti-rise'],[ink,'Upper chain'],[steel,'Mass-height reference']])}
}

export const graphKeys=['lr','squat','rise','dx','lengthChange','s']
const colors={lr:link,squat:carrier,rise:teal,dx:violet,lengthChange:teal,s:link}
export function graph(m,p,w,h,key,pinned,observed){
 const color=colors[key], percent=key==='squat'||key==='rise'
 const extra=pinned?.rows||[]
 const all=[...m.rows,...extra].map(pt=>pt[key]).filter(Number.isFinite)
 const points=observed.filter(r=>Number.isFinite(r[key])&&Number.isFinite(r.travel))
 const ys=[...all,...points.map(r=>r[key])]
 if(percent)ys.push(100)
 if(key==='dx'||key==='s'||key==='lengthChange')ys.push(0)
 const maxX=Math.max(m.total,pinned?.total||0,...points.map(r=>r.travel))
 const x0=w<420?43:55,x1=w-15,y0=20,y1=h-46
 const rawMin=Math.min(...ys),rawMax=Math.max(...ys)
 const pad=Math.max(.02,(rawMax-rawMin)*.12)
 const min=rawMin-pad,max=rawMax+pad
 const x=t=>x0+(x1-x0)*t/maxX,y=n=>y1-(y1-y0)*(n-min)/(max-min)
 const format=(v,d=2)=>Math.abs(v)>=1e4?Number(v).toPrecision(2):f(v,d)
 const yLabel=n=>format(n,max-min<4?2:max-min<20?1:0)
 let s=''
 for(let i=0;i<=4;i++){
  const val=rawMin===rawMax?min+(max-min)*i/4:rawMin+(rawMax-rawMin)*i/4
  const yv=y(val)
  s+=line([x0,yv],[x1,yv],'#e4e9ee',1)+txt([x0-8,yv+3.5],yLabel(val),'#687889',10.6,'end')
 }
 if(percent&&ys.length)s+=line([x0,y(100)],[x1,y(100)],'#9caebe',1.2,'5 5')
 const n=w<520?4:7
 for(let i=0;i<=n;i++){
  const xv=maxX*i/n
  s+=txt([x(xv),y1+13],format(xv,1),'#687889',10.5,i===n?'end':'middle')
 }
 s+=txt([(x0+x1)/2,h-6],'Vertical wheel travel (mm)','#455a71',11.3)
 const drawCurve=(rows,col,dash)=>{
  let path='',next='M'
  for(const pt of rows){
   if(!Number.isFinite(pt[key])){next='M';continue}
   path+=next+x(pt.travel).toFixed(2)+' '+y(pt[key]).toFixed(2)
   next='L'
  }
  return `<path d="${path}" fill="none" stroke="${col}" stroke-width="${dash?1.8:2.6}" stroke-linejoin="round" stroke-dasharray="${dash}"/>`
 }
 if(extra.length){
  s+=drawCurve(extra,teal,'7 4')
  if(p.travel<=pinned.total&&p.travel>=0){
   const v=pinned.byTravel(p.travel)[key]
   if(Number.isFinite(v))s+=circle([x(p.travel),y(v)],3.8,'white',teal,1.8)
  }
 }
 s+=drawCurve(m.rows,color,'')
 const cur=x(p.travel),cy=Number.isFinite(p[key])?y(p[key]):y0
 s+=line([cur,y0],[cur,y1],ink,1,'3 4')
 if(Number.isFinite(p[key]))s+=circle([cur,cy],4.5,color,'#ffffff',1.4)
 const label=f(p.travel,1)+' mm'
 s+=txt([cur,12],label,ink,11,cur>x1-60?'end':cur<x0+60?'start':'middle',650,true)
 for(const row of points)s+=circle([x(row.travel),y(row[key])],4,'white',ink,1.7)
 return {s,fromX:tx=>Math.max(0,Math.min(m.total,maxX*(tx-x0)/(x1-x0))),count:points.length}
}
