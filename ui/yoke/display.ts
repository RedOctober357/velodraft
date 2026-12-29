import {RGB,Shell} from '../scene/model'
import {revolved} from '../scene/parts'
import {cos,sin} from '../math'
import {posedChunk} from './placement'
import {type Finding,type Sweep,type Reading,place} from './sweep'

const body='#227d75',other='#8696a6',target='#6886bd'
export function display(r:Sweep,f:Finding,a:Reading,host=false){
 const pose=a.pose
 const parts=r.geometry.pieces.flatMap(p=>p.parts.map(part=>{
    return {...posedChunk(part,pose),ink:RGB(p===f.piece?body:host?'#3d8eab':other)}
 }))
 const shell=new Shell(),b=f.band,axis=place(a.axis,pose)
 if(b.kind==='tire'){
    const c=(b.high+b.low)/2,R=(b.high-b.low)/2
    revolved(shell,axis,Array.from({length:56},(_,i)=>[c+R*cos(i*360/56),-R*sin(i*360/56)]),target,undefined,256)
 }else{
    const outline=b.outline?.length?b.outline:[[b.low,b.face],[b.high,b.face]]
    // Draw a thin skin at the inside face, extended over the witness only
    // when it lies on an end wall of the keep-out.
    const end=Math.max(...outline.map(p=>p[1]),a.target.z*b.side)+(b.kind==='ring'?2.6:6)
    const rim:[number,number][]=[...outline.map(([r,z]):[number,number]=>[r,z*b.side]),[b.high,end*b.side],[b.low,end*b.side]]
    revolved(shell,axis,b.side>0?rim.reverse():rim,target,undefined,150)
 }
 return [...parts,...shell.parts()]
}
