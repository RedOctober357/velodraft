// Synthetic practice data shared by the package and delivery tests.
import {Resvg} from '@resvg/resvg-js'
import {pathToFileURL} from 'node:url'
export const juniper={
 kind:'custom',name:'Juniper',notes:'Fit a paper mock-up first. Reinforce the three top straps and the seat tube wrap. Check slider clearance before sewing.',
 points:[
   {x:-34,y:258,r:14},{x:66,y:258,r:16},{x:92,y:348,r:18},{x:157,y:361,r:14},
   {x:318,y:460,curve:[-90,-28,88,41]},{x:-58,y:356}
 ],
 zippers:[
   {face:'outer',a:[194,410],b:[-24,350],width:6,color:'#B65327'},
   {face:'outer',a:[57,278],b:[-18,278],width:5,color:'#223A47'},
   {face:'inner',a:[-12,298],b:[51,302],width:5,color:'#45635F'},
   {face:'inner',a:[22,347],b:[223,418],width:6,color:'#B65327'}
 ],
 attachments:[
   {kind:'webbing',tube:'tt',at:82,count:3,width:17,pitch:119,below:true,color:'#253345'},
   {kind:'wrap',tube:'st',at:317,count:1,width:21,pitch:64,below:true,color:'#B65327'}
 ],
 finish:{
   face:{name:'Ripstop nylon',gsm:110,color:'#355E60'},edge:{name:'Cordura 500D',gsm:220,color:'#283548'},
   reinforcement:{name:'Cordura 1000D',gsm:300,color:'#243843'},patchArea:120,trim:'#253749',zip:'#B65327'
 }
}
export const art='<svg xmlns="http://www.w3.org/2000/svg" width="210" height="120" viewBox="0 0 210 120"><path d="M4 111 L47 8 L90 111 Z M66 111 L121 5 L177 111 Z" fill="#D19C55"/><circle cx="180" cy="20" r="15" fill="#FEF4CC"/></svg>'

export function example(){
 const asset='cloth-754ff67f601940fa90b413ec53c4183a'
 const pixels=new Resvg(art,{fitTo:{mode:'width',value:840}}).render().asPng()
 const bag=structuredClone(juniper)
 bag.finish.print={asset,size:52,x:-115,y:-43,rotation:0,mode:'single',face:'outer'}
 const front={
   kind:'handlebar',name:'Divide',width:110,gap:40,
   sideProfile:[{level:0,back:0,front:1},{level:.72,back:0,front:1},{level:1,back:0,front:.46}],
   points:[{x:-190,y:42,r:16},{x:-190,y:-108,r:26},{x:-116,y:-115,r:18},
     {x:116,y:-115,r:18},{x:190,y:-108,r:26},{x:190,y:42,r:16}],
   zippers:[{face:'outer',a:[160,-32],b:[-160,-32],width:6,color:'#FCBF55'},
     {face:'outer',a:[-72,-77],b:[72,-77],width:5,color:'#D3A66C'}],
   finish:{...juniper.finish,face:{name:'X-Pac VX21',gsm:210,color:'#33686B'},piping:{diameter:4,color:'#D99635'}},
   notes:'Use Shape for the front outline and Side profile for the sloped lid. Check clearance around the levers and hoses.'
 }
 const fork={
   kind:'fork',name:'Headwater',side:'both',width:85,gap:15,angle:10,
   points:[{x:-57,y:107,r:16},{x:57,y:107,r:16},{x:57,y:303,r:18},{x:-57,y:303,r:18}],
   zippers:[{face:'outer',a:[0,280],b:[0,132],width:7,color:'#D19758'}],
   notes:'Paired mock-up. Inspect both sides and verify clearance before fitting any hardware.'
 }
 return {bags:[bag,front,fork],bagAssets:{[asset]:'data:image/png;base64,'+pixels.toString('base64')}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)process.stdout.write(JSON.stringify(example()))
