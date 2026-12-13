import type {G} from './types'

export const controls=[['mechanical','Cable'],['wireless','Wireless'],['wired','Wired']] as const
export const controlName=(g:G)=>g.drive!=='derailleur'?'No shifter':controls.find(c=>c[0]===g.shiftControl)?.[1]||'Check shifting'
export const fullMount=(g:Partial<G>)=>g.drive==='derailleur'&&['Eagle Transmission','DH Transmission','XPLR Full Mount'].includes(g.derailleur||'')
export const hasLine=(g:G)=>g.drive==='derailleur'&&['mechanical','wired'].includes(g.shiftControl)
export const shiftNote=(g:G)=>g.drive!=='derailleur'?'No shift line for this drive.':
 g.shiftControl==='wireless'?(g.derailleur==='Shimano Di2'?'Allow access to the internal derailleur battery. No shift housing.':'Keep battery removal clear of the dropout and stay. No shift housing.'):
 g.shiftControl==='wired'?(g.mechModel==='Ultegra R8150'?'Route SD300 from the internal battery to the derailleur, including builds with wireless levers.':'Allow for the electrical lead, connector and battery access.'):
 g.shiftControl==='mechanical'?'Check shift housing from the lever to the rear derailleur.':'Choose how the rear derailleur connects before placing its guides.'
export const pairing=(g:Partial<G>,hanger:string)=>{
 if(g.drive!=='derailleur'||g.derailleur==='None')return ''
 if(fullMount(g))return hanger==='full'?'':'full'
 return hanger==='full'?'udh':hanger==='fixed'?'hanger':''
}
export const mechFamily=(g:G)=>fullMount(g)?'full':g.derailleur==='Shimano Di2'||g.mechModel?.startsWith('XT')?'shimano':'hanger'
export const isShort=(g:G)=>g.mechModel?.endsWith('-GS')||g.bigCog<=46
