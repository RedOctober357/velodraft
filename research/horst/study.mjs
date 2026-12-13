import {keys,names,distance} from './motion.mjs'
import {study} from './analysis.mjs'
import {sample,restore,format,measures,curveCSV,compare} from './bench.mjs'
import {f,graph,graphKeys,linkage,forces} from './draw.mjs'

const id=s=>document.getElementById(s)
const all=s=>Array.from(document.querySelectorAll(s))
const on=(s,cb)=>id(s).addEventListener('click',cb)
const clone=structuredClone
const labels={ring:'Chainring (teeth)',cog:'Sprocket (teeth)',height:'Bike + rider CG height',wheelbase:'Top-out wheelbase',rearRadius:'Rear tire radius',frontRadius:'Front tire radius'}
const base=()=>({...sample(),readings:[]})
let book=base(),m,playId,timer,current='design',view='rear',metric='lr',basis='s',fraction=.3
let drag=null,grabbingChart=false,chartScale,plotScale,selected='',pinned=null
const previous=[]
const curInputs=()=>({parts:book.parts,settings:book.settings})
const sameInputs=()=>!book.source||JSON.stringify(book.source)===JSON.stringify(curInputs())
const snapshot=()=>JSON.stringify(book)
function remember(before){
 if(snapshot()===before)return
 previous.push(before)
 if(previous.length>75)previous.shift()
 id('undo').disabled=false
}
function notify(msg){
 clearTimeout(timer)
 id('toast').textContent=msg
 id('toast').hidden=false
 timer=setTimeout(()=>id('toast').hidden=true,4300)
}
function download(text,type,name){
 const u=URL.createObjectURL(new Blob([text],{type}))
 const a=document.createElement('a')
 a.href=u;a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(u),2500)
}
function setChoice(attr,value){
 for(const btn of all('[data-'+attr+']'))btn.setAttribute('aria-pressed',String(btn.dataset[attr]===value))
}
function drawSVG(node,w,h,contents,title){
 node.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}">${contents}</svg>`
}
function readout(v,k){
 if(v==null)return '—'
 const [,unit,decimals]=measures[k]
 return f(v,decimals)+(unit==='mm'?' ':'')+unit
}
const inRange=()=>basis==='s'?m.at(fraction*m.stroke):m.byTravel(fraction*m.total)
const safeFraction=n=>Math.max(0,Math.min(1,n))
const round=n=>Number(n.toFixed(6))
function go(tab){
 stop()
 current=tab
 setChoice('tab',tab)
 for(const k of ['design','checks','plan'])id(k).hidden=k!==tab
 if(tab==='checks'){
  worksheet()
  if(m&&!all('#readingFields input').some(n=>n.value!==''))configureReadings()
 }
 if(tab==='design')render()
 window.scrollTo(0,0)
}
for(const button of all('[data-tab]'))button.onclick=()=>go(button.dataset.tab)
const input=(key,name)=>`<input id="${key}" aria-label="${name}" type="number" step="any" autocomplete="off">`
id('points').innerHTML='<div class="pt"><div></div><span>X</span><span>Y</span></div>'+keys.map((key,i)=>
 `<div class="pt" id="pt${key}"><span><b>${key}</b>${names[i]}</span>${input(key+'0',names[i]+' X')}${input(key+'1',names[i]+' Y')}</div>`).join('')
id('setup').innerHTML=Object.entries(labels).map(([key,name])=>`<div class="fieldblock"><label for="${key}">${name}</label>${input(key,name)}</div>`).join('')
const pointFields=keys.flatMap(k=>[k+'0',k+'1'])
const fields=[...pointFields,'stroke',...Object.keys(labels),'reference']
function writeFields(){
 for(const key of pointFields)id(key).value=book.parts[key[0]][key[1]]??''
 id('stroke').value=book.parts.stroke??''
 for(const k of [...Object.keys(labels),'reference'])id(k).value=book.settings[k]??''
}
function updateField(k){
 stop()
 const raw=id(k).value,next=k==='reference'?raw:raw===''?null:Number(raw)
 const before=snapshot()
 if(pointFields.includes(k))book.parts[k[0]][k[1]]=next
 else if(k==='stroke')book.parts.stroke=next
 else book.settings[k]=next
 remember(before)
 solve()
}
for(const key of fields){
 id(key).onchange=()=>updateField(key)
 if(pointFields.includes(key)){
  id(key).onfocus=()=>{selected=key[0];stop();render()}
  id(key).onblur=()=>{selected='';render()}
 }
 id(key).onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
}
function solve(){
 let error=''
 try{m=study(book.parts,book.settings)}
 catch(e){m=null;error=e.message}
 id('alert').hidden=!!m
 id('alert').textContent=error
 document.querySelector('.workspace').classList.toggle('broken',!m)
 id('save').disabled=id('export').disabled=id('print').disabled=!m
 id('eyes').textContent=m?f(m.eye,3)+' → '+f(m.bottom.eye,3)+' mm':'Check the drawing'
 id('referenceHint').textContent=book.settings.reference==='fixed'
  ?'Frame axes held fixed. Use this for the published numerical benchmark.'
  :'Both tires rest on a common ground line. The front axle stays fixed to the frame.'
 if(m){
  const values=[['Wheel travel',f(m.total,1),'mm'],['Mean leverage',f(m.mean,2),'×'],['Progression',f(m.progress,1),'%'],['Max rearward',f(m.rearward,1),'mm']]
  id('summary').innerHTML=values.map(([name,v,u])=>`<div class="stat"><span>${name}</span><b>${v}<small> ${u}</small></b></div>`).join('')
 }
 if(current==='checks')worksheet()
 if(current==='design')render()
}
function replace(next){
 const old=snapshot()
 stop();book=next;remember(old)
 writeFields();solve()
}
on('undo',()=>{
 if(!previous.length)return
 stop();book=JSON.parse(previous.pop());writeFields();solve();id('undo').disabled=!previous.length
})
on('reset',()=>{fraction=.3;replace(base());notify('Example restored. Undo brings your previous study back.')})
on('open',()=>id('file').click())
id('file').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 try{
  if(file.size>256000)throw new Error('Use a study JSON under 256 KB.')
  const data=restore(await file.text())
  replace(data);go('design');notify('Study loaded.')
 }catch{notify('Could not open this file. Choose a valid study JSON saved from this page.')}
 e.target.value=''
}
on('save',()=>{if(m)download(JSON.stringify({format,...book},null,2)+'\n','application/json','Horst study.json')})
on('export',()=>{if(m)download(curveCSV(m),'text/csv','Horst curves.csv')})
on('pin',()=>{if(!m)return;pinned=m;id('unpin').hidden=false;id('pin').textContent='Replace pin';render()})
on('unpin',()=>{pinned=null;id('unpin').hidden=true;id('pin').textContent='Pin current';render()})
on('snap',()=>{
 stop()
 const {E,F}=book.parts
 if(![...E,...F].every(Number.isFinite)||distance(E,F)<.1)return notify('Enter two different shock eye positions first.')
 id('newLength').value=Math.round(distance(E,F));id('eyeDialog').showModal();id('newLength').select()
})
id('changeLength').onsubmit=e=>{
 e.preventDefault()
 const next=clone(book),{E,F}=next.parts
 next.parts.E=E.map((n,i)=>round(F[i]+(n-F[i])*Number(id('newLength').value)/distance(E,F)))
 id('eyeDialog').close();replace(next)
}
on('cancelEye',()=>id('eyeDialog').close())
const captions={
 lr:'Vertical wheel travel per mm of shock compression. Progression compares the first and last ratios.',
 squat:'Upper chain tangent and axle path normal. Assumes a direct drive without an idler.',
 rise:'Rear brake on the seatstay. Rear braking alone, with the wheel and carrier locked together.',
 dx:'Horizontal change from top-out. Negative means the axle moved rearward.',
 lengthChange:'Straight BB-to-axle distance change, excluding wrap and derailleur movement.',
 s:'Shock compression from the eye distance at top-out.'
}
id('choices').innerHTML=graphKeys.map(key=>`<button data-metric="${key}"><span>${key==='lengthChange'?'BB to axle Δ':measures[key][0]}</span><b id="out-${key}"></b></button>`).join('')
for(const btn of all('[data-metric]'))btn.onclick=()=>{metric=btn.dataset.metric;render()}
for(const btn of all('[data-view]'))btn.onclick=()=>{view=btn.dataset.view;render()}
function readingPoints(){
 if(!sameInputs())return []
 return book.readings.map(e=>{
  const p=compare(m,e).p
  return {...e.values,[e.basis]:e.position,travel:e.values.travel??p.travel}
 })
}
function render(){
 if(!m||current!=='design')return
 const p=inRange()
 id('position').value=fraction*100
 id('progress').textContent=f(100*fraction,1)+'%'
 id('basis').value=basis
 const rear=view==='rear',edit=rear&&fraction===0&&!playId
 id('viewTitle').textContent=rear?'Rear linkage':'Force diagram'
 setChoice('view',view);setChoice('metric',metric)
 const plot=id('drawing')
 const w=plot.clientWidth,h=plot.querySelector('svg')?.clientHeight||Math.round(Math.min(475,Math.max(325,.4*innerHeight)))
 if(!w||!h)return
 const image=rear?linkage(m,p,w,h,edit,selected,drag?.view):forces(m,p,w,h)
 plotScale=image.view
 drawSVG(plot,w,h,image.s,rear?'Horst linkage at the current compression':'Pedaling and braking construction, measured at the front wheel')
 id('legend').innerHTML=image.labels
 id('tip').textContent=f(p.travel,2)+' mm vertical · '+f(p.eye,2)+' mm eye distance · '+
  (rear?(edit?'Drag a center or enter coordinates.':'Dashed outline at top-out. Use Edit at top-out to move pivots.'):
  (book.settings.reference==='level'?'Level ground':'Fixed frame')+' · '+m.config.ring+' × '+m.config.cog+' teeth · '+m.config.height+' mm CG height')
 for(const k of graphKeys)id('out-'+k).textContent=readout(p[k],k)
 const node=id('chart'),cw=node.clientWidth,ch=innerWidth>=1230?node.clientHeight:214
 const result=graph(m,p,cw,ch,metric,pinned,readingPoints())
 drawSVG(node,cw,ch,result.s,measures[metric][0]+' against vertical wheel travel')
 chartScale=result.fromX
 const flags=[]
 if(pinned){
  const c=pinned.config,other=p.travel<=pinned.total+1e-9?pinned.byTravel(Math.min(pinned.total,Math.max(0,p.travel))):null
  const ident='Dashed · pinned '+c.ring+' × '+c.cog+' T · '+f(pinned.eye,1)+' × '+f(pinned.stroke,1)+' mm'
  const meta=' · '+(c.reference==='fixed'?'fixed frame':'level ground')
  const delta=other&&other[metric]!=null&&p[metric]!=null?p[metric]-other[metric]:null
  const diff=delta===null?'':(delta>=0?'+':'')+f(delta,measures[metric][2])
  const suffix=measures[metric][1]==='%'?' percentage points':' '+measures[metric][1]
  const sameRef=c.reference===m.config.reference||!['squat','rise'].includes(metric)
  const comparison=!other?'Outside pinned travel':!sameRef?'Different references. Align before comparing.':
    delta===null?'Projection undefined':readout(other[metric],metric)+' at '+f(p.travel,1)+' mm   ·   Current minus pin '+diff+suffix
  id('pinDetail').textContent=ident+meta+'\n'+comparison
 }
 id('pinDetail').hidden=!pinned
 if(result.count)flags.push('Open circles = your readings')
 if(!sameInputs())flags.push('Readings hidden for this trial. Restore their setup under Check readings.')
 id('chartNote').textContent=[captions[metric],...flags].join('   ')
}
function move(z){fraction=safeFraction(z);render()}
function stop(){
 if(playId)cancelAnimationFrame(playId)
 playId=0;id('play').textContent='▶';id('play').setAttribute('aria-label','Play travel');id('play').title='Play travel'
}
on('play',()=>{
 if(playId){stop();render();return}
 const t0=performance.now(),init=fraction>=1?0:fraction
 const tick=now=>{
  const pos=init+(now-t0)/5200
  if(pos>=1)stop()
  move(pos)
  if(pos<1)playId=requestAnimationFrame(tick)
 }
 id('play').textContent='Ⅱ';id('play').title='Pause travel';id('play').setAttribute('aria-label','Pause travel')
 playId=requestAnimationFrame(tick)
})
on('fit',()=>{stop();view='rear';move(0)})
on('sag',()=>{stop();move(.3)})
id('position').oninput=e=>{stop();move(Number(e.target.value)/100)}
id('basis').onchange=e=>{stop();basis=e.target.value;move(fraction)}
function syncChart(e){
 const travel=chartScale(e.clientX-id('chart').getBoundingClientRect().left)
 move(basis==='s'?m.byTravel(travel).s/m.stroke:travel/m.total)
}
const plot=id('drawing'),chart=id('chart')
chart.onpointerdown=e=>{if(e.button!==0||!m)return;stop();grabbingChart=true;chart.setPointerCapture(e.pointerId);syncChart(e)}
chart.onpointermove=e=>{if(grabbingChart&&m)syncChart(e)}
chart.onlostpointercapture=()=>grabbingChart=false
plot.onpointerdown=e=>{
 const key=e.target.closest('[data-pin]')?.dataset.pin
 if(!key||e.button!==0||drag||!m||fraction!==0)return
 e.preventDefault();plot.setPointerCapture(e.pointerId)
 selected=key;id('pt'+key).classList.add('active')
 drag={view:plotScale,before:snapshot(),id:e.pointerId,x:e.clientX,y:e.clientY,initial:book.parts[key]}
}
plot.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const {initial,x,y,view}=drag
 const point=[Math.round(initial[0]+(e.clientX-x)/view.k),Math.round(initial[1]-(e.clientY-y)/view.k)]
 const trial={...book.parts,[selected]:point}
 try{
  const next=study(trial,book.settings)
  book.parts=trial;m=next
  writeFields();render()
 }catch(err){id('tip').textContent='Last valid position retained. '+err.message}
}
function dropPoint(cancel){
 if(!drag)return
 if(cancel)book=JSON.parse(drag.before)
 else remember(drag.before)
 id('pt'+selected).classList.remove('active')
 selected='';drag=null;writeFields();solve()
}
plot.onlostpointercapture=()=>dropPoint(false)
plot.onpointercancel=()=>dropPoint(true)
document.addEventListener('keydown',e=>{if(e.key==='Escape'){dropPoint(true);stop()}})
const resize=new ResizeObserver(()=>render())
resize.observe(plot);resize.observe(chart)
function table(headers,rows){
 return '<div class="scroll"><table><thead><tr>'+headers.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(row=>'<tr>'+row.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
const testKeys=['travel','s','lr','squat','rise','dx']
const compact=['Wheel Y','Shock','Ratio','AS %','AR %','ΔX']
const fieldName=['Wheel travel','Compression','Leverage','Anti-squat %','Anti-rise %','Axle ΔX']
function configureReadings(){
 const basis=id('readingBasis').value
 id('readingFields').innerHTML=testKeys.map((k,i)=>basis===k?'':`<label class="stack">${fieldName[i]}${input('read-'+k,fieldName[i])}</label>`).join('')
 if(m)id('readingPosition').value=Number(inRange()[basis].toFixed(4))
}
id('readingBasis').onchange=configureReadings
function worksheet(){
 id('lockNotice').hidden=!!m
 for(const q of [id('checkIntro'),id('readCard'),document.querySelector('.refgrid')])q.hidden=!m
 if(!m)return
 const c=m.config
 id('match').textContent=[
  c.reference==='fixed'?'Fixed frame':'Level ground',
  c.ring+' × '+c.cog+' teeth',
  'Rear / front radius '+c.rearRadius+' / '+c.frontRadius+' mm',
  'Wheelbase '+c.wheelbase+' mm',
  'CG height '+c.height+' mm',
  'Shock '+f(m.eye,3)+' × '+m.stroke+' mm'
 ].join('   ·   ')
 id('pointlist').innerHTML=table(['Point','X','Y'],keys.map((key,i)=>['<b class="badge">'+key+'</b> '+names[i],...book.parts[key].map(x=>Number(x.toFixed(4)))]))
 const stations=[0,10,20,25,30,40,50,60,70,75,80,90,100]
 const samples=stations.map(t=>m.at(m.stroke*(t/100)))
 const vals=p=>testKeys.map(k=>f(p[k],measures[k][2]))
 id('targets').innerHTML=table(['Stroke',...compact],samples.map((p,i)=>[stations[i]+'%',...vals(p)]))
 id('pointlist').innerHTML+='<div class="paper"><h3>Readings from the comparison program</h3>'+table(compact,[0,3,4,6,9,12].map(i=>[f(samples[i].travel,2),'','','','','']))+'</div>'
 id('readCard').classList.toggle('empty',!book.readings.length)
 id('groupLabel').textContent=' · '+book.readings.length
 const active=sameInputs()
 id('returnSetup').hidden=active
 id('newGroup').hidden=!book.readings.length
 id('originRead').textContent=active?
  'Use X3 with matching inputs. Add up to 200 readings. Each delta is study minus reading. AS and AR use percentage points.':
  'Inputs have changed. The previous readings are preserved. Restore their setup to inspect them, or save and start a new set.'
 id('readingForm').hidden=!active
 id('readingError').textContent=''
 if(!active){id('readingRows').innerHTML='';return}
 const header=['Input',...compact,'']
 const body=book.readings.map((r,i)=>{
  const {delta}=compare(m,r)
  const row=testKeys.map(k=>k===r.basis?f(r.position,3):r.values[k]==null?'—':
   f(r.values[k],measures[k][2])+'<em>Δ '+(delta[k]>0?'+':'')+f(delta[k],3)+'</em>')
  return [r.basis==='s'?'Shock':'Wheel',...row,`<button data-remove="${i}" aria-label="Remove reading ${i+1}">Remove</button>`]
 })
 id('readingRows').innerHTML=body.length?table(header,body):''
 for(const btn of all('[data-remove]'))btn.onclick=()=>{
  const prev=snapshot()
  book.readings.splice(Number(btn.dataset.remove),1)
  if(!book.readings.length)delete book.source
  remember(prev);worksheet()
 }
}
on('newGroup',()=>{
 const prev=snapshot()
 book.readings=[];delete book.source;remember(prev)
 configureReadings();worksheet()
 notify('New reading set. Design → Undo restores the previous one.')
})
on('returnSetup',()=>{
 if(!book.source)return
 const q=clone(book);q.settings=clone(q.source.settings);q.parts=clone(q.source.parts)
 replace(q)
})
id('readingForm').onsubmit=e=>{
 e.preventDefault()
 if(!m||!sameInputs())return
 try{
  if(book.readings.length>=200)throw new RangeError('This set already has 200 readings.')
  const basis=id('readingBasis').value,values={}
  for(const key of testKeys)if(basis!==key&&id('read-'+key).value!=='')values[key]=Number(id('read-'+key).value)
  let position=id('readingPosition').valueAsNumber
  const limit=basis==='s'?m.stroke:m.total
  if(position>limit&&position<=limit+.005&&position===Number(limit.toFixed(2)))position=limit
  if(position>limit&&position<=limit+.00005&&position===Number(limit.toFixed(4)))position=limit
  const {entry}=compare(m,{basis,position,values})
  const prev=snapshot()
  if(!book.source)book.source=clone(curInputs())
  book.readings.push(entry)
  remember(prev)
  for(const item of all('#readingFields input'))item.value=''
  worksheet()
  id('readingPosition').select()
 }catch(error){id('readingError').textContent=error.message}
}
on('print',()=>window.print())
writeFields()
solve()
configureReadings()
