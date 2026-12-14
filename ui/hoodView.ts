// Orthographic ray against the designated, finite outer radius. A pick
// cannot pass through the near wall to land on a hidden, back-facing arc.
import type {HoodReport,V} from './types'
import {dot,delta,angle,pt,vec,add,mul,sub,xy} from './math'
import type {Goal} from './hardwareFit'
export function surfacePoint(h:HoodReport,theta:number,z:number){
 const v=vec(h.axis+theta,h.spec.od/2)
 return pt(h.center.x+v.x,h.center.y+v.y,h.spec.id.endsWith('L')?-z:z)
}
export function onHood(h:HoodReport,origin:V,toward:V):Goal|undefined{
 const {spec}=h
 const axis=xy(toward),p=xy(sub(origin,h.center))
 const a=dot(axis,axis),b=dot(axis,p),c=dot(p,p)-(spec.od/2)**2
 const disc=b*b-a*c
 if(a<1e-6||disc<1e-9)return
 const q=add(origin,mul(toward,(Math.sqrt(disc)-b)/a))
 const theta=delta(angle(sub(q,h.center))-h.axis-spec.clock)
 const z=spec.id.endsWith('L')?-q.z:q.z
 if(z<h.from-1e-6||z>h.to+1e-6||Math.abs(theta)>spec.arc/2+1e-6)return
 return {id:spec.id,angle:theta+spec.clock,out:z-h.from+spec.inner}
}
