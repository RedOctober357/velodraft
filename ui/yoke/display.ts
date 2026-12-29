import {RGB,Shell} from '../scene/model'
import {revolved} from '../scene/parts'
import {cos,sin,O} from '../math'
import {type Finding,type Sweep,type Reading,place} from './sweep'

const body='#227d75',other='#8696a6',target='#6886bd'
export function display(r:Sweep,f:Finding,a:Reading){
 const pose=a.pose
 const parts=r.geometry.pieces.flatMap(p=>p.parts.map(part=>{
    // Viewer reserves Chunk.shift for exploded assemblies. Bake the full
    // pose into positions and rotate normals without translation.
    const offset=place(part.shift,pose)
    const moving=pose.turn!==0||offset.x!==0||offset.y!==0||offset.z!==0
    let data=part.data
    if(moving){
       data=data.slice()
       const c=cos(pose.turn),s=sin(pose.turn)
       // Rotate both smooth surface normals and positions about the Z axis.
       for(let i=0;i<data.length;i+=3){
          const x=data[i],y=data[i+1]
          data[i]=c*x-s*y;data[i+1]=s*x+c*y
          if(i%6===0){data[i]+=offset.x;data[i+1]+=offset.y;data[i+2]+=offset.z}
       }
    }
    return {...part,data,shift:O,ink:RGB(p===f.piece?body:other)}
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
