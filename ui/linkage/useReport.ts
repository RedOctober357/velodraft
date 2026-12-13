import {report} from './connect'
import {useState,useEffect} from 'react'
import type {Doc} from '../types'
import {Report} from './model'
import {errorText} from '../bridge'

export const packetMotion=(doc:Doc,gears=false)=>doc.design.linkage?report(doc,{gears}):Promise.resolve(undefined)
export function usePacketMotion(doc:Doc,gears=false){
 const [state,set]=useState<{doc:Doc,motion?:Report,error?:string}>()
 useEffect(()=>{
  let live=true
  if(doc.design.linkage)packetMotion(doc,gears).then(motion=>{if(live)set({doc,motion})}).catch(e=>{if(live)set({doc,error:errorText(e)})})
  return()=>{live=false}
 },[doc,gears])
 return state?.doc===doc?state:{motion:undefined,error:undefined}
}
