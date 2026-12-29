// Coordinates are in mm. +X is forward, +Y is up, +Z is toward the drive side.
// Axial spans are projections on the frame plane, between the actual probe
// stations. No nominal station or unentered gauge value acts as a measurement.
export const gaugeFields=[
 ['zero','BB plane height'],['headBottom','Lower head center'],['headTop','Upper head center'],['headSpan','Head gauge span'],
 ['seatBottom','Lower seat center'],['seatTop','Upper seat center'],['seatSpan','Seat gauge span'],
 ['left','Non-drive hub face'],['right','Drive hub face'],['width','Caliper spacing'],
 ['xStep','Drive end forward'],['yStep','Drive end higher']
] as const
export type GaugeKey=typeof gaugeFields[number][0]
export type Readings=Partial<Record<GaugeKey,number>>
export type Alignment={mode:'center'|'driveUp'|'nonDriveUp',tolerance:number,angle:number,values:Readings}
export type AlignmentEntry={id:string,bike:string,base:string,at:number,name:string,data:Alignment}
export const initial=():Alignment=>({mode:'center',tolerance:.25,angle:.1,values:{}})
export const gaugeNames=Object.fromEntries(gaugeFields) as Record<GaugeKey,string>
export type Finding={id:string,name:string,value?:number,target:number,delta?:number,angle:boolean,limit:number,status:'Unmeasured'|'Within'|'Review'|'Check inputs',why:string}
export const modeNames={center:'Signed from BB plane',driveUp:'Drive side up',nonDriveUp:'Non-drive side up'}
export const isCenter=(k:GaugeKey)=>['headBottom','headTop','seatBottom','seatTop','left','right'].includes(k)
const angle=(rise:number,run:number)=>Math.atan2(rise,run)*180/Math.PI
const has=(v:number|undefined):v is number=>v!==undefined&&Number.isFinite(v)
export function validReading(key:GaugeKey,value:number,mode:Alignment['mode']){
 if(!Number.isFinite(value)||Math.abs(value)>5000)return false
 if(key==='headSpan'||key==='seatSpan'||key==='width')return value>0
 if(isCenter(key)&&mode!=='center'||key==='zero')return value>=0
 return true
}
export function validEntry(entry:AlignmentEntry){
 const a=entry?.data
 return typeof entry?.name==='string'&&typeof entry.bike==='string'&&typeof entry.base==='string'&&
  typeof entry.id==='string'&&Number.isFinite(entry.at)&&!!a&&typeof a.mode==='string'&&Object.hasOwn(modeNames,a.mode)&&
  a.tolerance>=.0001&&a.tolerance<=20&&a.angle>=.0001&&a.angle<=10&&Number.isFinite(a.tolerance)&&Number.isFinite(a.angle)&&
  !!a.values&&typeof a.values==='object'&&!Array.isArray(a.values)&&Object.entries(a.values).every(([k,v])=>
   Object.hasOwn(gaugeNames,k)&&validReading(k as GaugeKey,v,a.mode))
}
export function evaluateAlignment(a:Alignment,nominal:number){
 const v=a.values,findings:Finding[]=[],errors:string[]=[]
 const wrong=gaugeFields.filter(([k])=>v[k]!==undefined&&!validReading(k,v[k]!,a.mode))
 if(wrong.length)errors.push('Check '+wrong.map(f=>f[1]).join(', ')+'.')
 if(!has(a.tolerance)||a.tolerance<.0001||a.tolerance>20||!has(a.angle)||a.angle<.0001||a.angle>10)errors.push('Review the inspection limits.')
 const read=(k:GaugeKey)=>v[k]!==undefined&&validReading(k,v[k]!,a.mode)?v[k]:undefined
 const zero=a.mode==='center'?0:read('zero'),sense=a.mode==='nonDriveUp'?-1:1
 const z=(k:GaugeKey)=>{
   const n=read(k)
   return has(n)&&has(zero)?(n-zero)*sense:undefined
 }
 const left=z('left'),right=z('right'),caliper=read('width'),x=read('xStep'),y=read('yStep')
 const distance=(l:GaugeKey,r:GaugeKey)=>{
   const d=read(r),n=read(l)
   return has(d)&&has(n)?(d-n)*sense:undefined
 }
 const span=distance('left','right')
 const flipped=has(span)&&span<=0
 const conflict=has(span)&&has(caliper)&&Math.abs(span-caliper)>a.tolerance+1e-9
 if(flipped)errors.push('Hub faces are reversed or coincident. Check drive side and table orientation.')
 else if(conflict)errors.push('Hub faces disagree with the caliper. Recheck both before using the rear readings.')
 const reference=has(span)?span:caliper
 const usable=!flipped&&!conflict&&has(reference)&&reference>0?reference:undefined
 const row=(id:string,name:string,value:number|undefined,why:string,degree=false,target=0,blocked=false)=>{
   const limit=degree?a.angle:a.tolerance,delta=has(value)?value-target:undefined
   const status=blocked?'Check inputs':!has(delta)?'Unmeasured':Math.abs(delta)>limit+1e-9?'Review':'Within'
   findings.push({id,name,value,target,delta,angle:degree,limit,status,why})
 }
 const note=zero==null?'Enter the BB reference height.':'Positive toward the drive side.'
 const axis=(head:boolean)=>{
   const l=head?'headBottom':'seatBottom',h=head?'headTop':'seatTop'
   const span=read(head?'headSpan':'seatSpan'),rise=distance(l,h),label=head?'Head':'Seat',id=head?'head':'seat'
   const lean=has(span)&&has(rise)?angle(rise,span):undefined
   row(l,label+' · lower center',z(l),note);row(h,label+' · upper center',z(h),note)
   row(id+'Lean',label+' axis lean',lean,lean==null?'Enter both centers and their projected span.':'Positive when the upper center leans drive side.',true)
   return lean
 }
 const head=axis(true),seat=axis(false)
 row('twist','Head minus seat lean',has(head)&&has(seat)?head-seat:undefined,'Difference in lateral lean between the two gauge axes.',true)
 const center=has(left)&&has(right)?(left+right)/2:undefined
 row('rear','Rear center offset',center,note,false,0,flipped||conflict)
 row('spacing','Rear spacing',reference,has(span)?'Difference between the installed hub faces.':caliper!=null?'Measured with the caliper.':'Enter both faces or a separate caliper width.',false,nominal,flipped||conflict)
 row('cross','Faces minus caliper',has(span)&&has(caliper)?span-caliper:undefined,'Independent spacing check at the same datums.',false,0,flipped)
 row('yaw','Rear axle yaw',has(usable)&&has(x)?angle(x,usable):undefined,'Plan view. Positive when the drive end is forward.',true,0,flipped||conflict)
 row('roll','Rear axle roll',has(usable)&&has(y)?angle(y,usable):undefined,'Rear view. Positive when the drive end is higher.',true,0,flipped||conflict)
 return {findings,errors,left,right,center,head,seat,span,usable,zero}
}
export type AlignmentReport=ReturnType<typeof evaluateAlignment>
