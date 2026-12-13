import assert from 'node:assert/strict'
import {dist,sub,mul,unit,cos,sin,pt,O,dot,len,delta} from '../ui/math'
import {Schedule,TubeModel,V} from '../ui/types'
import {forming} from '../ui/scene/forming'
import {Basis,X,cross,transform} from '../ui/scene/model'
import {localViews} from '../ui/shop'

const epsilon=2e-5
export function checkStage(s:Schedule,t:TubeModel,die:number){
 const row=s.rows.at(-1)!
 const i=s.rows.length-1
 let err=0,n=0
 const check=(v:number)=>{
    err=Math.max(err,Math.abs(v));n++
    assert.ok(Math.abs(v)<epsilon,s.id+' from '+s.from+' by '+v)
 }
 const compare=(a:V,b:V)=>check(dist(a,b))
 const model=forming(s,i,die,2)
 const from=unit(sub(row.corner,row.start)),toward=unit(sub(row.center,row.start))
 // In the final position compare every independent solver station in the
 // machine basis. Include all earlier bends and both end allowances.
 const basis:Basis=[from,toward,cross(from,toward)]
 const axis:Basis=[X,pt(0,cos(die),sin(die)),pt(0,-sin(die),cos(die))]
 const local=localViews(t)
 for(const v of t.stations){
   const plane=local.plan(v.p)
   check(plane.y+v.p.z)
   const d=(s.from==='A'?v.d:t.length-v.d)+s.lead-s.trim
   check(model.position(d)-v.d)
   const q=model.at(d)
   compare(transform(axis,q.center),transform(basis,sub(v.p,row.start)))
   check(len(q.axis)-1);check(dot(q.edge,q.single));check(dot(q.axis,q.single))
   compare(cross(q.axis,q.single),q.edge)
 }
 let last=0
 for(let k=0;k<s.rows.length;k++){
   const r=s.rows[k]
   const before=forming(s,k,die,0),turned=forming(s,k,die,1),half=forming(s,k,die,1.5),final=forming(s,k,die,2)
   check(delta(before.stripe-last))
   check(delta(turned.stripe-last-turned.roll))
   check(delta(turned.stripe+r.blankClock-die))
   check(delta(final.stripe-turned.stripe))
   last=final.stripe
   for(const pose of [before,turned,half,final]){
     const start=pose.at(r.mark),end=pose.at(r.finish)
     compare(start.center,O);compare(start.axis,X)
     check(dist(end.center,pose.at(s.total).center)-(s.total-r.finish))
     check(dot(end.axis,X)-cos(pose.theta))
     check(dot(end.axis,axis[1])-sin(pose.theta))
     if(k>0){
       const a=pose.at(r.mark-.000001)
       compare(a.center,start.center)
       compare(a.single,start.single)
       compare(a.axis,start.axis)
     }
   }
 }
 return {err,n}
}
