import type {Pattern,GuideOptions,Schedule,Unit} from './types'
import {compactU,fmtU} from './math'

/** All stations below are axial millimeters measured into stock from the joint.
 * Keep the drawing, guide preview and placement instructions on the same datum. */
export function atEnd(p:Pattern,d:number){
 return {h:p.height+2*d*p.stock.heightRate,w:p.breadth+2*d*p.stock.widthRate,...p.stock.flatH||p.stock.flatW?{corner:p.height/2-(p.stock.flatH||0)}:{}}
}
export const stampLabel=(p:Pattern,options:GuideOptions)=>!options.ring&&options.body>=20?p.guideId:''
export const usableGrip=(p:Pattern)=>Math.max(0,p.stock.run-p.hi)
export const wrapLand=(p:Pattern,requested=37)=>Math.min(requested,usableGrip(p))
export const wrapIssue=(p:Pattern)=>p.issue||(usableGrip(p)<5-1e-6?'Less than 5 mm of straight, matching stock remains for the back of this template. Check the bend and taper.':'')
export function fromBlank(sc:Schedule|undefined,end:string,behindTip:number){
 if(!sc||sc.error||sc.provisional)return null
 const tip=end==='A'?sc.tipAFromEdge:sc.tipBFromEdge
 return tip==null?null:tip+behindTip
}
export const needsSplit=(p:Pattern)=>p.stock.heightRate<0||p.stock.widthRate<0
export const outlineSize=({h,w,corner}:{h:number,w:number,corner?:number},gap=0,u:Unit='mm',digits=2)=>corner==null&&Math.abs(h-w)<1e-6?'Ø '+fmtU(h+2*gap,u,digits):fmtU(h+2*gap,u,digits)+' × '+fmtU(w+2*gap,u,digits)+(corner==null?'':' R'+compactU(corner+gap,u,digits))
export function guideFit(p:Pattern,opt:GuideOptions,u:Unit='mm',digits=2){
 const available=usableGrip(p)
 const maximum=Math.min(180,Math.floor((available+1e-7)*100)/100)
 const back=opt.ring?0:p.hi+opt.body
 const over=!opt.ring&&opt.body>available+1e-6
 const split=!opt.ring&&!opt.split&&needsSplit(p)
 const varies=!!(p.stock.heightRate||p.stock.widthRate)
 const at=atEnd(p,back)
 const profile=p.stock.run<p.straight-1e-6?'profile change':'bend or end'
 const size=opt.ring?9:back-p.lo
 const action=!opt.ring&&!p.issue&&maximum>=5&&(over||split)?{
   label:over?(split?'Use split pair · ':'Use ')+compactU(maximum,u,digits)+' '+u+' grip':'Use split pair',
   options:{...opt,body:over?maximum:opt.body,split:split||opt.split}
 }:undefined
 return {maximum,available,at,back,size,over,split,varies,profile,action}
}
