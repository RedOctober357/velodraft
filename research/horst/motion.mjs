// Offline comparison experiment. All points are in the fixed frame at top-out.
// Millimetres. X goes forward and Y goes up. Shock compression s drives the model.
export const keys=['A','B','C','D','E','F','R']
export const names=['Main pivot','Horst pivot','Seatstay to rocker','Rocker pivot','Frame shock eye','Rocker shock eye','Rear axle']
const add=([x,y],[a,b])=>[x+a,y+b]
const sub=([x,y],[a,b])=>[x-a,y-b]
const mul=([x,y],k)=>[x*k,y*k]
const turn=([x,y])=>[-y,x]
const dot=([x,y],[a,b])=>x*a+y*b
const cross=([x,y],[a,b])=>x*b-y*a
const norm=([x,y])=>Math.hypot(x,y)
export const distance=(a,b)=>norm(sub(a,b))
function requireThat(ok,reason){if(!ok)throw new RangeError(reason)}

// The signed area at top-out selects a unique assembly. Never switch branches
// to keep a curve going when the current linkage has reached its limit.
function circle(p,q,r,t,sign,role){
 const delta=sub(q,p), d=norm(delta)
 requireThat(sign!==0 && d>1e-7 && d>Math.abs(r-t)+1e-7 && d<r+t-1e-7,
  role+' cannot close or is at a toggle. Check the pivot positions and stroke.')
 const e=mul(delta,1/d)
 const along=((r-t)*(r+t)+d*d)/(2*d)
 const high=Math.sqrt((r-along)*(r+along))
 requireThat(high>1e-6,role+' is too close to a straight line.')
 return add(p,add(mul(e,along),mul(turn(e),sign*high)))
}

// Express an offset in the coordinates of a rigid segment. This preserves
// the two-dimensional axle offset even when the seatstay is rotating.
function attached(origin,end,point){
 const u=sub(end,origin), v=sub(point,origin)
 const k=dot(u,v)/dot(u,u), j=cross(u,v)/dot(u,u)
 return (a,b)=>{const w=sub(b,a);return add(a,add(mul(w,k),mul(turn(w),j)))}
}

export function checkDesign(input){
 const out={}
 for(const k of keys){
  const p=input?.[k]
  requireThat(Array.isArray(p)&&p.length===2&&p.every(t=>Number.isFinite(t)&&Math.abs(t)<=3000),
   'Enter both coordinates for '+k+' in mm, within ±3000.')
  out[k]=[...p]
 }
 const s=out.stroke=input.stroke
 requireThat(Number.isFinite(s)&&s>0&&s<=300,'Enter a shock stroke above 0 and at most 300 mm.')
 for(const [i,j] of ['AB','BC','CD','DF','DE','EF','AD','CF']){
  requireThat(distance(out[i],out[j])>0.1,i+' and '+j+' are coincident. Separate the two points.')
 }
 requireThat(s<distance(out.E,out.F),'Shock stroke must be shorter than the top-out eye distance.')
 return out
}

export function geometry(input){
 const design=checkDesign(input)
 const {A,B,C,D,E,F,R,stroke}=design
 const ab=distance(A,B),bc=distance(B,C),dc=distance(D,C)
 const df=distance(D,F),eye=distance(E,F)
 const shockSide=Math.sign(cross(sub(E,D),sub(F,D)))
 const staySide=Math.sign(cross(sub(C,A),sub(B,A)))
 const rocker=attached(D,F,C), seat=attached(B,C,R)
 const shockAt=s=>circle(D,E,df,eye-s,shockSide,'Shock and rocker')
 const rockerAt=s=>rocker(D,shockAt(s))
 // Over the rocker arc, AB and BC can lose closure between samples. Test
 // both extreme values of AC if the swept arc includes those directions.
 const start=sub(rockerAt(0),D), finish=sub(rockerAt(stroke),D)
 const arc=Math.atan2(cross(start,finish),dot(start,finish))
 const alongAD=sub(A,D)
 const onArc=v=>{
  const a=Math.atan2(cross(start,v),dot(start,v))
  return arc>0 ? a>0&&a<arc : a<0&&a>arc
 }
 for(const n of [-1,1]){
  const v=mul(alongAD,n*dc/norm(alongAD))
  if(onArc(v))circle(A,add(D,v),ab,bc,staySide,'Four-bar inside the travel range')
 }
 function at(s){
  requireThat(Number.isFinite(s)&&s>=0&&s<=stroke,'Reading outside the modeled shock stroke.')
  const f=shockAt(s),c=rocker(D,f)
  const b=circle(A,c,ab,bc,staySide,'Four-bar at '+s.toFixed(2)+' mm compression')
  const r=seat(b,c)
  // Differentiate the two circle constraints with respect to compression.
  const rockerSpeed=(s-eye)/cross(sub(f,D),sub(f,E))
  const dcVec=sub(c,D),abVec=sub(b,A),bcVec=sub(c,b)
  const cSpeed=mul(turn(dcVec),rockerSpeed)
  const bSpeed=mul(turn(abVec),dot(bcVec,cSpeed)/cross(abVec,bcVec))
  const seatSpeed=cross(bcVec,sub(cSpeed,bSpeed))/(bc*bc)
  const rSpeed=add(bSpeed,mul(turn(sub(r,b)),seatSpeed))
  requireThat(rSpeed.every(Number.isFinite)&&rSpeed[1]>1e-7,
   'Vertical axle travel reverses or stalls near '+s.toFixed(2)+' mm of compression. Check the shock mount and rocker.')
  const denom=cross(abVec,dcVec)
  const ic=Math.abs(denom)<ab*dc*1e-10?null:add(A,mul(abVec,cross(sub(D,A),dcVec)/denom))
  return {A,B:b,C:c,D,E,F:f,R:r,s,eye:eye-s,ic,dx:r[0]-R[0],travel:r[1]-R[1],
   lengthChange:norm(r)-norm(R),lr:rSpeed[1],slope:rSpeed[0]}
 }
 const top=at(0),bottom=at(stroke)
 requireThat(distance(top.B,B)<1e-6&&distance(top.C,C)<1e-6&&distance(top.R,R)<1e-6,
  'Cannot recover the original linkage at zero compression.')
 return {design,at,top,bottom,stroke,eye}
}

export function sweep(input){
 const m=geometry(input)
 const rows=Array.from({length:401},(_,i)=>m.at(m.stroke*(i/400)))
 const total=m.bottom.travel
 for(let i=1;i<rows.length;i++)requireThat(rows[i].travel>rows[i-1].travel,'Vertical wheel travel must increase throughout this study.')
 function byTravel(y){
  requireThat(Number.isFinite(y)&&y>=0&&y<=total,'Reading outside the modeled wheel travel.')
  if(y===0)return m.top
  if(y===total)return m.bottom
  let a=0,b=m.stroke
  for(let i=0;i<48;i++){
   const mid=(a+b)/2
   if(m.at(mid).travel<y)a=mid
   else b=mid
  }
  return m.at((a+b)/2)
 }
 const rearward=Math.max(0,...rows.map(t=>-t.dx))
 return {...m,total,rows,byTravel,rearward,mean:total/m.stroke,progress:100*(1-m.bottom.lr/m.top.lr)}
}
