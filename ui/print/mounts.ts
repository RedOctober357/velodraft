import {V,MountPlan,shopName} from '../types'
import {compact,fmt,pt,add,mul,sub,dist,mid} from '../math'
import {forkAxes,envelope} from '../fork/drawing'
import {bladeMount,face,mountTitle,mountEnds,mountRisk,loadName} from '../mountModel'
import {Sheet,PrintCtx,head,foot,newSheet,table,pageMargin,note,C,keyRow} from './draft'

export function bossSheets(ctx:PrintCtx){
 const {doc,s}=ctx,g=doc.design.g
 return s.mounts.flatMap((p,i)=>{
    if(!p.spec.enabled||p.spec.mockup)return []
    const n=i+1,r=p.spec,t=s.tubes[r.tube],a=mountEnds(r.tube),blocked=!!p.holds.length
    const q=newSheet(ctx,'Boss row '+n+' · '+r.tube.toUpperCase())
    const m=pageMargin(ctx),w=q.w-m*2,run=(r.count-1)*r.pitch
    const fits=run<=w-28&&r.count>1&&r.pitch>=14&&!blocked
    const color=blocked?C.orange:C.blue
    const y=head(q,ctx,'Boss row '+n+'   /   '+shopName(r.tube),
       'A = '+a[0]+'.    B = '+a[1]+'.    Measure along the formed tube centerline. Tip columns start at the longest cut edges.',
       fits?'Pitch strip 1:1   /   mm':'Reference   /   mm')
    const h=Math.min(w*.47,q.h-m-y-58-(p.marks.length+1)*7.6-(fits?34:0))
    const fork=bladeMount(r.tube)
    const ids=(fork?['fs','fb','fbL','fc','fcL']:['dt','tt','ht','st','brace',...(doc.design.extraTubes??[]).map(t=>t.id)]).filter(k=>s.tubes[k]&&(k!=='dt'||g.downPresent)&&(k!=='tt'||g.topPresent))
    const axes=fork?forkAxes(ctx):undefined
    const project=(v:V)=>{if(!axes)return v;const u=axes.front(v);return pt(u.x,-u.y)}
    const contour=(id:string)=>fork?envelope(ctx,s.tubes[id],project):s.tubes[id].outlines
    const vertices=ids.flatMap(contour)
    const env=p.envelope
    const shape=(e:NonNullable<MountPlan['envelope']>)=>{
       const normal=mul(e.normal,e.width/2),top=add(e.end,mul(e.axis,r.extract))
       return [sub(e.start,normal),sub(top,normal),add(top,normal),add(e.start,normal)]
    }
    if(env)vertices.push(...shape(env))
    const X=vertices.map(v=>v.x),Y=vertices.map(v=>v.y)
    const cx=(Math.min(...X)+Math.max(...X))/2,cy=(Math.min(...Y)+Math.max(...Y))/2
    const panel=w*.58,scale=Math.min((panel-15)/Math.max(1,Math.max(...X)-Math.min(...X)),(h-16)/Math.max(1,Math.max(...Y)-Math.min(...Y)))
    const at=(x:V)=>pt(m+panel/2+(x.x-cx)*scale,y+h/2-(x.y-cy)*scale)
    q.box(m,y,panel,h,.18,C.soft)
    if(env)q.lines(shape(env).map(at),.24,p.gap===0?C.orange:C.blue,[1.6,1],true,C.pale)
    for(const id of ids)q.lines(contour(id).map(at),.24,id===r.tube?color:C.line,[],true,id===r.tube?C.soft:C.sheet)
    if(!fork&&g.bbPresent){const o=at(s.p.bb);q.circle(o.x,o.y,doc.design.tubes.bb.h/2*scale,.22,C.ink,C.paper)}
    if(t&&ids.includes(r.tube))for(const [j,v] of [t.a,t.b].entries()){
      const o=at(project(v));q.tag(o.x,o.y,j?'B':'A',2.9,color)
    }
    p.marks.forEach((b,j)=>{
      const v=at(project(b.skin)),ray=sub(project(add(b.skin,b.normal)),project(b.skin))
      const end=pt(v.x+(fork?(r.tube==='fb'?-1:1):ray.x)*7,v.y-ray.y*7)
      q.circle(v.x,v.y,.81,.22,color,C.paper)
      q.lines([v,end],.25,color)
      if(r.pitch*scale>4||j===0)q.tag(end.x,end.y,b.number,1.95,color)
    })
    q.text(m+2,y+4.2,fork?'FRONT   /   RIDER RIGHT ON LEFT':'DRIVE SIDE   /   FRONT RIGHT',2.36,C.muted,'bold')
    const x=m+panel+5,l=w-panel-5
    const values=[
      ['Mounting face',face(r,p)],['First center',compact(r.offset)+' from '+(r.fromB?'B':'A')],
      ['Pattern',r.count>1?r.count+' at '+compact(r.pitch):'Single center'],['Boss OD / height',compact(r.diameter)+' / '+compact(r.height)],
      ...(fork?[
        ['Rider side',r.tube==='fb'?'Right · drive':'Left · non-drive'],
        ['Spacer range',compact(Math.max(0,...p.marks.map(b=>b.shim??0)))+' mm max'],
        ['Bearing datum','Outboard = 0°']
      ]:r.cargo?[
        ['Load',loadName(r).replace('Wolf Tooth B-RAD · Strap & mount','B-RAD strap').replace('Lezyne Pocket Drive HV','Pocket Drive HV')],
        ['Size / removal',compact(r.width)+' × '+compact(r.length)+' / '+compact(r.extract)],
        ['Top / base to boss',(r.reverse?'A':'B')+' / '+compact(r.base)],
        ['Cage lift',compact(r.lift)],
        ['Carrier',r.rail?'B-RAD '+r.rail+' · '+compact(Math.abs(r.slide??0))+' to '+((r.slide??0)<0?'A':'B'):'Direct'],
        [r.contentsGrams?'Empty + contents':'Load incl. mount',r.contentsGrams?(p.loadGrams?compact(p.loadGrams):'—')+' + '+compact(r.contentsGrams)+' g':p.loadGrams?compact(p.loadGrams)+' g':'Unweighed']
      ]:[['Cargo','None']]),
      ...(fork?[]:[['Nearest',p.nearest||'—'],['Side-view gap',p.gap!=null?p.gap<.01?'Contact':fmt(p.gap,1):'—']]),
      ...(r.tube==='st'?[['Seat lip to edge',p.stop==null?'Clear bore':fmt(p.stop,1)],['Post room left',fmt(s.m.postMargin,1)]]:[])
    ]
    values.forEach(([k,v],j)=>keyRow(q,x,y+4+j*Math.min(8.2,(h-3)/values.length),l,k,v))
    const tip=(n:number)=>!blocked&&t.pattern_ok?fmt(n,2):'—'
    let end=table(q,m,y+h+5,w,[['Mark',-18],['From A',26],['A tip',23],['From B',26],['B tip',23],[fork?'Z at skin':'X at skin',26],[fork?'Spacer':'Y at skin',26],['Wall',19]],p.marks.map((b,j)=>[
       n+'.'+b.number,fmt(b.a,2),tip(b.a-t.trim_a),fmt(b.b,2),tip(b.b-t.trim_b),fmt(fork?b.skin.z:b.skin.x,2),fork?(blocked?'—':fmt(b.shim??0,2)):fmt(b.skin.y,2),fmt(b.wall,2)
    ]),{h:7.6,accent:[r.fromB?3:1]})
    if(fits){
      const start=m+(w-run)/2,midY=end+19
      q.text(m,end+6,'PITCH STRIP   /   Actual size   /   Check a ruler before marking',2.82,C.muted,'bold','start',w*.68)
      q.text(m+w,end+6,face(r,p)+'   /   '+compact(run)+' mm overall',2.88,C.ink,'bold','end',w*.32)
      q.box(start-9,midY-9,run+18,18,.19,C.muted)
      q.line(start-9,midY,start+run+9,midY,.16,C.muted,[2,1])
      for(let j=0;j<r.count;j++){
        const pos=start+r.pitch*j
        q.cross(pos,midY,3,C.ink)
        q.circle(pos,midY,1.6,.22,C.ink)
        q.text(pos,midY-4.6,String(j+1),2.7,C.ink,'bold','middle')
        q.num(pos,midY+6.7,compact(r.pitch*j),2.53,C.ink,'middle',r.pitch-2)
      }
      q.text(start-6,midY-4.3,r.fromB?'B':'A',2.9,C.blue,'bold','middle')
      q.text(start+run+6,midY-4.3,r.fromB?'A':'B',2.9,C.blue,'bold','middle')
      end+=32
    }
    const conflict=mountRisk(p,s,g.minGap)
    note(q,{x:m,y:end+5,w,h:25},blocked?'HOLD   /   Review the boss locations':conflict?'REVIEW   /   Check assembled clearance':'Placement   /   Verify against the tube',[
       blocked?p.holds[0]:'Set mark 1 from the selected end. Use the specified face. Crosses indicate centers only. Check hole sizes against your fittings.',
       fork?'Z is lateral from the fork center, positive to rider right. Angle from outboard, toward the stated direction.':'X is forward and Y is up from the bottom bracket center. Confirm local wall thickness, joint clearance and actual bore.',
       fork?'Spacer is extra height above each boss for a level plate. Verify seating and bolt engagement with the actual parts.':r.tube==='st'?'Check insertion with the bolt installed and the cable routed. The post stops at the first boss edge unless set to clear bore.':'The cargo box includes straight removal space. Check real bottles, cages, other fittings, moving parts and insertion angle.'
    ],conflict)
    foot(q,ctx,'Velodraft    /    Boss row '+n+'    /    '+(blocked?'HOLD':'Layout'),fits)
    return [q]
 })
}
