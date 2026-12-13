// Two explicit geometric reference conventions for comparing published plots.
// This is a direct chain, fixed front axle and brake mounted on the axle carrier.
// No attempt to predict spring, braking dynamics, idler or rider movement.
import {sweep,distance} from './motion.mjs'
const dot=([x,y],[a,b])=>x*a+y*b
const diff=([x,y],[a,b])=>[x-a,y-b]
const shift=([x,y],[a,b],v)=>[x+v*a,y+v*b]
const normal=([x,y])=>[-y,x]
const bounds={ring:[16,80],cog:[8,65],wheelbase:[700,2000],height:[300,2000],rearRadius:[180,550],frontRadius:[180,550]}
export function checkSetup(input){
 const p={}
 for(const [k,[min,max]] of Object.entries(bounds)){
  const v=input?.[k]
  if(!Number.isFinite(v)||v<min||v>max||(['ring','cog'].includes(k)&&!Number.isInteger(v)))
   throw new RangeError('Check '+k+' ('+min+' to '+max+'). Use whole teeth.')
  p[k]=v
 }
 if(!['level','fixed'].includes(input.reference))throw new RangeError('Choose a percentage reference.')
 return {...p,reference:input.reference}
}
const pitchRadius=t=>12.7/(2*Math.sin(Math.PI/t))
export function construction(position,initial,setup){
 const {rearRadius:r,frontRadius:f,wheelbase,height,reference}=setup
 const {R,ic,lr,slope}=position
 const front=[initial.R[0]+wheelbase,initial.R[1]+f-r]
 const [dx,dy]=diff(front,R),centers=Math.hypot(dx,dy)
 if(dx<=0||centers<=r+f)throw new RangeError('Wheels overlap or are in reverse order. Check radii and wheelbase.')
 // External common tangent of the tires, including different wheel sizes.
 const tilt=reference==='level'?Math.atan2(dy,dx)-Math.asin((f-r)/centers):0
 const u=[Math.cos(tilt),Math.sin(tilt)],v=normal(u)
 const backPatch=shift(R,v,-r),frontPatch=shift(front,v,-f)
 const delta=diff(frontPatch,backPatch)
 const span=dot(delta,u),offset=dot(delta,v)
 const target=shift(frontPatch,v,height)
 const rearPitch=pitchRadius(setup.cog),frontPitch=pitchRadius(setup.ring)
 const length=Math.hypot(...R)
 if(length<=rearPitch+frontPitch||R[0]>=0)throw new RangeError('Check the BB, rear axle and sprocket sizes. The rear wheel must trail the BB.')
 // The normal of the upper, taut chain run. n.R + rearPitch = frontPitch.
 const a=Math.atan2(-R[1],-R[0])-Math.asin((rearPitch-frontPitch)/length)
 const n=[-Math.sin(a),Math.cos(a)]
 const rearTangent=shift(R,n,rearPitch),frontTangent=shift([0,0],n,frontPitch)
 // Axis normal to the axle path, also the axle-to-IC line. Form the
 // projection using inverse distance so parallel lines have a finite limit.
 const d=[lr,-slope], driveInv=dot(n,d)/rearPitch
 const drivePoint=Math.abs(driveInv)<1e-12?null:shift(R,d,1/driveInv)
 const rate=(dir,inv)=>{
  if(Math.abs(dot(dir,u))<1e-10*Math.hypot(...dir))return null
  const h=span*(dot(dir,v)+r*inv)/dot(dir,u)-offset
  return Number.isFinite(h)?100*h/height:null
 }
 const squat=rate(d,driveInv)
 const rise=ic?rate(diff(ic,R),1):rate(d,0)
 return {squat,rise,span,offset,tilt,u,v,backPatch,frontPatch,front,target,
  rearTangent,frontTangent,drivePoint,rearPitch,frontPitch}
}

export function study(input,setup){
 const m=sweep(input),config=checkSetup(setup)
 function analyze(p){
  const {squat,rise}=construction(p,m.top,config)
  return {...p,squat,rise}
 }
 const rows=m.rows.map(analyze)
 return {...m,config,rows,top:rows[0],bottom:rows.at(-1),
  at:s=>analyze(m.at(s)),byTravel:y=>analyze(m.byTravel(y))}
}
