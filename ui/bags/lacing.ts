import {add,cos,mul,sin,sub,unit} from '../math'
import {cross} from '../scene/model'
import type {Tie} from './mounts'

// The back half of the support, sampled in its actual normal plane.
export function wrapArc(t:Tie,across=unit(cross(t.axis,t.normal))){
 return Array.from({length:13},(_,k)=>sub(t.hub,add(
    mul(across,(t.span/2+1)*cos(15*k)),mul(t.normal,(t.radius+1)*sin(15*k)))))
}

// Trace one continuous run from eyelet to eyelet. Take the cord to
// either shoulder before wrapping the host so it stays outside the tube.
// Never join two rows, two fork sides, or an unresolved station.
export function laceRoute(t:Tie,next?:Tie){
 const link=next&&next.row===t.row&&next.side===t.side&&next.number===t.number+1
 const arc=wrapArc(t),lift=mul(t.normal,t.radius)
 return [t.at,add(arc[0],lift),...arc,add(arc[arc.length-1],lift),link?next.at:t.at]
}
