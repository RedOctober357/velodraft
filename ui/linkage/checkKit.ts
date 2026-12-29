import {strToU8,zipSync} from 'fflate'
import {csv} from '../output/csv'
import type {V} from '../types'
import {nodeName,Pair,Study} from './model'
import {compareFields,comparisonCsv,Diff,Key,Measure} from './compare'

export type CheckAxis='shock'|'travel'
export type Mark={at:string,values:Partial<Record<Key|'fork',string>>}
export const keys=(axis:CheckAxis):Key[]=>[axis==='shock'?'travel':'shock','dx','lr','squat','rise','kick']
export const level=(n:number)=>Number(n.toFixed(8)).toString()
export function initialMarks(max:number):Mark[]{
 return [0,.1,.25,.3,.5,.75,1].map(k=>({at:level(k*max),values:{}}))
}
export function observations(positions:Mark[],axis:CheckAxis,max:number,fork:number){
 function number(raw:string,name:string,i:number){
  const s=raw.trim().replace('−','-').replace(',','.')
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)||!Number.isFinite(+s)||Math.abs(+s)>1e7)throw Error('Row '+(i+1)+' · Enter a number for '+name+'.')
  return +s
 }
 return positions.flatMap(({at,values},i):Measure[]=>{
  if(!Object.values(values).some(v=>v?.trim()))return []
  const x=number(at,'the position',i)
  if(x<0||x>max+1e-8)throw Error('Row '+(i+1)+' · Position must be between 0 and '+level(max)+' mm. Check the axis and any rounded endpoint.')
  const row:Measure={probe:{axis,at:Math.min(x,max)},source:{}}
  if(values.fork?.trim()){
   const front=number(values.fork,'fork compression',i)
   if(front<0||front>fork+1e-8)throw Error('Row '+(i+1)+' · Enter fork compression from 0 to '+level(fork)+' mm.')
   row.probe.fork=Math.min(front,fork)
  }
  for(const k of keys(axis)){
    const raw=values[k]
    if(raw?.trim())row.source[k]=number(raw,compareFields[k].label,i)
  }
  if(!Object.keys(row.source).length)throw Error('Row '+(i+1)+' · Fork sets the front position. Add at least one independent reading.')
  return [row]
 })
}
type Pin={id:string,name:string,p:Pair,body:string}
export function checkPins({a,r,scene}:Study){
 const {p}=scene.s,b=r.setup
 const pins:Pin[]=[]
 const pin=(id:string,name:string,p:Pair,body='Frame')=>{pins.push({id,name,p,body})}
 const xy=({x,y}:V):Pair=>[x,y]
 pin('BB','Bottom bracket',[0,0])
 pin('FA','Front axle',b.front,'Fork')
 pin('HT','Head tube top',xy(p.htTop))
 pin('HB','Head tube bottom',xy(p.htBottom))
 pin('ST','Seat tube top',xy(p.stTop))
 if(Math.hypot(p.stBase.x,p.stBase.y)>1e-5)pin('SB','Seat tube base',xy(p.stBase))
 pin('CG','Center of mass at top-out',[a.cgX,a.cgHeight-(b.rearRadius-b.rear[1])],a.center==='constant'?'Constant height':'Frame')
 for(const {id,body} of r.nodes)pin(id,nodeName(a,id),b.points[id],body)
 return pins
}
export function pinTable(study:Study){
 return csv({title:'Top-out coordinates',columns:['Point','Name','X mm','Y mm','Body'],rows:checkPins(study).map(q=>[q.id,q.name,...q.p,q.body])},9)
}
export const baseline=({r}:Study)=>{
 const [x,y]=r.setup.front,[rx,ry]=r.setup.rear
 return {base:x-rx,distance:Math.hypot(x-rx,y-ry),rear:Math.hypot(rx,ry)}
}

// The same canvas supplies the on-screen reference and the JPEG. Work in
// a uniform, undistorted XY system. Labels must never cover a pin center.
export function drawPins(canvas:HTMLCanvasElement,study:Study,mode:'full'|'links'|'file'='file'){
 const {r}=study,pins=checkPins(study),b=r.setup
 const links=mode==='links'
 const targets=links?pins.filter(q=>q.id==='BB'||q.id in b.points):pins
 const xs=targets.map(q=>q.p[0]),ys=targets.map(q=>q.p[1])
 if(!links){
  xs.push(b.rear[0]-b.rearRadius,b.front[0]+b.frontRadius)
  ys.push(b.rear[1]-b.rearRadius,b.front[1]-b.frontRadius,b.rear[1]+b.rearRadius,b.front[1]+b.frontRadius)
 }
 const left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys)
 const scale=mode==='file'?Math.min(2,3600/(right-left),2450/(top-bottom)):Math.min(2,1180/(right-left),710/(top-bottom))
 const padding=104
 canvas.width=Math.ceil(scale*(right-left))+padding*2
 canvas.height=Math.ceil(scale*(top-bottom))+padding*2
 const c=canvas.getContext('2d')!
 c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height)
 c.lineJoin='round';c.lineCap='round'
 const dots:Record<string,Pair>=Object.fromEntries(pins.map(({id,p})=>[id,[padding+(p[0]-left)*scale,padding+(top-p[1])*scale]]))
 const circle=([x,y]:Pair,radius:number,color:string,width:number,fill?:string)=>{
  c.beginPath();c.arc(x,y,radius,0,Math.PI*2)
  if(fill){c.fillStyle=fill;c.fill()}
  c.lineWidth=width;c.strokeStyle=color;c.stroke()
 }
 const line=([x,y]:Pair,[u,v]:Pair,color:string,width:number)=>{
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 const link=(i:string,j:string,color:string,width:number)=>line(dots[i],dots[j],color,width)
 const navy='#183650',accent='#ba4315'
 circle(dots.R,b.rearRadius*scale,'#b2c3d5',5)
 circle(dots.FA,b.frontRadius*scale,'#b2c3d5',5)
 c.setLineDash([12,11]);link('FA','R','#b9c9db',3);c.setLineDash([])
 for(const [i,j] of [['HT','HB'],['HB','BB'],['BB',dots.SB?'SB':'ST'],['ST','HT'],['HB','FA']]){
  link(i,j,'#cad8e6',13)
 }
 if(dots.SB)link('SB','ST','#cad8e6',13)
 r.board.cards.forEach(({pins:card},i)=>{
  const col=['#257ba0','#197b6e','#675cb0','#916126'][i%4]
  for(let j=1;j<card.length;j++)link(card[j-1],card[j],col,11)
  if(card.length>2)link(card[0],card.at(-1)!,col,8)
 })
 link('E','F',accent,16)
 const tags:{name:string,at:Pair}[]=[]
 for(const [id,point] of Object.entries(dots)){
   if(!targets.some(q=>q.id===id))continue
   if(tags.some(t=>Math.hypot(t.at[0]-point[0],t.at[1]-point[1])<.0001))continue
   const name=Object.keys(dots).filter(k=>Math.hypot(dots[k][0]-point[0],dots[k][1]-point[1])<.0001).join('/')
   tags.push({name,at:point})
 }
 const used:{x:number,y:number,w:number}[]=[]
 c.font='bold 32px Arial';c.textAlign='center';c.textBaseline='middle'
 for(const {name,at:[x,y]} of tags){
   const w=c.measureText(name).width/2+8
   let anchor:Pair|undefined
   for(const radius of [58,86,124,162,225,270,340]){
    for(const step of [-1,1,-3,3,2,-2,0,4]){
     const u=x+radius*Math.cos(step*Math.PI/4),v=y+radius*Math.sin(step*Math.PI/4)
     if(u<w+4||u>canvas.width-w-4||v<26||v>canvas.height-26)continue
     if(used.some(t=>Math.abs(u-t.x)<w+t.w+6&&Math.abs(v-t.y)<51))continue
     if(tags.some(t=>Math.abs(u-t.at[0])<w+23&&Math.abs(v-t.at[1])<45))continue
     anchor=[u,v];break
    }
    if(anchor)break
   }
   if(!anchor)continue
   const [u,v]=anchor
   used.push({x:u,y:v,w})
   line([x,y],anchor,'#627994',2)
   c.fillStyle='#f4f8fc';c.fillRect(u-w,v-21,2*w,42)
   c.fillStyle=navy;c.fillText(name,u,v+1)
 }
 for(const {name,at} of tags){
   const col=name==='E'||name==='F'?accent:navy
   const radius=mode==='full'?7:13
   circle(at,radius,col,mode==='full'?2:3,'#fff')
   const [x,y]=at
   const len=radius+4
   line([x-len,y],[x+len,y],col,1.5)
   line([x,y-len],[x,y+len],col,1.5)
   circle(at,2,col,1,col)
 }
 if(links)return
 const segment=100*scale,yy=canvas.height-48
 const xx=canvas.width/2-segment/2
 line([xx,yy],[xx+segment,yy],navy,3)
 for(const x of [xx,xx+segment])line([x,yy-9],[x,yy+9],navy,3)
 c.font='bold 24px Arial';c.fillStyle=navy;c.fillText('100 mm',xx+segment/2,yy-25)
}

type Kit={study:Study,source:string,axis:CheckAxis,readings:Measure[],items?:Diff[]}
export async function checkKit({study,source,axis,readings,items}:Kit){
 const {a,r}=study,b=r.setup,{base,distance,rear}=baseline(study)
 const canvas=document.createElement('canvas')
 drawPins(canvas,study)
 const image=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/jpeg',.99))
 if(!image||image.type!=='image/jpeg')throw Error('The reference image could not be saved.')
 const header=[axis,...keys(axis),'fork']
 const observed=keys(axis).filter(k=>readings.some(q=>q.source[k]!=null))
 const lines=[
  'Velodraft  /  '+r.name+'  /  cross-check with Linkage X3','',
  'Independent source or version entered by the operator',
  source.trim()||'Unspecified','',
  '1. Open pins.jpg in a new project with the same linkage. Match the rigid parts listed below.',
  '2. Use the rear axle R, front axle FA and bottom bracket BB as references. Zoom in on each crosshair.',
  '3. Calibrate with the distance requested. Check the full-extension points against top-out.csv before recording results.',
  '4. Match the shock and force settings. Leave any quantity with a different definition blank.',
  '5. Record the actual position in column one of blank.csv. Delete entirely unused rows before comparing.',
  '6. In Velodraft, open Suspension > Check data > Paste a table, match by '+(axis==='shock'?'Shock':'Vertical travel')+' in mm and open the completed CSV.','',
  'Top-out, BB at 0,0. Forward and up positive. Distances in mm.',
  'Horizontal wheelbase '+level(base)+'  /  straight axle to axle '+level(distance)+'  /  BB to rear axle '+level(rear),
  'Wheel radii, front '+level(b.frontRadius)+'  /  rear '+level(b.rearRadius),
  'Fixed pivots '+r.board.fixed.join(' '),
  ...r.board.cards.map(c=>c.name+'  '+c.pins.join(' ')),
  'Shock E to F, full length '+level(r.eye)+'  /  stroke '+level(r.stroke)+'  /  sag '+level(a.sag)+'%',
  'Fork '+a.fork+'  /  stroke '+level(b.forkTravel)+'  /  sag '+level(b.forkSag),
  'Ring '+b.ring+' T  /  rear '+a.cog+' T  /  pitch '+level(b.pitch)+'  /  drive '+a.chain+(b.points.I?'  /  idler '+a.idlerTeeth+' T '+(a.under?'under':'over'):''),
  'Hub '+a.hub+'  /  brake '+a.brake+'  /  reference '+a.reference,
  'CG '+a.center+'  /  X from BB '+level(a.cgX)+'  /  height above ground '+level(a.cgHeight)+'  /  Y from BB '+level(a.cgHeight-b.rearRadius+b.rear[1]),'',
  'travel = vertical movement from top-out in the original frame. shock = compression. dx = axle movement forward.',
  'lr = instantaneous vertical travel per unit shock compression. kick = backward crank rotation in degrees.',
  'squat = driven anti-squat and rise = anti-rise in percent. fork = optional front compression along the fork in mm.',
  'Blank fork uses the bike setting. A measured zero is 0. An empty result was not observed.',
  'Recorded channels  '+(observed.map(k=>compareFields[k].label).join(', ')||'None'),
  'Unrecorded channels  '+(keys(axis).filter(k=>!observed.includes(k)).map(k=>compareFields[k].label).join(', ')||'None'),
  items?'differences.csv contains Velodraft minus the entered value. Its thresholds are numerical checks only.':'No comparison included.',
  'Manually entered observations only. Velodraft does not run X3 or verify the source. No shop tolerances are implied.'
 ]
 const files:Record<string,Uint8Array>={
  'Read me.txt':strToU8(lines.join('\r\n')+'\r\n'),
  'pins.jpg':new Uint8Array(await image.arrayBuffer()),
  'top-out.csv':strToU8(pinTable(study)),
  'blank.csv':strToU8(csv({title:'Blank',columns:header,rows:initialMarks(axis==='shock'?r.stroke:r.travel).map(q=>[+q.at,...keys(axis).map(()=>null),null])},9))
 }
 if(readings.length)files['readings.csv']=strToU8(csv({title:'Readings',columns:header,rows:readings.map(q=>[q.probe.at,...keys(axis).map(k=>q.source[k]),q.probe.fork])},10))
 if(items)files['differences.csv']=strToU8(comparisonCsv(axis,items))
 return zipSync(files,{level:4})
}
