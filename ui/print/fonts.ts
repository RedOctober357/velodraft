// The bundled fonts arrive as WOFF 1. Reconstruct the sfnt buffer before
// subsetting, so fontkit can read individual glyphs using loca offsets.
// Layout reference https://www.w3.org/TR/WOFF/#TableDirectory
import {unzlibSync} from 'fflate'
export function sfnt(input:Uint8Array){
 const r=new DataView(input.buffer,input.byteOffset,input.byteLength)
 if(r.getUint32(0)!==0x774F4646)return input
 const n=r.getUint16(12),bytes=new Uint8Array(r.getUint32(16)),w=new DataView(bytes.buffer)
 w.setUint32(0,r.getUint32(4));w.setUint16(4,n)
 const exponent=Math.floor(Math.log2(n)),searchRange=16*(1<<exponent)
 w.setUint16(6,searchRange);w.setUint16(8,exponent);w.setUint16(10,n*16-searchRange)
 let pos=12+16*n,head=0
 for(let i=0;i<n;i++){
  const rec=44+i*20,offset=r.getUint32(rec+4),compressed=r.getUint32(rec+8),size=r.getUint32(rec+12)
  const target=12+i*16,tag=r.getUint32(rec)
  w.setUint32(target,tag);w.setUint32(target+4,r.getUint32(rec+16));w.setUint32(target+8,pos);w.setUint32(target+12,size)
  const src=input.subarray(offset,offset+compressed)
  const table=compressed<size?unzlibSync(src):src
  if(table.length!==size)throw Error('Unable to read the drawing font.')
  bytes.set(table,pos)
  if(tag===0x68656164)head=pos
  pos+=(size+3)&~3
 }
 if(head){
  w.setUint32(head+8,0)
  let sum=0
  for(let i=0;i<pos;i+=4)sum=(sum+w.getUint32(i))>>>0
  w.setUint32(head+8,(0xB1B0AFBA-sum)>>>0)
 }
 return bytes
}

