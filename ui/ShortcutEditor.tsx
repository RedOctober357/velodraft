import React,{useState} from 'react'
import {Eraser,Keyboard,RotateCcw} from 'lucide-react'
import {useV} from './studio'
import {Button,ModalBox,IconButton,Hint} from './Controls'
import {names,keyGroups,shortcuts,keyPress,bind,type Action} from './workKeys'
import './personal.css'
export function EditKeys(){
 const v=useV()
 return <Button icon={Keyboard} onClick={()=>v.setModal('shortcuts')}>Keyboard shortcuts</Button>
}
export function WorkKeys(){
 const v=useV()
 const keys=shortcuts(v.prefs.shortcuts)
 const [active,set]=useState<Action>(),[error,show]=useState('')
 const choose=(action?:Action)=>{set(action);show('')}
 const change=(action:Action,key:string)=>{
   try{
     const next=bind(keys,action,key)
     v.pref({shortcuts:next})
     choose()
   }catch(e){show((e as Error).message)}
 }
 return <ModalBox title="Keyboard shortcuts" extra="wk-modal" cycleTab foot={<>
   <Button icon={RotateCcw} onClick={()=>{v.pref({shortcuts:undefined});choose()}}>Restore defaults</Button>
   <div className="grow"/><Button kind="primary" onClick={v.dismiss}>Done</Button>
 </>}>
  <div className="pad stack wk-body">
   <Hint>Choose a command, then press a letter, 1–9 or Shift with a letter. Esc cancels. Editing text or a dimension keeps shortcuts inactive.</Hint>
   {Object.entries(keyGroups).map(([group,list])=><section key={group}>
    <h3>{group}</h3>
    {(Object.keys(list) as Action[]).map(k=><div className="wk-line" key={k}>
     <span>{names[k]}</span>
     <button className="wk-cap" aria-label={'Set shortcut for '+names[k]} aria-pressed={active===k}
       onClick={e=>{e.currentTarget.focus();choose(active===k?undefined:k)}}
       onBlur={()=>{if(active===k)choose()}}
       onKeyDown={e=>{
        if(!active||active!==k||e.key==='Tab')return
        e.stopPropagation();e.preventDefault()
        if(e.key==='Escape'){choose();return}
        if(e.repeat||e.nativeEvent.isComposing||['Shift','Control','Alt','Meta'].includes(e.key))return
        if(e.key==='Backspace'||e.key==='Delete'){change(k,'');return}
        const value=keyPress(e)
        if(!value)show('Use A–Z, 1–9 or Shift with a letter.')
        else change(k,value)
       }}>{active===k?'Press a key':keys[k]||'Set key'}</button>
     <IconButton title={'Clear shortcut for '+names[k]} disabled={!keys[k]} icon={Eraser} onClick={()=>change(k,'')}/>
     {active===k&&error&&<small role="alert">{error}</small>}
    </div>)}
   </section>)}
   <p>These choices stay on this PC. File commands, Ctrl+K search, Ctrl+Shift+K feedback and other Ctrl shortcuts stay available.</p>
  </div>
 </ModalBox>
}
