import type {V} from '../types'
import {add,sub,mul,perp,pt,unit,dist} from '../math'
import type {Zipper} from '../bagModel'
// A is the closed pull location. Keep its lifted tab clear of the end stop.
export function run(z:Zipper){
 const a=pt(...z.a),b=pt(...z.b),d=dist(a,b)
 const u=d>0?unit(sub(b,a)):pt(1,0)
 const slider=add(a,mul(u,Math.min(d*.15,4)))
 const end=add(slider,mul(add(u,perp(u)),Math.min(d*.35,7)))
 return {a,b,slider,end}
}
