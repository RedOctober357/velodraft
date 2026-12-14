import {rpc,saveOutput} from '../bridge'
import {motionSheets} from './print'
import {pdfFile} from '../print/pdf'
import type {Patch,Doc,Prefs} from '../types'
import type {Pair,Reading,Report,Study} from './model'

export const report=(doc:Doc,opts:{gears?:boolean,clearance?:boolean,samples?:number,rows?:boolean,normcalc?:boolean,readings?:Reading[],frames?:boolean}={})=>rpc<Report>('suspension',{design:doc.design,...opts})
export const movePoint=(doc:Doc,point:string,to:Pair)=>rpc<Patch>('move_pivot',{design:doc.design,point,to})
export async function saveStudy({scene,r}:Study,prefs:Prefs){
 const sheets=motionSheets({...scene,print:prefs.print,shop:prefs.shop},r)
 const pdf=await pdfFile(sheets,scene.doc,'Suspension study')
 return saveOutput(scene.doc.name+' - Suspension study','pdf',pdf)
}
