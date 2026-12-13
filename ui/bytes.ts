export function toBase64(bytes:Uint8Array){
 let str=''
 for(let i=0;i<bytes.length;i+=0x6000)str+=String.fromCharCode(...bytes.subarray(i,i+0x6000))
 return btoa(str)
}
export function fromBase64(base64:string){
 const text=atob(base64),out=new Uint8Array(text.length)
 for(let i=0;i<out.length;i++)out[i]=text.charCodeAt(i)
 return out
}
