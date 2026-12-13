import {PacketRecord,validRecord} from './print/changes'

// Limit the local list to lightweight references. Project paths, snapshots,
// previous page art and the PDF itself are never copied into settings.
const localKey='velodraft:print-refs:v1'
const offKey='velodraft:print-memory:off'
export function recentPackets():PacketRecord[]{
 try{
   const parsed=JSON.parse(localStorage.getItem(localKey)||'[]')
   return Array.isArray(parsed)?parsed.filter(validRecord).slice(0,24):[]
 }catch{return []}
}
export function remembersPackets(){
 try{return localStorage.getItem(offKey)!=='1'}catch{return false}
}
export function enableMemory(on:boolean){
 if(on)localStorage.removeItem(offKey)
 else localStorage.setItem(offKey,'1')
}
export function rememberPacket(r:PacketRecord){
 if(!remembersPackets())return
 const list=[r,...recentPackets().filter(n=>n.id!==r.id)].slice(0,24)
 let value=JSON.stringify(list)
 while(list.length>1&&value.length>900000){list.pop();value=JSON.stringify(list)}
 localStorage.setItem(localKey,value)
}
export function clearPackets(){localStorage.removeItem(localKey)}
