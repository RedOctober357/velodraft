import qrcode from 'qrcode-generator'
import {viewer} from './wire'

// Whole QR modules with a four-module quiet zone. Horizontal runs
// keep the vector PDF small and avoid gaps between adjacent cells.
export function qrArt(link:string){
 if(!link.startsWith(viewer+'#1.')||link.length>768)throw Error('Invalid setup card link.')
 const qr=qrcode(0,'M')
 qr.addData(link,'Byte')
 qr.make()
 const n=qr.getModuleCount(),size=n+8
 let path=''
 for(let y=0;y<n;y++){
   let x=0
   while(x<n){
      if(!qr.isDark(y,x)){x++;continue}
      const start=x
      while(x<n&&qr.isDark(y,x))x++
      path+='M'+(start+4)+' '+(y+4)+'H'+(x+4)+'V'+(y+5)+'H'+(start+4)+'Z'
   }
 }
 return {size,path}
}
