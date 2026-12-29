import React,{useSyncExternalStore} from 'react'
import {Monitor,Moon,Sun} from 'lucide-react'
import {Segment} from './Controls'
import {useV} from './studio'
import type {Prefs} from './types'

let query:MediaQueryList|undefined
const systemTheme=()=>query??=window.matchMedia('(prefers-color-scheme: dark)')
function subscribe(notify:()=>void){
 const media=systemTheme()
 media.addEventListener('change',notify)
 return ()=>media.removeEventListener('change',notify)
}
const fixed=()=>()=>{}
const readDark=()=>systemTheme().matches
const readLight=()=>false

// Resolve the Windows preference for display only. Persist the user's choice
// even as the OS switches themes while a document is open.
export function useAppearance(theme:Prefs['theme']){
 const follows=theme==='system'
 const dark=useSyncExternalStore(follows?subscribe:fixed,follows?readDark:readLight,readLight)
 return theme==='dark'||dark?'dark':'light'
}

export function AppearanceChoice(){
 const {prefs,pref}=useV()
 return <>
  <h3>Appearance</h3>
  <Segment<Prefs['theme']> label="Appearance" className="appearanceChoice"
   value={prefs.theme==='system'||prefs.theme==='dark'?prefs.theme:'light'}
   options={[['light','Light',Sun],['dark','Dark',Moon],['system','Windows',Monitor]]}
   onChange={theme=>pref({theme})}/>
  <p>Choose Windows to follow your system theme. Drawings and print previews stay light.</p>
 </>
}
