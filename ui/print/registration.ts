import {Development,MarkPoint,referenceNames} from '../fullWrap'
import {clock,cos,sin,pt,fmt} from '../math'
import {Sheet,C} from './draft'

// Draw the tube looking inward at each end. Up is held fixed in the
// reference (single stripe) orientation, before tilting it at the mill.
export function registration(d:Development,mark?:MarkPoint){
 const q=new Sheet(192,45,'Stripe and seam positions')
 const names=referenceNames(d.id),mx=q.w/2
 const dark=mark?.name.startsWith('M')?'#7947A9':C.green
 const r=12.55,y=22.9
 for(const back of [false,true]){
    const x=back?q.w-27:27,sign=back?-1:1,key=back?'B':'A'
    const at=(cw:number,radius:number)=>pt(x+sign*radius*sin(cw),y-radius*cos(cw))
    q.text(x,4,'LOOK INTO '+key+'   /   '+(back?d.finish:d.start).name.toUpperCase(),3.22,C.ink,'bold','middle',53)
    q.circle(x,y,r,.39,C.navy,C.sheet)
    q.circle(x,y,r-1.9,.25,C.line,C.paper)
    for(let i=0;i<12;i++)q.lines([at(30*i,r-1),at(30*i,r)],.2,C.muted)
    q.line(x,y-r-3.4,x,y-r+1.9,.85,C.blue)
    for(const dv of [-.8,.8])q.line(x+sign*(r-1.9),y+dv,x+sign*(r+3.2),y+dv,.56,C.orange)
    const ray=mark?.cw??d.seam
    const target=at(ray,r-3.5),indicator=mark?dark:C.navy
    q.lines([pt(x,y),target],.56,indicator)
    q.circle(target.x,target.y,1.05,.32,indicator,C.paper)
    q.circle(x,y,.72,.29,indicator,C.paper)
    const lead=at(d.seam,r+1.05)
    q.lines([at(d.seam-5,r+3.9),lead,at(d.seam+5,r+3.9)],.23,C.black,[],true,C.black)
    q.text(x,42.3,(mark?mark.name:'Seam')+'   '+clock(sign*ray)+'   /   '+fmt((sign*ray+360)%360,1)+'°',3.17,indicator,'mono','middle',52)
 }
 q.line(55,2,55,43,.21,C.soft);q.line(q.w-55,2,q.w-55,43,.21,C.soft)
 q.text(mx,5.3,mark?mark.name+'   /   '+mark.type.toUpperCase():'MATCH THE TWO ENDS',3.72,mark?dark:C.ink,'bold','middle',76)
 q.text(mx,12.8,'Single  /  '+names[0]+' at 12',3.3,C.blue,'bold','middle')
 q.text(mx,19,'Double  /  '+names[1]+' at 3 from A, 9 from B',3.15,C.orange,'bold','middle',76)
 q.text(mx,25.2,'Seam  /  '+clock(d.seam)+' from A,  '+clock(-d.seam)+' from B',3.1,C.ink,'bold','middle',76)
 q.text(mx,32.1,'Keep the single stripe up. Look in from the other end.',3.05,C.navy,'plain','middle',76)
 q.text(mx,38.1,'Use the mill sheet for spindle setup.',3.05,C.muted,'plain','middle',76)
 return q
}
