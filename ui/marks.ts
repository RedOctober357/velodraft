import {Scene,V,Mark,Prefs,Overlay,extraKeys,extraName} from './types'
import {add,sub,mul,unit,perp,vec,pt,dist,mid,off,angle,fmtU,compact,delta,clamp,len,xy,fmt,rot} from './math'
export const pointNames:Record<string,string>={
 ...Object.fromEntries(extraKeys.flatMap(id=>['A','B'].map(letter=>[id+letter,extraName(id)+' / '+letter]))),
 bb:'Bottom bracket',rear:'Rear axle',front:'Front axle',htTop:'Head tube top',htBottom:'Head tube bottom',stTop:'Seat tube top',seatOrigin:'Seat origin',
 ttA:'Top tube / seat',ttB:'Top tube / head',dtA:'Down tube / BB',dtB:'Down tube / head',
 csA:'Chainstay / dropout',csB:'Chainstay / BB',ssA:'Seatstay / dropout',ssB:'Seatstay / seat',
 bar:'Bar clamp',saddle:'Saddle',post:'Post top',hands:'Grip center',pedal:'Pedal spindle',crown:'Crown race',steerTop:'Steerer top',stand:'Standover',
 postLimit:'Post limit',postEnd:'Post end',clamp:'Rail clamp',trail:'Steering intercept',contact:'Front contact',
 bridgeSS:'Seatstay bridge',bridgeCS:'Chainstay bridge',braceA:'Brace at seat tube',braceB:'Brace at down tube'
}
export const toolNames:Record<string,string>={length:'Aligned',h:'Horizontal',v:'Vertical',angle:'Angle',line:'Line',circle:'Circle',note:'Note'}
export const anchors=(s:Scene)=>Object.keys(pointNames).filter(n=>s.s.p[n]&&(!n.startsWith('brace')||s.doc.design.g.brace)&&(n!=='bridgeSS'||s.doc.design.g.enableSSBridge)&&(n!=='bridgeCS'||s.doc.design.g.enableCSBridge))
export function resolved(scene:Scene,q:Mark,k:'a'|'b'|'c'){
 const link=q[k==='a'?'pa':k==='b'?'pb':'pc']
 return xy(link&&scene.s.p[link]||q[k]||pt(0,0))
}
export function markData(scene:Scene,q:Mark){
 const a=resolved(scene,q,'a'),b=resolved(scene,q,'b'),c=resolved(scene,q,'c')
 const ab=sub(b,a),length=dist(a,b),r=Math.abs(q.offset)||42
 const bearing=angle(sub(a,b)),sweep=delta(angle(sub(c,b))-bearing)
 const angleAt=(position:number,radius=r)=>add(b,vec(bearing+position*sweep,radius))
 const measure=q.kind==='angle'?Math.abs(sweep):q.kind==='h'?Math.abs(ab.x):q.kind==='v'?Math.abs(ab.y):q.kind==='circle'?length*2:length
 const perpOffset=mul(perp(unit(ab)),q.offset)
 const d=q.kind==='h'?off(a,0,q.offset):q.kind==='v'?off(a,q.offset,0):add(a,perpOffset)
 const e=q.kind==='h'?pt(b.x,d.y):q.kind==='v'?pt(d.x,b.y):add(b,perpOffset)
 const arc=Array.from({length:36},(_,i)=>angleAt(i/35))
 return {a,b,c,d,e,measure,angleAt,arc,length,ab,r,sweep,bearing}
}
export const markLabel=(q:Mark,n:number,prefs:Pick<Prefs,'unit'|'digits'>)=>q.text||(q.kind==='angle'?fmt(n,prefs.digits)+'°':(q.kind==='circle'?'Ø':'')+fmtU(n,prefs.unit,prefs.digits))
export const alignImage=(overlay:Overlay,a:V,b:V,targetA:V,targetB:V)=>{
 // A and B are normalized fractions of an unrotated image, Y down.
 const deltaA=pt((a.x-.5)*overlay.width,(.5-a.y)*overlay.height)
 const deltaB=pt((b.x-.5)*overlay.width,(.5-b.y)*overlay.height)
 const ratio=dist(targetA,targetB)/Math.max(.001,dist(deltaA,deltaB))
 const turn=delta(angle(sub(targetB,targetA))-angle(sub(deltaB,deltaA)))
 const origin=sub(targetA,rot(mul(deltaA,ratio),turn))
 return {...overlay,width:overlay.width*ratio,height:overlay.height*ratio,angle:turn,x:origin.x,y:origin.y}
}
