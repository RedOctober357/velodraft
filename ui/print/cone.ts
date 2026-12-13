// A straight, round taper unrolls to a sector. At the middle generator
// (halfway around the tube), x follows the slant and y is zero. The stable
// half-angle form avoids subtracting two large apex radii on shallow tapers.
import {Pattern,shopName} from '../types'
import {pt,fmt,off,mid} from '../math'
import {Sheet,C} from './draft'
import {receive,stripeWord,doubleWord} from '../shop'

export function sector(r0:number,k:number,d:number,fraction:number){
 const slant=Math.hypot(1,k),theta=(fraction-.5)*2*Math.PI
 if(!k)return pt(d,r0*theta)
 const a=k*theta/slant
 const apex=(r0+k*d)*slant/k
 return pt(d*slant-2*apex*Math.sin(a/2)**2,apex*Math.sin(a))
}
export function conePanel(p:Pattern,land=37,name=''){
 const r=p.height/2,back=p.hi+land,sign=p.end==='A'?1:-1
 if(r+p.cone*back<=0)throw Error('The requested back edge reaches the end of the taper.')
 const rim=p.points.map(([u,d])=>sector(r,p.cone,d,u/p.width))
 const rear=p.points.map(([u])=>sector(r,p.cone,back,u/p.width))
 const points=[...rim,...rear],x0=Math.min(...points.map(a=>a.x)),x1=Math.max(...points.map(a=>a.x))
 const y0=Math.min(...points.map(a=>a.y)),y1=Math.max(...points.map(a=>a.y))
 const w=x1-x0,h=y1-y0
 const q=new Sheet(w,h+36,'Tapered wrap '+p.end)
 const screen=(a:{x:number,y:number})=>pt(sign===1?a.x-x0:x1-a.x,13+a.y-y0)
 const cut=rim.map(screen),b=rear.map(screen),n=cut.length-1
 const proj=(axial:number,i:number)=>screen(sector(r,p.cone,axial,i))
 const on=(u:number)=>proj(back-land/2,u)
 const word=(u:number,below:number,label:string,c:string,sz=2.8)=>{
    const a=on(u)
    q.text(a.x,a.y+below,label,sz,c,'bold','middle',land-4)
 }
 q.layer='KEEP'
 q.lines([...cut,...b.slice().reverse()],.22,C.dark,[],true,C.sheet)
 const edge=proj(back-land+1,1),end=proj(back-1,1)
 q.lines([edge,off(edge,0,7),off(end,0,7),end],.2,C.ink,[],false,C.pale)
 q.layer='REFERENCE'
 q.lines([cut[0],b[0]],.34,C.blue)
 q.lines([cut[n],b[n]],.33,C.blue,[3,1])
 for(const dy of [-.55,.55])q.lines([off(cut[n/4],0,dy),off(b[n/4],0,dy)],.29,C.orange)
 q.lines([cut[n*3/4],b[n*3/4]],.17,C.muted,[2,1.4])
 q.lines(b,.28,C.ink)
 q.layer='CUT'
 q.lines(cut,.33,C.black)
 for(let i=1;i<cut.length;i++)if(p.source[i])q.lines([cut[i-1],cut[i]],.4,C.orange)
 q.layer='NOTES'
 q.text(w/2,5.1,p.end+'  /  '+receive(p.into).toUpperCase(),3,C.ink,'bold','middle',w-2)
 word(0,-2.2,'SINGLE  ·  '+stripeWord(p.id).toUpperCase(),C.blue,2.47)
 word(.25,-2.2,'DOUBLE  ·  '+doubleWord(p.id).toUpperCase(),C.orange,2.53)
 if(h>65)word(.5,-5,name||shopName(p.id),C.muted,2.55)
 word(.5,1,p.end+'   /   KEEP',C.ink,3.9)
 if(h>58)word(.5,7,'TAPERED',C.blue,2.7)
 word(1,4.7,'TAPE  /  '+p.end,C.blue,2.6)
 q.text(w/2,h+25,'Back OD  '+fmt(2*(r+p.cone*back),2)+' mm',2.87,C.navy,'bold','middle',w-1)
 q.text(w/2,h+30,'Back from tip  '+fmt(back-p.lo,2)+' mm',2.7,C.ink,'plain','middle',w-1)
 return q
}

