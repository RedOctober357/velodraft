import type {transmission} from './chain'
import {angle,sub,polar,off} from './math'
type Loop=ReturnType<typeof transmission>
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
export function armStyle(g:G){
 const m=g.crankMount
 if(g.pedalHoles>1)return 'fit'
 if(m.startsWith('X0'))return 'x0'
 if(m.startsWith('GX'))return 'gx'
 if(m.includes('XX')||m.startsWith('DH T-'))return 'xx'
 if(m.startsWith('XTR'))return 'xtr'
 if(m.startsWith('XT '))return 'xt'
 if(m.startsWith('Deore'))return 'deore'
 if(m.startsWith('Eagle 70'))return '70'
 if(m.startsWith('Eagle 90'))return '90'
 if(/Classic|Track/i.test(m))return 'classic'
 if(/Road|Gravel|Wide 8/i.test(m))return 'road'
 return 'mtb'
}
export const armPaint={gx:'#57616c',x0:'#212831',xx:'#12181f',xtr:'#27272a',xt:'#303236',deore:'#363941','70':'#454844','90':'#2c3035',fit:'#7a8a98',classic:'#adb5ba',road:'#242731',mtb:'#303a45'} as const
export const isShort=(g:G)=>g.mechModel?.endsWith('-GS')||g.bigCog<=46

export function tensionParts(g:G,t:Loop){
 const family=mechFamily(g),full=family==='full',shield=family==='shimano'&&g.bigCog>=45
 const gx=g.mechModel.startsWith('GX')&&full,xx=g.mechModel.startsWith('XX'),motor=g.shiftControl==='wireless'
 const rotation=angle(sub(t.c2,t.c1))
 const pivot=polar(polar(t.c1,rotation,full?34:26),rotation+90,full?28:shield?32:19)
 const hanger=off(t.rear,full?0:-3,full?0:-23)
 const elbow=off(hanger,full?-28:shield?-35:-20,full?-46:-20)
 const finish=xx?'#b5c1cb':gx?'#505e70':shield&&g.mechModel.startsWith('XTR')?'#525965':'#2d343d'
 return {family,full,shield,gx,xx,motor,rotation,pivot,hanger,elbow,finish}
}
