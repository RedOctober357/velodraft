import React,{createContext,useContext} from 'react'
import type {Edit,Study,Row,Pair,Frame,Gap} from './model'
import type {Patch} from '../types'
export const tabs=['Layout','Curves','Clearances','Hardware','Rockers','Arms','Pivot board','Targets','Check data'] as const
export type Tab=typeof tabs[number]|'Shock fit'
export type Session=Study&{
 tab:Tab,show:(tab:Tab)=>void,pin?:Study,compare:(data?:Study)=>void,
 point:string,pick:(point:string)=>void,step:number,setStep:(mm:number)=>void,
 row:Row,index:number,seek:(x:number)=>void,play:(on:boolean)=>void,playing:boolean,
 change:(patch:Edit)=>void,apply:(patch:Patch)=>void,move:(id:string,to:Pair)=>Promise<void>,
 editLayout:()=>void,busy:boolean,gap?:Gap,witness?:Frame,selectGap:(i:number)=>void
}
export const SessionContext=createContext<Session|null>(null)
export const useStudy=()=>useContext(SessionContext)!
