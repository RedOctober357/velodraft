import {compact,dist,dot,len,perp,pt,sub,unit,xy} from '../math'
import {Bar,Layout,Pair,Report} from './model'
import type {V,Formed} from '../types'

export type Barrel={diameter:number,width:number,center?:number|null}
export type TubeEnd={shift:number,target?:Barrel|null}
export type Control={at:number,rise:number,outward:number,radius:number,die?:string}
export type Stock={lead?:number,tail?:number,dieClock?:number,material?:string,spec?:string,od?:number|null,wall?:number|null,density?:number|null,start:TubeEnd,finish:TubeEnd,bends:Control[]}
export type PairSpec={drive:Stock,left?:Stock|null}
export type Target={code:string,joint:string,side:1|-1,diameter:number,low:number,high:number}
export type Contact={
 diameter:number,width:number,center:number,tip:number,root:number,axisTrim:number,
 inner:number,outer:number,innerRoom:number,outerRoom:number,beforeBend:number,wrap?:Pair[]
}
export type EndCut={joint:string,pivot:V,straight:number,direction:V,single:V,double:V,included:number,tilt:number,rise:boolean,
 singleClock:number,doubleClock:number,contact:Contact|null,holds:string[]}
export type Corner={geometry:Formed,straight:number,plane:number,ordinal:number,feed:number,mark:number,endMark:number,stockTurn:number,stripeClock:number,die:string}
export type Node={run:number,point:V}
export type Arm={
 code:string,side:'Drive'|'Non-drive',shared:boolean,od:number,wall:number,density:number,
 material:string,spec?:string,dieClock:number,lead:number,tail:number,blank:number|null,roughCut:number|null,remaining:number|null,
 projected:number,chord:number,developed:number|null,centerTrim:number|null,tipSpan:number|null,
 rootSpan:number|null,grams:number|null,path:Node[],controls:V[],bends:Corner[],cuts:[EndCut,EndCut],
 holds:string[],missing:string[],issues:string[],wrapReady:boolean
}

export const armCodes=(layout:Layout)=>layout==='direct'?['AR','RF','AF']:layout==='twin'?['AB','BC','BR','CR']:
  layout==='floating'?['AB','BC','AE']:layout==='six'?['AB','BC','JH']:['AB','BC']
export const stockFor=(p:PairSpec,side:Arm['side'])=>side==='Drive'||!p.left?p.drive:p.left
export const sideSign=(side:Arm['side'])=>side==='Drive'?1:-1
export const armTitle=(r:Report,id:string)=>r.hardware.bars.find(q=>q.code===id)?.part??id
export const mm=(n:number|null,places=2)=>n==null?'—':compact(Math.abs(n)<.5*10**(-places)?0:n,places)+' mm'
export const deg=(n:number)=>compact(Math.abs(n),2)+'°'
export const roll=(angle:number)=>Math.abs(angle)<.005?'None':deg(angle)+(angle>0?' CW':' CCW')
export const riseText=(c:EndCut)=>c.tilt<.005?'Level straight':c.rise?'Straight rises right':'Straight drops right'
export const armState=(m:Arm)=>m.holds.length?'Hold':m.wrapReady?'Mock-up':'Layout'
export const pairName=(m:Arm)=>m.code+' · '+m.side
export const joinName=(m:Arm,i:0|1)=>(i===0?'Start':'Finish')+' · '+m.code[i]
export const armAxes=(m:Arm)=>{
 const a=m.cuts[0].pivot,b=m.cuts[1].pivot
 const axis=unit(xy(sub(b,a))),cross=perp(axis)
 // View the arm with its first pivot on the left and drive toward the
 // observer. The lower plot uses outward distance on each actual hand.
 return (v:V)=>pt(dot(sub(v,a),axis),dot(sub(v,a),cross),sideSign(m.side)*v.z)
}
export const armStatus=(m:Arm)=>m.holds[0]??(m.missing.length?'Measure the target at '+m.missing.join(' and ')+'.':'Nominal fit · verify the assembly.')

// Keep one smooth centerline per tube in every 2D view.
export type Run=Bar&{chain:V[],runs:number[]}
export function tubeRuns(bars:Bar[]){
 const rows:Run[]=[]
 for(const b of bars){
   const prior=rows.at(-1)
   if(b.class==='tube'&&prior?.class==='tube'&&prior.side===b.side&&prior.code===b.code&&prior.radius===b.radius&&dist(prior.end,b.start)<.00001){
      prior.end=b.end
      prior.length+=b.length
      prior.chain.push(b.end)
      prior.runs.push(prior.length)
   }else rows.push({...b,chain:[b.start,b.end],runs:[0,b.length]})
 }
 return rows
}

// Parallel projected edges with a miter-limited join. Vertical paths are
// projected circles. Never connect the end of one hand to the next.
export function borders(pts:V[],rad:number){
 const p=pts.map(xy).filter((v,i,s)=>!i||dist(v,s[i-1])>.00001)
 if(p.length<2)return []
 const edges=p.slice(1).map((n,i)=>perp(unit(sub(n,p[i]))))
 return [-1,1].map(sign=>p.map((v,i)=>{
   const a=edges[Math.max(0,i-1)],b=edges[Math.min(i,edges.length-1)]
   const n=pt(a.x+b.x,a.y+b.y),d=sign*rad/Math.max(.5,1+dot(a,b))
   return len(n)<1e-6?v:pt(v.x+d*n.x,v.y+d*n.y)
 }))
}
export function visibleRim(targets:Target[]|undefined,id:string,base:number){
 const faces=targets?.filter(t=>t.joint===id&&t.side>0)
 return Math.max(base,...(faces??[]).map(t=>t.diameter/2))
}

export const pathKey=(m:Arm)=>m.code+(m.side==='Drive'?'-D':'-N')
export const defaultStock=():Stock=>({start:{shift:0},finish:{shift:0},bends:[]})
export function initialArms(r:Report,code:string,radius:number,die?:string):PairSpec{
 const side=(hand:Arm['side']):Stock=>{
    const s=defaultStock(),pieces=r.hardware.bars.filter(b=>b.code===code&&b.side===hand)
    if(pieces.length===2){
      const [a,b]=pieces,total=dist(xy(a.start),xy(b.end)),at=dist(xy(a.start),xy(a.end))/total
      const outward=sideSign(hand)*(a.end.z-(a.start.z+(b.end.z-a.start.z)*at))
      if(at>.0001&&at<.9999)s.bends.push({at:Math.round(at*1e6)/1e4,rise:0,outward:Math.round(outward*1e6)/1e6,radius,die})
    }
    return s
 }
 const drive=side('Drive'),other=side('Non-drive')
 return {drive,left:JSON.stringify(drive)===JSON.stringify(other)?null:other}
}
