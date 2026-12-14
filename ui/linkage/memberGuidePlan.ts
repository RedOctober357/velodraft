import type {Doc,GuideOptions,MeshFile} from '../types'
import {compact,pt} from '../math'
import type {Arm} from './members'
import {mm,pairName} from './members'
import {ends,EndIndex} from './memberMill'
import {C,Sheet,PrintCtx,newSheet,head,foot,pageMargin} from '../print/draft'
export type GuideQuery={arm:string,side:'drive'|'non-drive',joint:string,options:GuideOptions}
export type ArmGuidePlan={query:GuideQuery,id:string,position:'Start'|'Finish',bore:number,raw:number|null,back:number|null,
    maximum:number,height:number|null,hold:string,changes:string[],stamp:string,mark:number[],contact:number[][]}
export type ArmGuideResult={files:MeshFile[],arm:string,side:string,joint:string,position:string,bore:number,height:number,bands:number,
   raisedId:string|null,maxGrip:number|null,backFromJoint:number|null,backFromRawStart:number|null,note:string}
export type MakeArmGuide=(doc:Doc,q:GuideQuery)=>Promise<ArmGuideResult>

export function armGuidePlan(m:Arm,i:EndIndex,settings:GuideOptions,kit=false):ArmGuidePlan{
 const side=m.side==='Drive'?'drive':'non-drive'
 const c=m.cuts[i],d=c.contact,position=i?'Finish':'Start',joint=c.joint
 const id=m.code+(side==='drive'?'D':'N')+' '+joint
 const max=Math.max(0,Math.min(180,d?.beforeBend??0,m.rootSpan??0))
 const maximum=Math.floor((max+1e-7)*100)/100
 const options=kit?{...settings,ring:false,body:maximum>=5?Math.min(maximum,settings.body):settings.body}:settings
 const {ring,body,clearance}=options
 let hold=''
 if(!ring){
   if(!m.wrapReady||!d||m.developed==null)hold=m.holds[0]??'Measure both targets before making a guide.'
   else if(max+.0000001<body)hold='Only '+mm(maximum)+' of straight grip. Shorten the guide or check the arm.'
 }
 const back=hold||ring||!d?null:d.root+body
 const raw=back!=null&&m.developed!=null?m.lead+(i?m.developed-back:back):null
 const height=ring?9:back!=null&&d?back-d.tip:null
 const changes=hold||ring?[]:[...body<settings.body?['Grip shortened to '+mm(body)]:[],...body<20?['Mark ID by hand']:[]]
 return {query:{arm:m.code,side,joint,options},id,position,bore:m.od+2*clearance,raw,back,maximum,height,changes,
    stamp:ring||body<20||hold?'':id,hold,mark:[c.singleClock,c.doubleClock],contact:!hold&&!ring?d?.wrap??[]:[]}
}

export function checkArmGuide(g:ArmGuidePlan,data:ArmGuideResult){
 const q=g.query
 const different=(a:number|null,b:number|null)=>a==null||b==null?a!==b:Math.abs(a-b)>.00001
 if(g.hold||data.arm!==q.arm||data.side.toLowerCase()!==q.side||data.joint!==q.joint||data.position!==g.position
    ||data.files.length!==(q.options.split?2:1)||different(data.bore,g.bore)||different(data.backFromRawStart,g.raw)
    ||different(data.backFromJoint,g.back)||different(data.height,g.height)||(data.raisedId??'')!==g.stamp)
    throw Error('The guide and its placement card differ. Reopen the current arm study.')
 return data
}

export function placement(doc:Doc,g:ArmGuidePlan){
 const {arm,side,joint,options:o}=g.query
 return [doc.name+' / Rev '+doc.revision,
   g.id+'  /  '+arm+' '+side+'  /  '+g.position+' at joint '+joint,
   'Print at actual size in millimeters with the flat back on the bed.',
   'Bore '+mm(g.bore,3)+' / radial clearance '+mm(o.clearance,3)+' / wall '+mm(o.wall,3),
   ...(o.ring?['Fit ring only. Check the bore on scrap.']: [
     (g.position==='Start'?'One base band.':'Two base bands.')+' '+(g.stamp?'Raised ID '+g.stamp+'.':'Label by hand before use.'),
     'Grip '+mm(o.body)+'. Mark the flat back '+mm(g.raw)+' from the raw '+arm[0]+' edge along the unbent tube.',
     'The back is '+mm(g.back)+' into the stock from joint '+joint+'. The shaped rim faces '+joint+'.',
     'Match both ribs to the lengthwise material stripes. Keep the original marks through all bends.',
     o.split?'Tape both halves together clear of the lip.':'Slide on before assembly.',
     'Verify fit on scrap. Trace the inside lip and remove the guide before machining.'
   ]),''].join('\r\n')
}

// Start stays at the left. Show the tracing edge from the wrap with
// the single rib on top, the double facing the reader and the base on
// the keeper. The lower diagram locates the back on the whole blank.
export function placementArt(m:Arm,g:ArmGuidePlan){
 if(g.raw==null||g.back==null||!g.contact.length||m.blank==null||m.developed==null||g.height==null)return
 const q=new Sheet(300,247,'Place '+g.id+' from the raw '+m.code[0]+' edge')
 const finish=g.position==='Finish',dir=finish?1:-1
 const {wall,clearance,body}=g.query.options
 const back=g.back,bore=m.od/2+clearance,scale=Math.min(161/g.height,38/(bore+wall))
 const base=150-dir*scale*g.height/2,cy=69,rad=bore*scale,od=(bore+wall)*scale
 const x=(height:number)=>base+dir*height*scale
 const rim=g.contact.filter(([s])=>s<=Math.PI*m.od/2+.00001)
 const inner=rim.map(([s,d])=>pt(x(back-d),cy-Math.cos(2*s/m.od)*rad))
 const relief=Math.min(wall*.5,2,body*.2)
 const shell=rim.map(([s,d])=>pt(x(back-d-relief),cy-Math.cos(2*s/m.od)*od))
 q.text(150,12,'Shaped lip toward '+g.query.joint,11.4,C.navy,'bold','middle')
 q.arrow(pt(150-dir*57,21),pt(150+dir*65,21),C.blue,1.45,6)
 q.layer='TUBE'
 const h=m.od*scale/2
 q.box(10,cy-h,280,2*h,.88,C.line,'#e2eaf2')
 q.line(10,cy-h,290,cy-h,2.7,C.blue)
 for(const k of [-2,2])q.line(10,cy+k,290,cy+k,1.45,C.orange)
 q.layer='COLLAR'
 q.lines([pt(base,cy-od),...shell,pt(base,cy+od)],1.15,C.navy,[],true,'#b6d7f5')
 q.lines([...shell,...inner.slice().reverse()],.65,C.navy,[],true,'#f2f8fe')
 q.lines(inner,2.25,C.navy)
 const distance=(t:number)=>rim.reduce((a,b)=>Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a)[1]
 q.line(base,cy-od,x(back-distance(0)-relief),cy-od,2.9,C.blue)
 for(const k of [-2,2])q.line(base,cy+k,x(back-distance(Math.PI*m.od/4)-relief),cy+k,1.75,C.orange)
 q.layer='BASE_BANDS'
 for(let j=0;j<(finish?2:1);j++){
   const b=x(1.2+j*1.9)
   q.line(b,cy-od-1,b,cy+od+1,Math.max(1.2,scale*.69),C.navy)
 }
 q.layer='BACK_MARK'
 q.line(base,cy-od-3,base,118,1.65,C.green)
 const label=finish?68:232
 q.lines([pt(base,118),pt(label,118),pt(label,121)],1.05,C.green)
 q.text(label,132,finish?'Flat back · 2 bands':'Flat back · 1 band',10.9,C.green,'bold','middle',130)
 const bottom=inner[inner.length-1]
 q.lines([bottom,pt(bottom.x,118),pt(300-label,118),pt(300-label,121)],1,C.navy)
 q.text(300-label,132,'Trace inside lip',10.9,C.navy,'bold','middle',130)
 q.text(150,150,'Single on top     /     Double faces you',10.6,C.navy,'plain','middle',287)
 q.layer='WHOLE_BLANK'
 q.line(7,163,293,163,.8,C.grid)
 const pos=(run:number)=>12+276*run/m.blank!
 q.box(12,191,276,13,1.1,C.navy,C.paper)
 for(const bend of m.bends){
    q.fill(pos(bend.mark),191.6,pos(bend.endMark)-pos(bend.mark),11.8,'#f3c6ab')
 }
 const end=pos(g.raw+dir*g.height),at=pos(g.raw)
 q.fill(Math.min(end,at),191.6,Math.abs(end-at),11.8,'#92bbe8')
 q.line(at,186,at,209,2.3,C.green)
 q.text(12,181,'Raw '+m.code[0],11.5,C.ink,'bold')
 q.text(288,181,'Raw '+m.code[1],11.5,C.ink,'bold','end')
 q.line(12,204,12,218,.8,C.ink)
 q.arrow(pt(12,214),pt(at,214),C.green,1.25,5,true)
 q.text(150,233,'Mark the back at '+mm(g.raw)+' from '+m.code[0],12.8,C.green,'bold','middle',283)
 return q
}

export function movingGuideCard(ctx:PrintCtx,m:Arm){
 const q=newSheet(ctx,'Arm tracing guides   /   '+pairName(m))
 const margin=pageMargin(ctx),width=q.w-2*margin
 const top=head(q,ctx,q.name,'D = drive   /   N = non-drive   /   Final letter = actual joint   /   Start at the raw '+m.code[0]+' edge','Setup   /   mm')
 const guides=ends.map(i=>armGuidePlan(m,i,ctx.shop.guide,true))
 q.armGuides=guides
 const h=Math.min(103,(q.h-margin-36-top)/2)
 for(const i of ends){
   const g=guides[i],{joint,options}=g.query,x=margin,y=top+i*h
   q.fill(x,y,width,h-4,C.sheet)
   q.fill(x,y,width,10,g.hold?C.red:C.dark)
   q.text(x+3,y+6.8,g.id+'   /   '+g.position+'   /   Joint '+joint,4,C.paper,'bold','start',width*.56)
   q.text(x+width-3,y+6.8,g.hold?'HOLD   /   NO STL':(i?'Two bands':'One band')+'   /   '+(options.split?'Split pair':'Sleeve'),3.6,C.paper,'bold','end',width*.43)
   if(g.hold){q.text(x+4,y+22,g.hold,3.4,C.red,'bold','start',width-8);continue}
   const art=placementArt(m,g)
   const scale=Math.min(width*.48/300,(h-20)/247)
   if(art)q.place(art,x+width*.25-150*scale,y+12+(h-20-247*scale)/2,scale)
   const z=x+width*.51
   q.text(z,y+18,'Back at '+mm(g.raw)+' from raw '+m.code[0],4,C.navy,'bold','start',width*.46)
   const rows=[
     ['From '+joint+' axis',mm(g.back)],['Grip',mm(options.body)],['Bore',mm(g.bore,3)],['Height',mm(g.height,3)],['Wall / gap',compact(options.wall,3)+' / '+compact(options.clearance,3)],
     ['Shaped lip',i?'Right to '+joint:'Left to '+joint],['Flat back',i?'Left toward '+m.code[0]:'Right toward '+m.code[1]],['Raised ID',g.stamp||'Mark by hand']
   ]
   const step=(h-34)/rows.length
   rows.forEach(([a,b],j)=>{
     const y1=y+19+step*(j+1)
     q.text(z,y1,a,3.15,C.muted,'plain','start',width*.21)
     q.text(x+width-4,y1,b,3.25,C.ink,'bold','end',width*.24)
   })
   q.text(z,y+h-7,g.changes.join('   /   ')||'Check bore on an offcut.',2.9,g.changes.length?C.orange:C.green,'bold','start',width*.46)
 }
 const y=top+2*h
 q.text(margin,y+4,'Mark both backs before bending. Align the ribs with the original stripes. Drawings show placement only.',3.28,C.ink,'bold','start',width)
 q.text(margin,y+10,'Print flat back down at 100%. Test each guide separately. Trace the inside lip. Remove before machining.',3.18,C.muted,'plain','start',width)
 foot(q,ctx,'Tracing only   /   '+pairName(m)+'   /   Verify fit on scrap')
 return q
}
