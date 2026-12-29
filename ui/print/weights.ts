import {PrintCtx,Sheet,C,head,foot,note,newSheet,pageMargin} from './draft'
import {weightText,weightGroups} from '../weightData'
import {fmt,compact} from '../math'

export function weightSheet(ctx:PrintCtx):Sheet{
 const q=newSheet(ctx,'Estimated weight'),w=ctx.s.weights,l=pageMargin(ctx),width=q.w-l*2
 const mode=w.loadout?.mode==='bike'?'Bike only · excludes bags and removable loads':w.loadout?.mode==='empty'?'Empty · excludes packed contents':'Packed · includes entered contents'
 const top=head(q,ctx,'Estimated weight',mode+'. Frame includes hardware and finish. Rider excluded.','Weight in grams')
 const totals:[string,number][]=[[w.weighedFrame?'Bare frame · entered':'Bare frame',w.frame],['Components',w.parts],['Complete bike',w.complete]]
 totals.forEach(([name,n],i)=>{
   const block=width/3,x=l+block*i
   q.fill(x,top,block-.5,16,i===2?C.pale:C.sheet)
   q.text(x+2.6,top+5.5,name,3.05,C.muted,'bold','start',block-5)
   q.text(x+2.6,top+12.2,weightText(n),3.85,i===2?C.blue:C.ink,'bold','start',block-5)
 })
 const groups=weightGroups(w)
 const size=(a:typeof groups)=>a.reduce((n,g)=>n+g.rows.length+1.55,0)
 const count=(n:number)=>Math.max(size(groups.slice(0,n)),size(groups.slice(n)))
 let split=1
 for(let k=2;k<groups.length;k++)if(count(k)<count(split))split=k
 const start=top+20,end=q.h-l-32,gap=5,col=(width-gap)/2,h=Math.min(8,(end-start)/count(split))
 const sz=Math.min(3.1,h*.58)
 const columns=[groups.slice(0,split),groups.slice(split)]
 columns.forEach((groups,i)=>{
  const x=l+i*(col+gap),r=x+col
  let y=start
  for(const group of groups){
   const off=w.weighedFrame&&group.frame
   q.fill(x,y,col,h*1.15,off?C.muted:C.navy)
   q.text(x+1.6,y+h*.79,group.name,sz,C.paper,'bold','start',col*.58)
   q.text(r-1.6,y+h*.79,off?'Excluded':fmt(group.grams,1)+' g',sz,C.paper,'bold','end',col*.39)
   y+=h*1.15
   for(const row of group.rows){
     const basis=row.entered?'Entered':row.basis
     const tone=off?C.muted:basis==='Provisional'?C.orange:row.entered?C.blue:C.ink
     q.text(x+1.5,y+h*.72,row.label,sz,tone,'plain','start',col*.51)
     q.text(x+col*.55,y+h*.72,basis,sz*.94,row.entered?C.blue:C.muted,'plain','start',col*.235)
     q.num(r-1.5,y+h*.72,compact(row.grams,1),sz,tone,'end',col*.185)
     y+=h
     q.line(x,y,r,y,.13,C.soft)
   }
   y+=h*.4
  }
 })
 const provisional=w.held.length>0&&!w.weighedFrame
 note(q,{x:l,y:end+1,w:width,h:21},w.weighedFrame?'Whole frame replaces the two excluded groups':provisional?'Provisional tube estimates':'How to read these weights',[
   provisional?'Held contours use uncut tube estimates. Check the frame layout.':'Tubing uses modeled profiles and valid cuts. Unmodeled ends stay square. Holes and stay reliefs are ignored.',
   'Published weights use matching presets. References use similar builds. Other estimates use typical parts. Verify on a scale.',
   w.loadout&&w.loadout.packed!==w.loadout.bike?
     'Bike only '+fmt(w.loadout.bike/1000,2)+' kg   /   Empty '+fmt(w.loadout.empty/1000,2)+' kg   /   Packed '+fmt(w.loadout.packed/1000,2)+' kg   /   Contents '+compact(w.loadout.contents,1)+' g':
     'Entered values replace individual estimates. Zero excludes an item. Check your entries after changing components.'
 ],provisional)
 foot(q,ctx,'Velodraft   /   Estimated weight   /   View individual sources or enter measured grams under Components → Weight.')
 return q
}
