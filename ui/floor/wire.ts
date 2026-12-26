import {stamp} from '../bench'

// Public, read-only snapshots. This is an allow-list of machine settings.
// No notes, job numbers, file identifiers, links or customer text go on wire.
export const viewer='https://redoctober357.github.io/velodraft/'
const names:Record<string,string>={
 tt:'Top tube',dt:'Down tube',st:'Seat tube',brace:'Cross brace',ht:'Head tube',bb:'BB shell',
 cs:'Chainstay · Drive',csL:'Chainstay · Non-drive',ss:'Seatstay · Drive',ssL:'Seatstay · Non-drive',
 cbr:'Chainstay bridge',sbr:'Seatstay bridge',fb:'Fork blade · Drive',fbL:'Fork blade · Non-drive',
 fc:'Crown tube · Drive',fcL:'Crown tube · Non-drive',fs:'Steerer'
}
const joints:Record<string,string>={...names,hood:'Dropout flange',forkBoss:'Fork end barrel'}
export const tubeName=(id:string)=>Object.hasOwn(names,id)?names[id]:'Tube'
export const atJoint=(id:string)=>Object.hasOwn(joints,id)?joints[id]:'Receiver'
export type End='A'|'B'
// Order is part of the permanent v1 printed format. Keep existing decoders.
export type Mill=['M',string,string,number,number,number,number,number,number,number,number,number,number,number,number,number,number,number,number]
export type Bend=['B',number,End,number,number,number,number,number,number,number,number,number,number,number,number]
export type Square=['S',End,number,number,number,number]
export type Data=Mill|Bend|Square
export type Heading={id:string,code:string,data:Data}
export type Metric={name:string,value:number,unit:'mm'|'°',digits:number}
export const round=(n:number)=>Math.round(n*10000)/10000+0
export const clockAt=(a:number)=>{
 const minutes=((Math.round(a*2)%720)+720)%720
 return (Math.floor(minutes/60)||12)+':'+String(minutes%60).padStart(2,'0')
}
export const num=(n:number,d=2)=>Number(n.toFixed(d)).toString()
export const deltaTube=(n:number)=>n===0?'At zero':(n>0?'Inside':'Outside')
export const spin=(n:number)=>Math.abs(n)<.005?'Keep roll':Math.abs(n)>=179.995?'Half turn':num(Math.abs(n))+'° '+(n<0?'CCW':'CW')
export const markSide=(id:string)=>{
 const single=id.startsWith('fc')?'steerer up':id.startsWith('fb')?'blade':id==='st'?'rear':'upper'
 const double=id==='fc'?'rear':id==='fcL'||id==='cbr'||id==='sbr'?'front':id.startsWith('fb')?'jig pair':'drive'
 return {single,double}
}
const mm=(name:string,value:number,digits=2):Metric=>({name,value,unit:'mm',digits})
const deg=(name:string,value:number):Metric=>({name,value,unit:'°',digits:2})
export function readingTargets(d:Data){
 if(d[0]==='B')return [mm('Bend start',d[4]),deg('Released bend',d[8]),mm('Pointer',d[5]),deg('Loaded bend',d[7]),mm('Centerline radius',d[6]),mm('Blank',d[13])]
 if(d[0]==='S')return [mm('Engagement',d[3],3),mm(d[2]?'Plug OD':'Socket ID',d[4],3),mm('Stop gap',d[5],3)]
 return [deg('Included angle',d[3]),deg('Off square',d[4]),mm('Hole saw',d[6],4),mm('Cutter offset',Math.abs(d[9])),mm('Axis to tip',Math.abs(d[10]))]
}
export function describe(d:Data){
 if(d[0]==='B'){
   const [,n,from,tips,start,pointer,clr,load,target,roll,stripe,die,lead,blank,calibrated]=d
   const feed=from+' '+(tips?'longest tip':'joint datum')+(lead?' + '+num(lead)+' mm lead':'')
   return {title:'Bend '+n,subtitle:'Feed from '+from,lead:spin(roll),focus:'Looking from '+from+' toward '+(from==='A'?'B':'A'),
    notes:['Reference '+feed+'. Mark from the feed edge of the blank.',
      (n===1?'Start with single stripe on top. ':'Turn relative to the previous setting. ')+'Single at '+clockAt(stripe)+' · die at '+clockAt(die)+'.',
      calibrated?'Linked die corrections included. Confirm tooling and material.':'Nominal bend. No die correction. Check springback on test stock.'],
    values:[mm('Bend start',start),mm('Pointer',pointer),deg('Loaded bend',load),deg('Released bend',target),mm('Centerline radius',clr),mm('Blank',blank)]}
 }
 if(d[0]==='S'){
    const [,end,plug,engagement,diameter,gap]=d
    return {title:'End '+end+' · Square cut',subtitle:plug?'Plug':'Socket',lead:'No hole saw',focus:plug?'Tube slides over plug':'Tube goes into socket',
       notes:['Check overlap from the square end to the '+(plug?'hidden tip':'socket mouth')+'.','Verify fit through the full engagement before assembly.'],
       values:readingTargets(['S',end,plug,engagement,diameter,gap])}
 }
 const [,tag,joint,included,off,rise,saw,single,double,offset,axis,move,roll,bent,min,max,manual,relief,reverse]=d
 const end=tag[0],toward=end==='A'?'B':'A'
 const lead=off<.005?bent?'Local straight level':'Level':(bent?'Local straight':'Free end')+(rise?' up':' down')
 const rotation=roll===999?'Align both stripes':spin(roll)
 const moveText=move===2?'Swap ends':move===1?'Keep this end':'Start here'
 const notes=[moveText+' · '+rotation+'. '+(reverse?'Tilt reverses. ':'')+
     (bent?'Use local marks. Never infer a roll across bends.':'Check both end marks.'),
    'From '+end+' toward '+toward+' · single '+clockAt(single)+' · double '+clockAt(double)+'.',
    (Math.abs(offset)<.005?'Cutter centered':'Cutter '+num(Math.abs(offset))+' mm '+(offset>0?'toward you':'away from you'))+
       ' · '+(Math.abs(axis)<.005?'axis at longest tip':'axis '+num(Math.abs(axis))+' mm '+deltaTube(axis).toLowerCase()+' longest tip')+'.']
 if(min||max)notes.push('Taper Ø'+num(min)+'–'+num(max)+' mm. Some handfile cleanup required.')
 if(manual)notes.push('Local section estimate. Verify against the actual joint and outline.')
 return {title:tag+' · '+atJoint(joint)+(relief?' relief':''),subtitle:'Spindle left · '+(bent?'local section':'end '+toward)+' to the right',lead,focus:'End '+end+' at the saw',
   notes,values:[deg('Included angle',included),deg('Off square',off),mm('Hole saw',saw,4),deg('Single stripe',single),deg('Double stripe',double)]}
}

const within=(n:unknown,lo=0,hi=100000)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi
const flag=(n:number)=>n===0||n===1
function valid(a:Heading){
 if(!a||typeof a.id!=='string'||!Object.hasOwn(names,a.id)||typeof a.code!=='string'||!/^([A-F0-9]{4}-){1}[A-F0-9]{4}$/.test(a.code))return false
 const d=a.data
 if(!Array.isArray(d))return false
 const end=(s:string)=>s==='A'||s==='B'
 if(d[0]==='S')return d.length===6&&end(d[1])&&flag(d[2])&&d.slice(3).every(n=>within(n))
 if(d[0]==='M')return d.length===19&&typeof d[1]==='string'&&/^[AB][1-9]?$/.test(d[1])&&typeof d[2]==='string'&&Object.hasOwn(joints,d[2])&&
    d.slice(3).every(n=>within(n,-100000))&&within(d[3],0,90.01)&&within(d[4],0,90.01)&&Math.abs(d[3]+d[4]-90)<.01&&
    [d[5],d[13],d[16],d[17],d[18]].every(flag)&&within(d[6],.001,1500)&&within(d[7],0,360)&&within(d[8],0,360)&&
    [0,1,2].includes(d[11])&&(d[12]===999||within(d[12],-180,180))&&within(d[14])&&within(d[15])
 return d[0]==='B'&&d.length===15&&Number.isInteger(d[1])&&within(d[1],1,99)&&end(d[2])&&flag(d[3])&&
    d.slice(4).every((v,i)=>within(v,i===5?-180:0))&&d[4]<=d[13]&&d[5]<=d[13]&&within(d[7],0,180)&&within(d[8],0,180)&&within(d[9],-180,180)&&within(d[10],0,360)&&within(d[11],0,360)&&flag(d[14])
}
// The checksum catches incomplete scans and accidental edits. Anyone with
// the code can read it. Always compare to the current editor at the bench.
export function cardLink(a:Heading){
 if(!valid(a))return ''
 const payload=JSON.stringify([a.id,a.code,a.data])
 const bytes=btoa(payload).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 return viewer+'#1.'+bytes+'.'+stamp(payload).slice(0,8)
}
export function readLink(hash:string):Heading|undefined{
 try{
   if(hash.length>768||!/^#1\.[a-zA-Z0-9_-]+\.[0-9a-f]{8}$/.test(hash))return
   const [,bytes,check]=hash.split('.')
   const payload=atob(bytes.replaceAll('-','+').replaceAll('_','/'))
   if(stamp(payload).slice(0,8)!==check)return
   const [id,code,data]=JSON.parse(payload),a={id,code,data}
   if(valid(a)&&cardLink(a)===viewer+hash)return a
 }catch{}
}
