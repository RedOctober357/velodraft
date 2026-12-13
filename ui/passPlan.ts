import {Pattern,Setup,TubeModel} from './types'
import {clock,delta} from './math'
import {hasCutter,passName,turnWords,tiltWords,wrap} from './shop'

// The two stripes are distinct physical marks. Reading the other end after
// swinging level stock around a vertical axis mirrors the clock. A roll
// then advances both marks by the same signed amount at the new end.
export type End='A'|'B'
export type Transition='start'|'same'|'swap'
export type Pass={
 p:Pattern,s:Setup,index:number,code:string,receiver:string,step:number,from?:string,
 move:Transition,roll:number|null,rollText:string,tilt:string,oldTilt:string,
 flip:boolean,level:boolean,manual:boolean,bent:boolean,check:string,
 previousSingle?:number,previousDouble?:number
}
export type PassList={
 id:string,from:End,bent:boolean,rows:Pass[],alerts:string[],holds:string[],ends:End[]
}
export const side=(s:Setup)=>Math.abs(s.tilt)<.005?'Level':s.rise?'Up':'Down'
export const labelAt=(r:Pass)=>r.bent?(r.tilt==='Level'?'Local straight level':'Local straight '+r.tilt.toLowerCase()):tiltWords(r.s)
export const tagAt=(r:Pass)=>r.move==='same'?'Keep '+r.p.end+' at cutter':r.move==='swap'?'Turn end for end':'Start at '+r.p.end
export const actionAt=(r:Pass)=>{
 const end=r.p.end
 if(r.manual)return r.check
 if(r.move==='start')return 'Identify '+end+' and match both stripes looking into '+end+'.'
 if(r.roll==null)return r.bent?'Use the installed marks on the new straight. No roll inferred across bends.':'Verify both clocks against the drawing.'
 const move=r.move==='swap'?'With the tube level, swing it about a vertical axis. ':''
 const what=Math.abs(r.roll)<.005?(r.move==='same'?'Keep the roll.':'No extra roll.'):'Roll '+r.rollText+' looking into '+end+'.'
 return move+what
}
export const clockPair=(r:Pass)=>clock(r.s.stripe)+' / '+clock(r.s.drive)
export const fromClock=(r:Pass)=>r.previousSingle!=null&&r.previousDouble!=null?
 clock(r.previousSingle)+' / '+clock(r.previousDouble):''
export function passes(tube:Pick<TubeModel,'id'|'form_ok'>,all:Pattern[],bent:boolean,from:End='A'):PassList{
 const {id}=tube
 const pats=all.filter(p=>p.id===id).sort((a,b)=>a.end===b.end?0:a.end===from?-1:1)
 const rows:Pass[]=[],alerts:string[]=[],holds:string[]=[]
 if(!tube.form_ok)holds.push('Resolve the tube bends first.')
 if(!pats.length)holds.push('No modeled cutter pass for this tube.')
 for(const p of pats){
   if(p.issue)holds.push(p.end+' · '+p.issue)
   else if(!p.setups.length)holds.push(p.end+' · No setup.')
   else if(p.setups.some(s=>![s.angle,s.tilt,s.stripe,s.drive].every(Number.isFinite)))holds.push(p.end+' · Missing orientation.')
 }
 const result={id,from:pats[0]?.end??from,rows,alerts,holds,bent,ends:pats.map(p=>p.end)}
 // Never infer a roll through a held joint, or expose the last cut as if
 // it were the first when an earlier pass cannot be drawn.
 if(holds.length)return result
 for(const p of pats)p.setups.forEach((s,index)=>{
   const prev=rows.at(-1)
   const move=!prev?'start':prev.p.end===p.end?'same':'swap'
   const code=p.end+(p.setups.length>1?index+1:'')
   const tilt=side(s),oldTilt=prev?.manual?'':prev?.tilt??''
   const manual=!hasCutter(p,s)
   const check=manual?'Profile cut · verify the finished contour.':
    p.approximation?'Check the local section against the part.':s.holeSaw?.kind==='taper'?'Some handfile cleanup required.':''
   let roll:number|null=null,previousSingle:number|undefined,previousDouble:number|undefined
   const mirror=move==='swap'
   if(prev&&!manual&&!prev.manual&&!(bent&&mirror)){
     previousSingle=wrap(mirror?-prev.s.stripe:prev.s.stripe)
     previousDouble=wrap(mirror?-prev.s.drive:prev.s.drive)
     const single=delta(s.stripe-previousSingle),double=delta(s.drive-previousDouble)
     if(Math.abs(delta(single-double))<.0001)roll=single
     else alerts.push(code+' · Stripe positions disagree. Check the end labels and view.')
   }
   const flip=!!prev&&!manual&&!prev.manual&&tilt!=='Level'&&oldTilt!=='Level'&&oldTilt!==tilt
   const rollText=manual?'Profile cut':roll==null?(move==='start'?'Align stripes':'Check marks'):Math.abs(roll)<.005?(mirror?'No extra roll':'Keep roll'):Math.abs(roll)>=179.995?'180°':turnWords(roll,2)
   rows.push({p,s,index,step:rows.length+1,code,from:prev?.code,move,roll,rollText,receiver:passName(p,index).replace(/^\d+\s*·\s*/,''),bent,manual,tilt,oldTilt,level:tilt==='Level',flip,check,previousSingle,previousDouble})
 })
 return result
}
export type Observation={end?:End,single:string,double:string,tilt?:'Up'|'Down'|'Level'}
export const emptyObservation:Observation={single:'',double:''}
export function clockMinutes(input:string):number|null{
 const match=/^(0?[1-9]|1[0-2])(?::([0-5][0-9]))?$/.exec(input.trim())
 return match?(Number(match[1])%12)*60+Number(match[2]||0):null
}
export type Assessment={state:'unset'|'end'|'incomplete'|'invalid'|'stripes'|'upside'|'roll'|'tilt'|'match'|'manual',title:string,note:string}
export function assess(r:Pass,o:Observation):Assessment{
 const out=(state:Assessment['state'],title:string,note:string)=>({state,title,note})
 if(r.manual)return out('manual','Check the contour','Use the finished outline to check the receiver by hand.')
 if(!o.end)return out('unset','Which end is at the cutter?','Use the physical end marks on the stock.')
 if(o.end!==r.p.end)return out('end','Other end selected','This view expects '+r.p.end+' at the cutter. Identify the end before checking rotation.')
 const u=clockMinutes(o.single),v=clockMinutes(o.double)
 if(o.single&&u==null||o.double&&v==null)return out('invalid','Check the clock entry','Enter hours from 1 to 12 and minutes from 00 to 59, such as 3 or 11:45.')
 if(u==null||v==null)return out('incomplete','Read both stripes','Look directly into '+r.p.end+' toward the free stock. Read the single line, then the middle of the two lines.')
 // Compare the displayed clocks at minute resolution. Do not treat the
 // result as a machining tolerance or approval of a real setup.
 const behind=(asked:number,given:number)=>delta(((Math.round(asked*2)%720)-given)/2)
 const a=behind(r.s.stripe,u),b=behind(r.s.drive,v)
 if(Math.abs(delta(a-b))>.001)return out('stripes','The two marks disagree','Check the end, the viewing direction and your stripe labels. One roll cannot match both readings.')
 if(Math.abs(a)===180)return out('upside','Both marks are upside down','Both readings are half a turn from the drawing. Recheck the end and the installed marks.')
 if(Math.abs(a)>.001)return out('roll','Both stripes are rotated','The drawing is about '+turnWords(a,1)+' from these readings looking into '+r.p.end+'. Verify both stripe positions again.')
 if(!o.tilt)return out('incomplete','Check the tilt separately','Look from the operator side. Compare the straight section to the right of the spindle.')
 if(o.tilt!==r.tilt)return out('tilt','Tilt direction differs','The clocks match. The drawing shows '+labelAt(r).toLowerCase()+'. Check the angle convention and the vise.')
 return out('match','Entered directions match','Only the end, displayed clocks and tilt direction were compared. Verify exact angles, offsets, cutter and workholding independently.')
}
