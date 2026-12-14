import type {Scene, V, Shop, ForkJig, TubeModel, ForkBuild} from '../types'
import {pt,off,sub,add,dot,mul,sin,cos,vec,mid,fmt,compact,len,unit,perp,polar,times} from '../math'
import {C,Sheet} from '../print/draft'

export const kindNames:Record<ForkBuild['kind'],string>={unicrown:'Unicrown',segmented:'Segmented',socket:'Socket crown'}
export const forkZero:ForkJig={system:'cobra',reference:'axial',lengthZero:0,offsetZero:0,checked:false}
export function readings(scene:Scene,shop:Shop){
 const j=shop.forkJig||forkZero,{g}=scene.doc.design,{m}=scene.s
 const target=j.reference==='direct'?m.forkAC:m.forkAxial
 return {j,target,name:j.system==='cobra'?'Cobra Creator':'Custom jig',length:j.checked?target+j.lengthZero:null,offset:j.checked?g.rake+j.offsetZero:null}
}
type Projection=(v:V)=>V
export function forkAxes(scene:Scene){
 const {g}=scene.doc.design,{crown}=scene.s.p
 const down=vec(-g.headAngle),forward=vec(90-g.headAngle)
 const coords=(p:V)=>{const r=sub(p,crown);return pt(dot(r,forward),dot(r,down),p.z)}
 return {coords,side:((p:V)=>{const v=coords(p);return pt(v.x,v.y)}) as Projection,front:((p:V)=>pt(-p.z,coords(p).y)) as Projection,down,forward}
}
const cross=(p:V,q:V)=>pt(p.y*q.z-p.z*q.y,p.z*q.x-p.x*q.z,p.x*q.y-p.y*q.x)
export function forkMarks(scene:Scene,id:string,dir:V){
 const {down,forward}=forkAxes(scene)
 const single=id.startsWith('fc')?unit(sub(mul(down,-1),mul(dir,-dot(dir,down)))):len(perp(dir))<1e-7?mul(forward,-1):unit(perp(dir))
 return {single,double:cross(dir,single)}
}
// Project the support of the actual section in the direction normal to
// each projected tangent. H and W stay distinct on tapered and oval blades.
export function envelope(scene:Scene,t:TubeModel,project:Projection){
 const a:V[]=[],b:V[]=[],st=t.stations
 const origin=project(pt(0,0))
 const vector=(v:V)=>sub(project(v),origin)
 st.forEach((s,i)=>{
   const d=unit(sub(st[Math.min(i+1,st.length-1)].p,st[Math.max(i-1,0)].p))
   const n=unit(perp(vector(d)))
   const m=forkMarks(scene,t.id,d)
   const x=dot(n,vector(m.single)),y=dot(n,vector(m.double))
   const h=s.flatH||0,w=s.flatW||0
   const r=Math.abs(x)*h+Math.abs(y)*w+Math.hypot((s.h/2-h)*x,(s.w/2-w)*y)
   const center=project(s.p)
   a.push(add(center,mul(n,r)));b.push(add(center,mul(n,-r)))
 })
 return a.concat(b.reverse())
}
export type ForkView='front'|'side'
export type Focus='assembly'|'crown'|'tip'
export function forkBounds(scene:Scene,view:ForkView,focus:Focus='assembly'){
 const {g}=scene.doc.design,{m,tubes}=scene.s,f=scene.doc.design.forkBuild!,front=view==='front'
 const project=forkAxes(scene)[view]
 const stations=Object.keys(tubes).filter(id=>id.startsWith('f')).flatMap(id=>tubes[id].stations)
 const low=focus==='crown'?-Math.min(m.steererAboveRace,38):focus==='tip'?Math.max(-m.steererAboveRace,m.forkAxial-Math.max(f.lower?f.bendHeight+m.forkEndRise+35:120,m.forkEndRise+45)):-m.steererAboveRace-7
 const high=focus==='crown'?Math.max(f.tail+25,f.joint+f.drop+f.radius*1.7+12,m.forkAxial-g.frontDia/2+g.frontTire*.75<185?m.forkAxial-g.frontDia/2+g.frontTire*.75:0):m.forkAxial+(f.dropout==='barrel'?f.bossDiameter/2:16)+5
 const w=front?g.frontHub/2+(f.dropout==='barrel'?f.bossWidth:15):Math.abs(g.rake)+17
 let minX=front?-w:-Math.max(22,Math.abs(g.rake)*.15),maxX=w
 for(const s of stations){
   const p=project(s.p),r=Math.hypot(s.h,s.w)/2
   if(p.y+r<low||p.y-r>high)continue
   minX=Math.min(minX,p.x-r);maxX=Math.max(maxX,p.x+r)
 }
 return {low,high,minX,maxX}
}
function flag(q:Sheet,p:V,value:string,tone:string,side:number,space:number,sz:number,dy=0){
 const x=p.x+side*space
 q.lines([p,off(p,side*3,dy),pt(x,p.y+dy)],.21,tone)
 q.circle(p.x,p.y,.65,0,'',tone)
 q.text(x+side*1.2,p.y+dy+sz*.31,value,sz,tone,'bold',side<0?'end':'start',side>0?q.w-x-1:x-1)
}
const bladeColor='#FCE2D2',crownColor='#FFEADA'
type ViewOptions={focus?:Focus,tire?:boolean,dimensions?:boolean,scale?:number,wide?:boolean,ink?:boolean}
export function forkView(scene:Scene,view:ForkView,w:number,h:number,opts:ViewOptions={}){
 const {focus='assembly',dimensions=true,tire=true,scale,wide=false,ink=false}=opts
 const {g,forkBuild:cfg}=scene.doc.design,f=cfg!,{m,p,tubes}=scene.s
 const front=view==='front',full=scale===1
 const name=front?'From the front':'From the drive side'
 const q=new Sheet(w,h,name)
 const {low,high,minX,maxX}=forkBounds(scene,view,focus)
 const k=scale||Math.min((w-(wide?42:22))/(maxX-minX),(h-24)/(high-low))
 const center=pt(w/2-(minX+maxX)*k/2,h/2-(low+high)*k/2)
 const mm=(x:number,y:number)=>off(center,x*k,y*k)
 const map=forkAxes(scene)[view],proj=(p:V)=>add(center,mul(map(p),k))
 const atAxle=proj(p.front),a=m.forkAxial,r=g.frontDia/2
 const col=ink?C.ink:'#A94417',axis=ink?C.muted:'#6284B0'
 const text=wide?3.55:2.82,weight=full?.28:wide?.4:.27
 const inFrame=(p:V)=>p.y>2&&p.y<h-2&&p.x>1&&p.x<w-1
 const cap=mm(0,0),guide=(a:V,b:V)=>q.lines([a,b],.2,C.blue,[2,1.2])
 if(tire){
    q.layer='TIRE'
    if(front){
       const edge=g.frontTire/2
       const shell=times(81).map(i=>mm(-cos(i*2.25)*edge,a-r+edge-sin(i*2.25)*edge))
       q.lines([mm(-edge,a),...shell,mm(edge,a)],.22,C.line,[2,1],false,full?'':'#F3F6FA')
       q.lines([mm(0,a-r),mm(0,a)],.16,C.line,[4,2])
    }else{
       const top=times(221).map(i=>mm(g.rake+r*sin(i*.75-82.5),a-r*cos(i*.75-82.5)))
       q.lines(top,.26,C.line,[2.5,1.2])
       q.cross(mm(g.rake,a-r).x,mm(g.rake,a-r).y,1.6,C.muted)
    }
 }
 q.layer='AXIS'
 q.lines([mm(0,low-100),mm(0,high+100)],.18,axis,[4,1,1,1])
 if(!front)q.lines([cap,atAxle],.18,C.line,[2,1.3])
 q.layer='FORK'
 if(f.kind==='socket'){
   const end=proj(p.fbMouth),bottom=mm(0,g.crownDepth).y
   const span=front?Math.abs(end.x-center.x)+tubes.fb.stations.at(-1)!.w/2*k:Math.max(tubes.fs.stations[0].h/2+2,Math.abs(f.lead)+tubes.fb.stations.at(-1)!.h/2)*k
   q.box(center.x-span,cap.y,2*span,bottom-cap.y,weight,C.muted,full?C.paper:'#DFE8EF')
 }
 for(const id of (front?['fbL','fb','fcL','fc','fs']:['fb','fc','fs'])){
    const t=tubes[id];if(!t)continue
    const stem=id==='fs',valid=t.form_ok&&t.pattern_ok
    const tone=!valid?C.red:stem?C.dark:col
    const fill=ink||full?C.paper:!valid?'#FED6D2':stem?'#DDE7F1':id.startsWith('fc')?crownColor:bladeColor
    const outline=envelope(scene,t,map).map(p=>add(center,mul(p,k)))
    if(!front&&id==='fc'&&len(sub(proj(t.a),proj(t.b)))<.1){
        const d=proj(t.a);q.circle(d.x,d.y,k*t.stations[0].h/2,weight,tone,fill)
    }else q.lines(outline,weight,tone,[],true,fill)
    q.lines(t.stations.map(s=>proj(s.p)),full?.16:.19,axis,[3,1,1,1])
    t.bends.forEach((b,i)=>{
      const points=[b.start,b.corner,b.end].map(proj)
      q.lines(points,.17,col,[1.2,1])
      for(const v of [points[0],points[2]])q.circle(v.x,v.y,full?.7:.6,.25,col,C.paper)
      q.cross(points[1].x,points[1].y,full?2:1.45,col)
    })
    if(id.startsWith('fb')&&f.kind==='socket'){
      const entry=proj(p[id+'Mouth'])
      const tip=proj(t.b)
      q.lines([entry,tip],weight,C.muted,[1,.7]);q.cross(entry.x,entry.y,1.7,C.muted)
    }
 }
 if(front){
   const half=g.frontHub/2,ext=f.dropout==='barrel'?f.bossWidth:Math.max(8,f.outset+6)
   q.box(mm(-half,a).x,atAxle.y-k*g.frontAxle/2,g.frontHub*k,g.frontAxle*k,.23,C.dark,full?'':'#EBF0F5')
   for(const sign of [-1,1]){
     const d=f.dropout==='barrel'?f.bossDiameter:27,edge=mm(sign*half,a)
     if(f.dropout==='socket')q.lines([proj(sign<0?tubes.fb.a:tubes.fbL.a),mm(sign*(half+f.outset),a)],Math.max(.5,k*12),C.muted)
     q.box(edge.x+(sign<0?-ext*k:0),edge.y-d*k/2,ext*k,d*k,weight,C.dark,full?C.paper:'#B2C5D8')
     q.line(edge.x,edge.y-2-d*k/2,edge.x,edge.y+2+d*k/2,.23,C.blue)
   }
 }else{
   const d=f.dropout==='barrel'?f.bossDiameter:27
   if(f.dropout==='socket')q.lines([proj(tubes.fb.a),atAxle],Math.max(.8,k*14),C.muted)
   q.circle(atAxle.x,atAxle.y,k*d/2,weight,C.dark,full?C.paper:'#B2C5D8')
   q.circle(atAxle.x,atAxle.y,k*g.frontAxle/2,.24,C.dark,C.paper)
 }
 q.line(cap.x-(g.crownRace/2+5)*k,cap.y,cap.x+(g.crownRace/2+5)*k,cap.y,weight,C.blue)
 q.cross(atAxle.x,atAxle.y,2.5,C.blue)
 q.layer='CALLOUTS'
 if(dimensions){
   const x=mm(-g.frontHub/2,a),y=mm(g.frontHub/2,a)
   const ah=mm(0,a)
   if(inFrame(cap)){
     if(front){
        const spanX=proj(p.fbShoulder)
        if(inFrame(spanX)){
          const shift=focus==='crown'?Math.max(8,spanX.y-9):Math.min(18,spanX.y-5)
          const right=proj(p.fbLShoulder)
          q.dim(spanX,right,-shift,'',C.blue,text,true)
          q.text(right.x+1.6,right.y-shift+text*.3,compact(f.span),text,C.blue,'mono','start',w-right.x-2)
        }
        if(focus==='crown')flag(q,cap,'Race',C.blue,1,Math.max(12,(g.crownRace/2+3)*k),text)
     }else{
        flag(q,cap,'Race',C.blue,1,Math.max(11,(g.crownRace/2+4)*k),text)
        if(focus==='assembly')q.dim(cap,ah,cap.x-6,fmt(a,2)+'  parallel',C.blue,text,true)
        if(focus==='crown'){
            const j=proj(p.forkSeat),b=proj(p.forkBase)
            if(inFrame(j))flag(q,j,compact(f.joint)+' below',C.blue,1,Math.max(12,(g.crownRace/2+3)*k),text)
            if(inFrame(b))flag(q,b,'End  '+compact(f.tail),C.muted,-1,Math.max(10,(g.crownRace/2+3)*k),text)
        }
     }
   }
   if(inFrame(atAxle)){
     const bottom=h-3
     if(front){
       q.dim(x,y,bottom-x.y,'',C.blue,text,true)
       const label=compact(g.frontHub)+' hub'
       q.fill(center.x-label.length*text*.31,bottom-text*1.2,label.length*text*.62,text,C.paper)
       q.text(center.x,bottom-text*.38,label,text,C.blue,'mono','middle',w*.65)
       if(!full&&w>60){
          q.text(3,bottom-1,'R',text,C.muted,'bold');q.text(w-3,bottom-1,'L',text,C.muted,'bold','end')
       }
     }else{
       guide(ah,atAxle)
       if(Math.abs(g.rake*k)>1.5)q.dim(ah,atAxle,(bottom-ah.y)*Math.sign(g.rake),compact(g.rake),C.blue,text,true)
       if(Math.abs(g.rake*k)<text*4.5)q.text(atAxle.x+4,bottom-1,compact(g.rake)+' offset',text,C.blue,'bold','start',w-atAxle.x-5)
     }
   }
   if(front&&tire&&inFrame(proj(p.forkNearest))&&inFrame(proj(p.forkTire))){
     const x=proj(p.forkNearest),y=proj(p.forkTire),tone=m.forkTireGap<g.minGap?C.red:C.green
     q.lines([x,y],.55,tone)
     if(wide&&!full){
       const a=mid(x,y),dx=front?Math.max((f.span/2+20)*k,.19*w):w*.22
       flag(q,a,fmt(m.forkTireGap)+' gap',tone,1,Math.min(w-19-a.x,center.x+dx-a.x),text,a.y>h-10?-6:6)
     }
   }
 }
 // Clip all projected ink, including the full-size wheel arc and close-ups.
 const result=new Sheet(w,h,name)
 result.place(q,0,0,1,{x:0,y:0,w,h})
 return result
}
