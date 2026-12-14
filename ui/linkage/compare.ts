import {csv} from '../output/csv'
import {Axis,Study,Reading,Row,Maybe,Report,val} from './model'

type Field={label:string,unit:string,read:(q:Row)=>Maybe,tol:number}
export const compareFields={
 shock:{label:'Shock',unit:'mm',read:q=>q.s,tol:.1},
 travel:{label:'Wheel travel',unit:'mm',read:q=>q.travel,tol:.1},
 dx:{label:'Axle ΔX',unit:'mm',read:q=>q.dx,tol:.1},
 lr:{label:'Leverage',unit:'×',read:q=>q.lr,tol:.01},
 squat:{label:'Anti-squat',unit:'%',read:q=>q.normcalc?q.normcalc.squat:q.force.drive?.squat,tol:.5},
 rise:{label:'Anti-rise',unit:'%',read:q=>q.normcalc?q.normcalc.rise:q.force.rise,tol:.5},
 growth:{label:'Chain growth',unit:'mm',read:q=>q.force.drive?.growth,tol:.1},
 kick:{label:'Kickback',unit:'°',read:q=>q.force.drive?.kick,tol:.1},
 x:{label:'Axle X',unit:'mm',read:q=>q.points.R[0],tol:.1},
 y:{label:'Axle Y',unit:'mm',read:q=>q.points.R[1],tol:.1},
 cx:{label:'IC X',unit:'mm',read:q=>q.ic?.[0],tol:.5},
 cy:{label:'IC Y',unit:'mm',read:q=>q.ic?.[1],tol:.5},
 path:{label:'Path length',unit:'mm',read:q=>q.path,tol:.1},
 center:{label:'BB to axle Δ',unit:'mm',read:q=>q.lengthChange,tol:.1},
 pathLr:{label:'Path LR',unit:'×',read:q=>q.pathLr,tol:.01}
} satisfies Record<string,Field>
export type Key=keyof typeof compareFields
export type Measure={probe:Reading,source:Partial<Record<Key,number>>}
export type Diff={at:number,id:Key,given:number,calc:Maybe,delta:Maybe,outside:boolean}
export const fieldKeys=Object.keys(compareFields) as Key[]
export const checkHeader=(axis:Axis)=>['at',axis.startsWith('shock')?'travel':'shock','dx','lr','squat','rise','growth','kick','fork']
const names:Record<string,string>={
 shocktravel:'shock',shockcompression:'shock',compression:'shock',shockstroke:'shock',shockposition:'shock',stroke:'shock',
 wheeltravel:'travel',reartravel:'travel',verticaltravel:'travel',verticalwheeltravel:'travel',rearwheeltravel:'travel',
 shockpercent:'shockPercent',travelpercent:'travelPercent',wheelpercent:'travelPercent',axledx:'dx',axledeltax:'dx',axlex:'x',axley:'y',
 leverage:'lr',leverageratio:'lr',verticallr:'lr',verticalleverage:'lr',motionratio:'lr',antisquat:'squat',as:'squat',antirise:'rise',ar:'rise',
 chaingrowth:'growth',pedalkickback:'kick',kickback:'kick',forktravel:'fork',forkcompression:'fork',icx:'cx',icy:'cy',
 pathlength:'path',pathlr:'pathLr',bbtoaxledelta:'center',position:'at'
}
function column(raw:string,axis:Axis,center:boolean){
 if(/^[A-N]_[XY]_mm$/i.test(raw))return 'pivot'
 const key=raw.toLowerCase().replaceAll('δ','delta').replace(/\[[^\]]*\]|\([^)]*\)/g,'').replace(/(?:\s|_)(?:mm|deg|degrees|pct|percent)$/,'').replace(/[^a-z]/g,'')
 let id=Object.hasOwn(names,key)?names[key]:key
 if(center&&id==='growth')id='center'
 if((raw.includes('%')||/(?:pct|percent)$/i.test(raw))&&['travel','shock'].includes(id))id+='Percent'
 const check=id==='at'?axis:id
 const expected=check.endsWith('Percent')?'%':fieldKeys.includes(check as Key)?compareFields[check as Key].unit:check==='fork'?'mm':''
 const tag=raw.match(/[\[(]([^\])]+)[\])]/)?.[1].trim().toLowerCase()
 const allowed:Record<string,string[]>={mm:['mm'],'%':['%','percent','pct'],'°':['deg','°','degrees'],'×':['x','×','ratio','-','1','mm/mm']}
 if(expected&&tag&&!allowed[expected].includes(tag))throw Error('Check units in “'+raw.slice(0,36)+'”. Expected '+expected+'.')
 return id
}
// Quoted fields support CSV exports. Comma decimals require tab or semicolon separators.
export function split(line:string,sep:string){
 let q=false,s='',cells:string[]=[]
 for(let i=0;i<line.length;i++){
   if(line[i]==='"'){
    if(q&&line[i+1]==='"'){s+='"';i++}else q=!q
   }else if(line[i]===sep&&!q){cells.push(s.trim());s=''}
   else s+=line[i]
 }
 if(q)throw Error('Unclosed quote in the pasted table.')
 return [...cells,s.trim()]
}
export const tableLimit=4*1024*1024
/** Local text tables only. Exporters on Windows may include a UTF-16 BOM. */
export async function readReferenceFile(file:File){
 const size=file.size
 if(!size||size>tableLimit)throw Error('Choose a nonempty CSV, TSV or text file up to 4 MB.')
 const bytes=new Uint8Array(await file.arrayBuffer())
 const utf16=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':undefined
 let text:string
 try{text=new TextDecoder(utf16||'utf-8',{fatal:true}).decode(bytes)}
 catch{throw Error('Save the table as UTF-8 or UTF-16 text with a byte order mark.')}
 if(!text.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text))throw Error('Choose a plain-text CSV or TSV. Export spreadsheets as text first.')
 return text.replace(/\r\n?/g,'\n')
}
export function summarizeDeltas(items:Diff[]){
 return fieldKeys.flatMap(id=>{
   const all=items.filter(k=>k.id===id)
   if(!all.length)return []
   const valid=all.filter((q):q is Diff&{delta:number}=>q.delta!=null&&Number.isFinite(q.delta))
   const peak=valid.length?valid.reduce((a,b)=>Math.abs(b.delta)>Math.abs(a.delta)?b:a):null
   const mean=valid.length?valid.reduce((s,x)=>s+Math.abs(x.delta)/valid.length,0):null
   return [{id,valid,peak,mean,missing:all.length-valid.length,review:all.filter(q=>q.outside).length,total:all.length}]
 })
}
export function parseReadings(text:string,axis:Axis,center=false){
 if(text.length>tableLimit)throw Error('Compare a table up to 4 MB at a time.')
 const lines=text.trim().split(/\r\n?|\n/).map(x=>x.trimEnd()).filter(s=>s.trim()&&!s.trim().startsWith('#'))
 if(!lines.length)throw Error('Paste one or more readings.')
 const sep=lines[0].includes('\t')?'\t':lines[0].includes(';')?';':','
 if(lines.length>513)throw Error('Compare 1 to 512 rows at a time.')
 const rows=lines.map(line=>split(line,sep))
 const number=(s:string)=>{
   const value=(sep===','?s:s.replace(',','.')).replace(/[°%×]$/,'').trim()
   return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)?Number(value):NaN
 }
 const header=!Number.isFinite(number(rows[0][0]))
 const keys=(header?rows.shift()!:checkHeader(axis)).map(raw=>column(raw,axis,center))
 const pos=keys.includes('at')?keys.indexOf('at'):keys.indexOf(axis)
 if(pos<0)throw Error('No column for the chosen horizontal axis. Use an “at” column or select the matching axis.')
 if(rows.length<1||rows.length>512)throw Error('Compare 1 to 512 rows at a time.')
 const seen=new Set<string>()
 for(const key of keys){
   if(!fieldKeys.includes(key as Key)&&!['fork','at','travelPercent','shockPercent'].includes(key))continue
   if(seen.has(key))throw Error('Repeated column for '+key+'.')
   seen.add(key)
 }
 const unknown=keys.filter(k=>!seen.has(k))
 const readings=rows.map((cells,j):Measure=>{
   const n=j+1+(header?1:0),entered=number(cells[pos]??''),at=entered<0&&entered>=-1e-8?0:entered
   if(!cells[pos]||!Number.isFinite(at)||at<0)throw Error('Check the reference position on line '+n+'.')
   if(cells.length>keys.length)throw Error('Too many fields on line '+n+'. Check separators and units.')
   if(/[°×]$/.test(cells[pos])||cells[pos].endsWith('%')&&!axis.endsWith('Percent'))throw Error('Reference units do not match the chosen axis on line '+n+'.')
   const probe:Reading={axis,at},source:Measure['source']={}
   cells.forEach((raw,i)=>{
    const k=keys[i]
    if(i===pos||!seen.has(k)||!raw||/^(—|-|n\/?a|null)$/i.test(raw))return
    const unit=k==='fork'?'mm':k.endsWith('Percent')?'%':k==='at'?'':compareFields[k as Key].unit
    if(/[°×%]$/.test(raw)&&!raw.endsWith(unit))throw Error('Check units for '+k+' on line '+n+'.')
    const v=number(raw)
    if(!Number.isFinite(v))throw Error('Check '+k+' on line '+n+'.')
    if(k==='fork')probe.fork=v
    else if(fieldKeys.includes(k as Key)&&k!==axis)source[k as Key]=v
   })
   if(!Object.keys(source).length)throw Error('Give at least one reading besides the position on line '+n+'.')
   return {probe,source}
 })
 return {readings,unknown}
}
export function differences(inputs:Measure[],rows:Row[]):Diff[]{
 if(inputs.length!==rows.length)throw Error('The number of solved positions changed.')
 return inputs.flatMap(({probe,source},i)=>Object.entries(source).map(([key,given])=>{
    const id=key as Key,f=compareFields[id],calc=f.read(rows[i]),delta=calc==null?null:calc-given
    return {at:probe.at,id,given,calc,delta,outside:delta==null||Math.abs(delta)>f.tol+1e-8}
 }))
}
export function comparisonCsv(axis:Axis,items:Diff[],normcalc=false){
 return csv({title:'Suspension comparison',columns:[axis,'Channel','Unit','Reference','Velodraft','Difference','Threshold','Review',...normcalc?['Force convention']:[]],rows:items.map(k=>{
  const f=compareFields[k.id]
  return [k.at,f.label,f.unit==='%'?'pp':f.unit,k.given,k.calc,k.delta,f.tol,k.calc==null?'Unavailable':k.outside?'Review':'Within',...normcalc?['NormCalc']:[]]
 })})
}
export function motionCsv({r,a}:Study){
 const columns=['shock [mm]','shockPercent','travel [mm]','travelPercent','dx [mm]','lr','squat [%]','rise [%]','growth [mm]','kick [deg]','fork [mm]',
  'path [mm]','pathLr','center [mm]','axle_x [mm]','axle_y [mm]','ic_x [mm]','ic_y [mm]','eye [mm]','ground_leverage','chain_tangent_delta_mm','chain_wrap_delta_mm','hub_takeup_mm',
  'shock_force_N','wheel_force_N','wheel_rate_N_per_mm','bb_height_mm','head_angle_deg','seat_angle_deg','reach_mm','stack_mm','wheelbase_mm','trail_mm','pedal_clearance_mm','pitch_deg',
  'layout','rated_stroke_mm','sag_percent','ring_T','cog_T','chain_pitch_mm','chain_route','idler_T','idler_under','freehub','brake','CG_height_mm','CG_X_mm','CG_model','ground','fork_reference','fork_sag_mm','fork_stroke_mm','rear_radius_mm','front_radius_mm','spring','rate_N_per_mm','preload_mm',
  ...r.nodes.filter(n=>n.id!=='R').flatMap(n=>['pivot_'+n.id+'_x_mm','pivot_'+n.id+'_y_mm']),
  ...r.gears.flatMap(k=>['AS_'+k.cog+'T_pct','kick_'+k.cog+'T_deg'])]
 const b=r.setup
 const rows=r.rows.map((q,i)=>{
   const g=q.ground,f=q.force,d=f.drive
   return [q.s,100*q.s/r.stroke,q.travel,100*q.travel/r.travel,q.dx,q.lr,d?.squat,f.rise,d?.growth,d?.kick,g.fork,q.path,q.pathLr,q.lengthChange,...q.points.R,q.ic?.[0],q.ic?.[1],q.eye,
    f.groundLr,d?.tangent,d?.wrap,d?.wind,f.shockForce,f.wheelForce,q.rate,g.bb,g.head,g.seat,g.reach,g.stack,g.wheelbase,g.trail,g.pedal,g.pitch,
    a.layout,r.stroke,a.sag,b.ring,a.cog,b.pitch,a.chain,b.points.I?a.idlerTeeth:null,b.points.I?String(a.under):null,a.hub,a.brake,a.cgHeight,a.cgX,a.center,a.reference,a.fork,b.forkSag,b.forkTravel,b.rearRadius,b.frontRadius,a.spring,a.spring==='coil'?a.rate:null,a.spring==='coil'?a.preload:null,
    ...r.nodes.filter(n=>n.id!=='R').flatMap(n=>q.points[n.id]),...r.gears.flatMap(k=>k.values[i])]
 })
 return csv({title:'Suspension curves',columns,rows},10)
}
