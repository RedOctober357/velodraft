import React from 'react'
import {PackageOpen} from 'lucide-react'
import {Section,Hint} from './Controls'
import {useV} from './studio'
import {fmt,compact} from './math'
import type {Loadout} from './types'
import './loadout.css'

const modes:[Loadout,string][]=[['bike','Bike only'],['empty','Empty'],['packed','Packed']]
export function LoadoutPanel(){
 const v=useV(),estimate=v.s.weights.loadout
 const gear=v.s.mounts.some(m=>m.spec.enabled&&m.spec.cargo)
 const bags=v.s.bags.some(b=>b.spec.enabled)
 if(!estimate||(!gear&&!bags&&estimate.mode==='packed'))return null
 const hidden=(bags&&v.layer.bags===false)||(gear&&(v.layer.bottles===false||!v.layer.extras))
 const choose=(loadout:Loadout)=>{if(loadout!==estimate.mode)v.patch({loadout})}
 return <Section name="Bike loadout" icon={PackageOpen}>
   <div className="loadoutChoices" role="group" aria-label="Bike loadout">
     {modes.map(([mode,name])=><button type="button" key={mode} aria-pressed={estimate.mode===mode} data-grams={estimate[mode]}
        title={name+' · '+fmt(estimate[mode]/453.59237,2)+' lb'} onClick={()=>choose(mode)}>
       <span>{name}</span><b>{fmt(estimate[mode]/1000,2)}</b><small> kg</small>
     </button>)}
   </div>
   <div className="loadoutBreakdown">
     <span>Equipment <b>{compact(estimate.empty-estimate.bike,1)} g</b></span>
     <span>Contents <b>{compact(estimate.contents,1)} g</b></span>
   </div>
   <Hint>{estimate.mode==='bike'?'Bags and mounted loads are hidden and excluded from weight. Bosses and layout checks stay in place.':
     estimate.mode==='empty'?'Includes empty bags and installed carriers. Use empty weights for bottles and carriers. Enter contents separately.':
     'Includes packed contents. Enter the empty weights first. Mock-ups stay out of totals.'}</Hint>
   {hidden&&estimate.mode!=='bike'&&<button className="textlink" onClick={()=>v.layers({bags:true,bottles:true,extras:true})}>Show hidden bags and cargo</button>}
 </Section>
}
