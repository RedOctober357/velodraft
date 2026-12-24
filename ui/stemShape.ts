import {G,V} from './types'
import {add,mul,perp,sub,unit,dist} from './math'

// Shared cross sections for the illustration and turned 3D view.
// Cosmetic envelope. Only the bar and steerer datums are fit coordinates.
export function stemShape(p:Record<string,V>,g:G){
 const start=p.stemBase,bar=p.bar,forward=unit(sub(bar,start)),up=perp(forward),length=dist(start,bar)
 const high=g.stemAngle>0,collar=Math.min(32,g.collarDia/2)
 const at=(x:number,y:number)=>add(start,add(mul(forward,x),mul(up,y)))
 const stations=[
  [0,-1,Math.min(16,g.collar*.38),collar*.84],
  [.18,high?-2.6:-.6,16.2,19],
  [.42,high?-3.5:0,high?14.4:13.2,17.2],
  [.68,high?-2.2:.6,14.7,16.6],
  [.86,-.3,17.1,18.5],
  [.97,0,18,g.stemFace*.49]
 ].map(([t,y,h,w])=>({center:at(t*length,y),h,w}))
 return {forward,up,stations,at}
}
