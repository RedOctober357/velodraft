import {roughLength} from './stockFit'
import {guideFit,outlineSize,stampLabel,fromBlank} from './endStock'
import {toolCheck,savedDie} from './tooling'
import {Bend,Row,Shop,Die,Doc,Scene,Tube,Schedule,V,TubeModel,tubeLabel,profile,GuideOptions,Pattern,Setup,Unit} from './types'
import {fmt,fmtU,delta,compact,compactU,dot,sub,len,pt,perp,xy,unit,mid,clock,along} from './math'
export const wrap=(a:number)=>((a%360)+360)%360
export const ang=(a:number,d=1)=>fmt(wrap(Number(fmt(a,d))),d)
export const plane=(b:Bend)=>wrap(b.roll+(b.angle<0?180:0))
export function namePlane(n:number,stay:boolean){
 return (stay?['Outward','Down','Inward','Up']:['Up','Drive side','Down','Left side'])[Math.round(wrap(n)/90)%4]
}
// Operator facing in the feed direction. The workbench clock at the
// mill uses a different viewpoint, so these cues are specific to the bender.
export function feedPlace(angle:number){
 const q=wrap(angle),i=Math.round(q/90),offset=delta(q-i*90)
 const names=['Up','Right','Down','Left']
 const base=names[i%4]
 if(Math.abs(offset)<.005)return base
 return base+' · '+compact(Math.abs(offset),2)+'° '+names[(i+(offset>0?1:3))%4].toLowerCase()
}
export function turnWords(turn:number,digits=1){
 const amt=Math.abs(delta(turn))
 return amt<.5*10**(-digits)?'Hold':amt>180-.5*10**(-digits)?'Flip 180°':fmt(amt,digits)+'° '+(delta(turn)>0?'CW':'CCW')
}
export function bendOrder(t:Tube){
 return t.mode==='feed'?t.bends:[...t.bends].sort((a,b)=>a.at-b.at)
}
export function dieInfo(shop:Shop,t:Tube,row:Row,m?:TubeModel,run?:Schedule,u:Unit='mm',digits=2){
 const bend=m?.forkDies?{die:m.forkDies[row.index]}:bendOrder(t)[row.index]
 const die=bend?.die&&shop.dies.find(d=>d.id===bend.die)
 const warn=bend?.die&&!die?'Die unavailable here':!die?'':toolCheck(die,t,row,m,run,shop.dieClock,u,digits)
 const use=die&&!warn?die:undefined
 const adjusted=use?row.turn*(1+use.percent/100)+use.comp:row.turn
 const pointer=use?row.mark+use.adjust:row.mark
 const stockTurn=row.i===1?delta(shop.dieClock-row.blankClock):row.roll
 const stripeClock=wrap(shop.dieClock-row.blankClock)
 const test=use?.test
 const review=test?.second&&(row.turn<Math.min(test.first.measured,test.second.measured)-1e-5||row.turn>Math.max(test.first.measured,test.second.measured)+1e-5)?'Outside test angles':''
 return {warn:warn||(adjusted<=0||adjusted>=180||pointer<0||run&&pointer>run.total?'Check compensation':use?.limit&&use.limit<adjusted?'Past scale limit':''),review,die:use,adjusted,pointer,stockTurn,stripeClock,rotation:turnWords(stockTurn)}
}
export const stayEnd=(scene:Scene,id:string)=>{
 const g=scene.doc.design.g
 return id.startsWith('ss')?g.ssMount==='topTube'?'Top tube':'Seat tube':g.yoke&&(!id.endsWith('L')||!g.yokeDs)?'Yoke':g.csDatum==='surface'?'BB shell':'BB axis'
}
export function localViews(m:TubeModel){
 const axis=unit(xy(sub(m.b,m.a))), normal=perp(axis)
 const side=(p:V)=>pt(dot(sub(p,m.a),axis), dot(sub(p,m.a),normal))
 // With A at the left, a true top view puts the drive side at the bottom.
 const plan=(p:V)=>pt(dot(sub(p,m.a),axis),-p.z)
 const sideOutline=m.outlines.map(side)
 const topOutline=m.plan.map(q=>pt(q.x,-q.y))
 const s=m.stations.map(v=>side(v.p)),z=m.stations.map(v=>plan(v.p))
 return {axis,normal,side,plan,sideOutline,topOutline,s,z,run:side(m.b).x}
}
export const atPoint=(p:V,q:V)=>[p.x-q.x,p.y-q.y,p.z-q.z]
export function stayOutline(m:TubeModel,other:TubeModel,project:(v:V)=>V,side=false){
 const pts=other.stations.map(v=>project(v.p))
 const up:V[]=[],down:V[]=[]
 for(let i=0;i<pts.length;i++){
  const p=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)]
  const n=unit(perp(sub(b,a))),r=(side?other.stations[i].h:other.stations[i].w)/2
  up.push(pt(p.x+n.x*r,p.y+n.y*r));down.push(pt(p.x-n.x*r,p.y-n.y*r))
 }
 return up.concat(down.reverse())
}
export const pair=(id:string)=>id.endsWith('L')?id.slice(0,-1):id+'L'
export const lengthWords=(s:Schedule)=>s.fromTips?'longest tip':'joint datum'
export const titleCase=(s:string)=>s.slice(0,1).toUpperCase()+s.slice(1)
export function extension(s:Schedule,u:Unit='mm',digits=2){
 return [s.lead>s.requestedLead+1e-7?s.from+' lead '+fmtU(s.lead,u,digits):'',s.extra>s.requestedExtra+1e-7?s.to+' tail '+fmtU(s.extra,u,digits):''].filter(Boolean).join(' · ')
}
export function extendedEnds(s:Schedule){
 return [s.lead>s.requestedLead+1e-7?s.from:'',s.extra>s.requestedExtra+1e-7?s.to:''].filter(Boolean).join(' + ')
}
export function blankAlert(s:Schedule){
 if(s.error)return s.error
 if(s.provisional)return 'HOLD · End contour unresolved. Planning only. Do not cut to this blank.'
 if(s.placement?.status==='reserve'||s.placement?.status==='overlap')return s.placement.note
 if(s.placement?.status==='move'&&!s.cropWarning)return s.placement.note
 if(s.cropWarning)return 'Blank extends beyond the positioned stock. Check both crops and butt locations.'
 if(s.stockWarning)return 'Usable stock is too short for this blank.'
 return ''
}
export function markDescription(s:Schedule,u:Unit='mm',digits=2){
 return 'From '+s.from+' '+lengthWords(s)+(s.lead>0?' + '+compactU(s.lead,u,digits)+' '+u+' lead':'')+' toward '+s.to
}
export const dieDefault=savedDie



export const sideWord=(id:string)=>id.endsWith('L')?'Left':id==='ss'||id==='cs'||id==='fb'||id==='fc'?'Drive':''
export const crossBridge=(id:string)=>id==='cbr'||id==='sbr'||id==='TD-CBR'||id==='TD-SBR'
export const doubleWord=(id:string)=>id==='fc'?'rear':id==='fcL'||crossBridge(id)?'front':id.startsWith('fb')?'pair':'drive'
export const receive=(id:string)=>/^x[1-8]$/.test(id)?'Extra tube '+id.slice(1):({fs:'Steerer',fb:'Right blade',fbL:'Left blade',forkBoss:'Fork end barrel',hood:'Dropout flange',csL:'Left CS',ssL:'Left SS',tt:'Top tube',dt:'Down tube',st:'Seat tube',ht:'Head tube',bb:'BB shell',cs:'Drive CS',ss:'Drive SS',brace:'Brace'} as Record<string,string>)[id]||id
export const opposite=(end:string)=>end==='A'?'B':'A'
export function tiltWords(s:Setup){
 return Math.abs(s.tilt)<.005?'Level':s.rise?'Free end up':'Free end down'
}
export const angleLabel=(off:boolean)=>off?'off square':'included'
export const angleValue=(s:Setup,off:boolean)=>fmt(Math.abs(off?s.tilt:s.angle),2)+'°'
export const stripeWord=(id:string)=>/^x[1-8]$/.test(id)?'upper (A left, B right)':id.startsWith('fc')?'steerer-up':id.startsWith('fb')?'blade':id==='st'||id==='TD-CT'||id==='TD-ST'?'rear':'upper'
export function cutterSize(mm:number){
 const inch=Math.round(mm/25.4*16),den=inch%8===0?2:inch%4===0?4:inch%2===0?8:16
 const whole=Math.floor(inch/16),top=(inch%16)/(16/den)
 const fraction=top?((whole?whole+' ':'')+top+'/'+den):String(whole)
 return compact(mm,4)+' mm'+(Math.abs(mm-inch/16*25.4)<1e-6?' · '+fraction+'″':'')
}
export const hasCutter=(p:Pattern,s:Setup)=>!p.issue&&(s.holeSaw?.kind==='exact'||s.holeSaw?.kind==='taper'&&!!p.trial?.diameter)
export function sawSize(p:Pattern,s:Setup){
 const a=s.holeSaw
 if(p.issue||!a)return 'Hold'
 if(a.kind==='exact')return cutterSize(a.diameter)
 return p.trial?.diameter?cutterSize(p.trial.diameter):'Profile cut'
}
export function sawRange(s:Setup,u:Unit='mm',digits=2){
 const a=s.holeSaw
 return a?.kind==='taper'?'Min '+fmtU(a.min,u,digits)+' · Max '+fmtU(a.max,u,digits)+' '+u:''
}
export function changedTilt(p:Pattern,s:Setup){
 const t=p.trial
 return !!(t?.diameter&&s.rise!==t.nominalRise&&s.tilt>=.005&&90-t.nominalAngle>=.005)
}
export function filePeaks(a:number){
 const primary=Math.min(a,360-a),both=[clock(primary),clock(360-primary)]
 return both[0]===both[1]?both[0]:both.join(' and ')
}
export function sawNote(p:Pattern,s:Setup,short=false,u:Unit='mm',digits=2){
 if(p.issue||!s.holeSaw)return ''
 if(s.holeSaw.kind==='profile')return 'No matching round saw. Check the finished contour against the part.'
 if(s.holeSaw.kind!=='taper')return ''
 const t=p.trial
 if(!t?.diameter)return (t?.reason||'Use the finished contour.')+' Some handfile cleanup required.'
 const alert=changedTilt(p,s)?'Tilt reverses · '+tiltWords(s).toLowerCase()+'. ':''
 return alert+'Some handfile cleanup required. '+(short?'':'Taper angle and axis adjustment included. ')+
   'About '+fmtU(t.maxFile,u,digits)+' '+u+' along the tube near '+filePeaks(t.fileClock)+'.'
}
export function sawLine(pats:Pattern[]){
 const passes=pats.filter(p=>!p.issue).flatMap(p=>p.setups.map((s,i)=>p.end+(p.setups.length>1?i+1:'')+'  '+sawSize(p,s)))
 if(!passes.length)return ''
 return 'Hole saw   '+passes.join('   /   ')+(pats.some(p=>p.setups.some(s=>s.holeSaw?.kind==='taper'))?'   ·   Some handfile cleanup required.':'')
}
export function receiverOffset(s:Setup,u:Unit='mm',digits=2){
 return Math.abs(s.offset)<.005?'Cutter centered':'Cutter '+fmtU(Math.abs(s.offset),u,digits)+' '+u+' '+(s.offset>0?'toward you':'away from you')
}
// Looking into the cut end, 3 o'clock points toward the operator.
export function faceCue(n:number){
 const u=wrap(n)
 if(u<5||u>355)return 'On top'
 if(Math.abs(u-180)<5)return 'Toward table'
 return u<180?'Toward you':'Away from you'
}
export const clockAt=(a:number)=>clock(a)+'  /  '+ang(a)+'°'
export const tipAngle=(pat:Pattern,s:Setup)=>wrap(s.stripe+(pat.end==='A'?1:-1)*pat.longest)
export const validBlank=(tube:TubeModel,pats:Pattern[])=>!pats.some(p=>p.issue)&&tube.form_ok
export const finishedLength=(tube:TubeModel,pats:Pattern[])=>tube.length-pats.reduce((a,p)=>a+(p.issue?0:p.lo),0)
export function materialToAxis(p:Pattern,s:Setup,reference:'tip'|'joint'='tip',u:Unit='mm',digits=2){
 const displacement=s.along-(reference==='tip'?p.lo:0)
 if(Math.abs(displacement)<.005)return 'Axis at '+(reference==='tip'?'longest tip':'joint datum')
 return 'Axis '+fmtU(Math.abs(displacement),u,digits)+' '+u+' '+(displacement<0?'outside':'inside')+' '+(reference==='tip'?'tip':'datum')
}
export const wrapMark=(id:string,paired=false)=>id.startsWith('fb')?paired?'JIG PAIR':'JIG SINGLE':
 paired?'DOUBLE · '+doubleWord(id).toUpperCase():'SINGLE  ·  '+stripeWord(id).toUpperCase()
export const bladeRib=(end:string)=>'Hold '+end+' nearest you, single on top. Pair on your '+(end==='A'?'right.':'left.')
export function ribCheck(p:Pattern){
 if(p.id.startsWith('fb'))return bladeRib(p.end)
 return 'Single stripe on '+stripeWord(p.id)+' face. Double stripe toward '+doubleWord(p.id)+'.'
}
export function reversal(p:Pattern,q:Pattern){
 const s=p.setups.at(-1)!,t=q.setups[0]
 // End-for-end about vertical reverses the old end clock. Turning the
 // spindle-facing end clockwise then adds the new stripe setting.
 return delta(t.stripe+s.stripe)
}
export function swapInstruction(pats:Pattern[],bent=false){
 if(pats.some(p=>p.issue))return 'HOLD · Resolve the flagged end before cutting. Read the rim map with the single stripe up.'
 if(pats.some(p=>p.setups.some(s=>!hasCutter(p,s))))return 'Profile cut. Identify both ends and match the installed marks to the finished contour. Check each setup separately.'
 if(bent)return 'Bent tube. Mark both ends as installed. Align the straight section next to the cut with the vise.'
 if(pats.length!==2)return 'View from the cut end toward the free stock. Match both marks to the clock before clamping.'
 const [a,b]=pats,r=reversal(a,b)
 return (a.setups.length>1?'Finish '+(a.setups.length===2?'both':'all '+a.setups.length)+' cuts at '+a.end+'. ':'')+'Turn end for end about a vertical axis. '+(Math.abs(r)<.05?(Math.abs(delta(a.setups.at(-1)!.stripe))<.05?'Keep the single stripe up. No extra roll.':'No extra roll.'):'At '+b.end+', roll '+turnWords(r)+' looking into '+b.end+'.')+' Verify both marks at '+b.end+'.'
}
export const passCode=(p:Pattern,n:number)=>p.end+(p.setups.length>1?String(n+1):'')
export const passReceiver=(p:Pattern,n:number)=>receive(p.setups[n].receiver)+(n?' relief':'')
export function passName(p:Pattern,n:number){
 return (p.setups.length>1?String(n+1)+'  ·  ':'')+passReceiver(p,n)
}
export type CutView={tube:TubeModel,pats:Pattern[],selected:Pattern}
export function cutView(scene:Scene,all:Pattern[],id:string,end:string):CutView|undefined{
 const pats=all.filter(p=>p.id===id).sort((a,b)=>a.end.localeCompare(b.end))
 const selected=pats.find(p=>p.end===end)||pats[0]
 const tube=scene.s.tubes[id]
 return selected&&tube?{tube,pats,selected}:undefined
}


export function guideNote(doc:Doc,p:Pattern,opt:GuideOptions,sc?:Schedule){
 const fit=guideFit(p,opt),edge=fromBlank(sc,p.end,fit.size)
 return [doc.name+' · '+tubeLabel[p.id]+' · '+p.end+' to '+receive(p.into),
   opt.ring?'':sawLine([p]),
   opt.ring?'':p.setups.map(s=>sawRange(s)).filter(Boolean).join(' / '),
   'Dimensions in mm. Put the flat back on the print bed. Keep original scale.',
   'Nominal joint '+compact(p.height)+' x '+compact(p.breadth)+', radial clearance '+compact(opt.clearance,3)+', wall '+compact(opt.wall)+'.',
   stampLabel(p,opt)?'Raised ID '+p.guideId+'. Read with the flat back on the left and the rim on the right.':opt.ring?'':'Short grip. Label this guide by hand before separating the parts.',
   p.id.startsWith('fb')?'Align ribs with the jig marks. '+bladeRib(p.end):'One lengthwise rib = '+stripeWord(p.id)+' stripe. Two ribs = '+doubleWord(p.id)+' stripe.',
   opt.ring?'Fit ring only. Check on an offcut of actual tube.':'End A has one base band. End B has two. The shaped rim faces the joint.',
   opt.ring?'':`Put the flat back ${fmt(Math.abs(fit.back),2)} mm ${fit.back<0?'beyond the joint':'into stock from the joint datum'} (${fmt(fit.size,2)} mm behind the longest tip).`,
   opt.ring||!sc||edge===null?'':`On the ${fmt(roughLength(sc),2)} mm planned blank, mark the flat back ${fmt(edge,2)} mm from the ${p.end} blank edge.`,
   !opt.ring?'At flat back · stock '+outlineSize(fit.at)+' mm · bore '+outlineSize(fit.at,opt.clearance)+' mm. Verify at this station.':'',
   fit.varies?(opt.ring?'Ring checks nominal section only. The stock varies.':'Tapered guide. Measure stations along the tube axis. Use a scrap test.'):'',
   p.approximation&&!opt.ring?'Changing oval. The guide follows both radii. The flat wrap is approximate.':'',
   opt.split?'Align the two halves and secure together away from the trace.':'',
   opt.ring?'':'Trace the thin inside edge, remove the guide and test on scrap. Do not use it for cutting, clamping or welding.'
 ].filter(Boolean).join('\r\n')
}
