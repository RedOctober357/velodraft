import example from './reference/trail-29.json' with {type:'json'}
import {checkDesign,keys} from './motion.mjs'
import {checkSetup,study} from './analysis.mjs'

export function sample(){
 const g=example.hard_points_mm
 const parts={A:g.main_pivot,B:g.horst_pivot,C:g.seatstay_rocker_pivot,D:g.rocker_pivot,
  E:g.shock_frame_mount,F:g.shock_rocker_mount,R:g.rear_axle,stroke:example.shock_mm.stroke}
 const {bike,drivetrain}=example
 return {parts:checkDesign(parts),settings:checkSetup({
  ring:drivetrain.chainring_teeth,cog:drivetrain.cog_teeth,
  rearRadius:bike.wheel_radius,frontRadius:bike.wheel_radius,height:bike.cog_height,
  wheelbase:bike.wheelbase,reference:'level'
 })}
}

export const measures={
 lr:['Leverage ratio','×',3],squat:['Anti-squat','%',2],rise:['Anti-rise','%',2],
 dx:['Axle shift X','mm',2],lengthChange:['BB to axle change','mm',2],s:['Compression','mm',2],
 travel:['Wheel travel','mm',2]
}
export function locate(m,basis,n){
 if(!['s','travel'].includes(basis))throw new RangeError('Use shock compression or vertical wheel travel.')
 return basis==='s'?m.at(n):m.byTravel(n)
}
export function compare(m,item){
 const {basis,position}=item
 const p=locate(m,basis,position),delta={},values={}
 for(const k of Object.keys(measures)){
  if(k===basis||item.values?.[k]==null)continue
  const number=item.values[k]
  if(!Number.isFinite(number)||Math.abs(number)>1e5)throw new RangeError('Check the '+measures[k][0]+' reading.')
  values[k]=number
  delta[k]=p[k]===null?null:p[k]-number
 }
 if(!Object.keys(values).length)throw new RangeError('Enter at least one curve reading at this position.')
 return {entry:{basis,position,values},p,delta}
}

export const format='velodraft.horst-study/1'
export function restore(text){
 if(text.length>256000)throw new RangeError('Study is larger than 256 KB.')
 let d
 try{d=JSON.parse(text)}catch{throw new RangeError('Open a study saved by this page.')}
 if(d?.format!==format||!Array.isArray(d.readings)||d.readings.length>200)
  throw new RangeError('Choose a Velodraft Horst study with up to 200 readings.')
 const m=study(d.parts,d.settings)
 const source=d.source&&d.readings.length?study(d.source.parts,d.source.settings):m
 const readings=d.readings.map(r=>compare(source,r).entry)
 const snapshot=source===m?{}:{source:{parts:source.design,settings:source.config}}
 return {parts:m.design,settings:m.config,readings,...snapshot}
}

export function coordinates(p){
 return keys.flatMap(k=>p[k])
}

// Each row includes the assumptions needed to reproduce its percentages.
// The only text field comes from the two validated reference modes.
export function curveCSV(m){
 const p=m.config
 const header=['shock_compression_mm','wheel_vertical_mm','leverage_dY_dS','axle_delta_x_mm','axle_x_mm','axle_y_mm',
  'bb_axle_delta_mm','anti_squat_pct','anti_rise_pct','ic_x_mm','ic_y_mm','eye_distance_mm',
  'reference','ring_T','cog_T','cg_height_mm','top_wheelbase_mm','rear_radius_mm','front_radius_mm','stroke_mm',
  ...keys.flatMap(k=>[k+'_x0_mm',k+'_y0_mm'])]
 const rows=m.rows.map(t=>[t.s,t.travel,t.lr,t.dx,...t.R,t.lengthChange,t.squat,t.rise,...(t.ic??[null,null]),t.eye,
  p.reference,p.ring,p.cog,p.height,p.wheelbase,p.rearRadius,p.frontRadius,m.stroke,...coordinates(m.design)])
 return [header,...rows].map(row=>row.map(t=>typeof t==='number'?Number(t.toFixed(9)):t).join(',')).join('\r\n')+'\r\n'
}
