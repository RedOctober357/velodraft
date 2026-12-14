import {Arm,pathKey} from './linkage/members'
import {armNeed} from './rack'
import {Scene,Schedule,profile,Pattern,shopName} from './types'
import {endNames,checkProfile} from './stock'
import {needsMove,roughLength,stateName} from './stockFit'

export type LengthRow=ReturnType<typeof tubeLengths>
export function tubeLengths(scene:Scene,id:string,sc?:Schedule){
 const m=scene.s.tubes[id],t=profile(scene.doc.design,id),plan=m.stock_plan
 const ends=endNames(scene,id)
 const notches=[!!m.target_a,!!m.target_b]
 const count=notches.filter(Boolean).length
 const fixed=id==='ht'||id==='bb'
 const fittings=scene.s.stayJoints?.filter(j=>j.spec.id===id)||[]
 const datum=!fixed&&((id==='cs'||id==='csL'||id==='ss'||id==='ssL')&&notches.some((n,i)=>!n&&!fittings.some(j=>j.spec.end===(i?'B':'A')))||
   id==='dt'&&!notches[0]||id==='st'&&!notches[0])
 const formed=m.form_ok,valid=formed&&m.pattern_ok&&m.blank>0
 const tips=valid?m.blank:null
 const root=valid?m.length-plan.deep_a-plan.deep_b:null
 const span=root!=null&&root>=0?root:null
 const ready=valid&&sc&&!sc.error&&!sc.provisional
 const rough=ready?roughLength(sc):null
 const warning=!formed?'Bends':!valid?fittings.some(j=>j.holds.length)?'Joint':'Contour':root!=null&&root<0?'Overlapping cuts':checkProfile(t,m)||(
    sc?.stockWarning?'Short stock':sc?.cropWarning?'Crop':needsMove(sc?.placement)?stateName(sc!.placement!):sc?.error||sc?.provisional?'Schedule':'')
 const status=warning?'Review':datum?'Datum':fixed?'Fixed':!sc?'…':''
 return {id,name:shopName(id),chord:m.chord,developed:formed?m.length:null,tips,span,rough,
  a:valid&&notches[0]?plan.deep_a-m.trim_a:null,b:valid&&notches[1]?plan.deep_b-m.trim_b:null,
  usable:t.stock>0?plan.usable:null,stock:t.stock>0?t.stock:null,
  trimA:valid?m.trim_a:null,trimB:valid?m.trim_b:null,deepA:valid?plan.deep_a:null,deepB:valid?plan.deep_b:null,
  ends,notches,count,fixed,datum,status,warning,bent:m.bends.length>0,valid}
}

// The physical first and second ends can be B and C (or R and F).
// A held target must never leak a plausible finished length into a cut list.
export function armLengths(m:Arm):LengthRow{
 const id=pathKey(m),[a,b]=m.cuts.map(q=>q.contact),req=armNeed(m)
 const valid=!!(m.wrapReady&&a&&b),warning=req.reason||''
 return {id,name:shopName(id),chord:m.chord,developed:m.developed,tips:valid?m.tipSpan:null,span:valid?m.rootSpan:null,
   rough:m.roughCut,a:valid?a!.root-a!.tip:null,b:valid?b!.root-b!.tip:null,
   usable:null,stock:null,trimA:valid?a!.tip:null,trimB:valid?b!.tip:null,deepA:valid?a!.root:null,deepB:valid?b!.root:null,
   ends:['Pivot '+m.code[0],'Pivot '+m.code[1]],notches:[true,true],count:2,fixed:false,datum:false,
   status:warning?'Hold':'Mock-up',warning,bent:m.bends.length>0,valid}
}

// A direct caliper reading along one straight generator is distinct from
// the difference between extrema that may occur on opposing sides.
export function stripeLengths(row:LengthRow,patterns:Pattern[]){
 if(!row.valid||row.bent||!row.count||row.developed==null||row.datum)return
 const pats=patterns.filter(p=>p.id===row.id)
 if(pats.length!==row.count||pats.some(p=>p.issue||p.approximation||p.cone||p.points.length<5))return
 return [0,.25,.5,.75].map(position=>row.developed!-pats.reduce((sum,p)=>sum+p.points[Math.round(position*(p.points.length-1))][1],0))
}
