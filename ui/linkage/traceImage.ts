// Local raster input only. Do not send a source image, name or path into
// the bike, the native command bridge, a workshop record or an AI context.
const maxBytes=16*1024*1024,maxPixels=24000000
export function checkSize(width:number,height:number){
 if(width<64||height<64)throw Error('Use a chart at least 64 pixels wide and high.')
 if(width>10000||height>10000||width*height>maxPixels)throw Error('Crop to the graph first. Use up to 24 megapixels and at most 10,000 pixels per edge.')
}
// Bound the declared dimensions before creating a decoded bitmap.
export function rasterType(bytes:ArrayBuffer){
 const data=new DataView(bytes),n=data.byteLength
 if(n>maxBytes)throw Error('Choose a PNG, JPEG or BMP up to 16 MB.')
 const byte=(i:number)=>data.getUint8(i)
 if(n>=33&&data.getUint32(0)===0x89504e47&&data.getUint32(4)===0x0d0a1a0a&&data.getUint32(8)===13&&data.getUint32(12)===0x49484452){
    checkSize(data.getUint32(16),data.getUint32(20))
    return 'image/png'
 }
 if(n>12&&data.getUint16(0)===0xffd8){
    let i=2
    while(i+3<n&&byte(i)===0xff){
      while(i<n&&byte(i)===0xff)i++
      if(i+2>=n)break
      const kind=byte(i++)
      if(kind===0xda||kind===0xd9)break
      if(kind===1||kind>=0xd0&&kind<=0xd7)continue
      const len=data.getUint16(i)
      if(len<2||i+len>n)break
      if(kind>=0xc0&&kind<=0xc3&&len>=8){
         checkSize(data.getUint16(i+5),data.getUint16(i+3))
         return 'image/jpeg'
      }
      i+=len
    }
 }
 if(n>=54&&data.getUint16(0)===0x424d){
    const offset=data.getUint32(10,true),header=data.getUint32(14,true)
    const width=data.getInt32(18,true),height=Math.abs(data.getInt32(22,true))
    const bits=data.getUint16(28,true),step=4*Math.ceil(width*bits/32)
    checkSize(width,height)
    if(![40,52,56,108,124].includes(header)||offset<14+header||offset+step*height>n||
       data.getUint16(26,true)!==1||![24,32].includes(bits)||data.getUint32(30,true)!==0)
       throw Error('Use an uncompressed 24-bit or 32-bit Windows BMP. You can also paste a screenshot.')
    return 'image/bmp'
 }
 throw Error('Choose a flat PNG, JPEG or BMP chart.')
}
function surface(width:number,height:number){
 const c=document.createElement('canvas')
 c.width=width;c.height=height
 const g=c.getContext('2d',{alpha:false})
 if(!g)throw Error('Could not open the chart. Try a smaller screenshot.')
 g.fillStyle='#fff'
 g.fillRect(0,0,width,height)
 return {canvas:c,g}
}
export async function loadRaster(file:Blob){
 if(file.size>maxBytes)throw Error('Choose a PNG, JPEG or BMP up to 16 MB.')
 const bytes=await file.arrayBuffer(),type=rasterType(bytes)
 const bitmap=await createImageBitmap(new Blob([bytes],{type})).catch(()=>{throw Error('Could not read the graph image. Try a new screenshot.')})
 try{
   checkSize(bitmap.width,bitmap.height)
   const {canvas,g}=surface(bitmap.width,bitmap.height)
   g.drawImage(bitmap,0,0)
   return canvas
 }finally{bitmap.close()}
}
// An invented graph with known readings, independent of the current bike.
export function practiceRaster(){
 const {canvas,g}=surface(1200,540)
 const text=(s:string,x:number,y:number,align:CanvasTextAlign='left',bold=false,color='#425b73')=>{
    g.fillStyle=color
    g.font=(bold?'600 ':'')+'19px "Segoe UI", sans-serif'
    g.textAlign=align
    g.fillText(s,x,y)
 }
 const line=(a:number,b:number,c:number,d:number,col='#ccd9e1')=>{
   g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.strokeStyle=col;g.lineWidth=1.5;g.stroke()
 }
 text('Vertical leverage (×)',108,36,'left',true)
 text('Practice graph',1110,36,'right',false,'#6b7e92')
 for(let i=0;i<=10;i++){
   const x=110+i*100
   line(x,65,x,455)
   line(x,455,x,463,'#49617e')
   text(String(i*10),x,485,'center')
 }
 for(let i=0;i<=6;i++){
   const y=65+i*65
   line(110,y,1110,y)
   line(102,y,110,y,'#49617e')
   text((3.2-.2*i).toFixed(1),91,y+6,'right')
 }
 line(110,65,110,455,'#49617e')
 line(110,455,1110,455,'#49617e')
 text('Shock compression (%)',610,520,'center',true)
 g.beginPath()
 for(let i=0;i<=1000;i++){
   const t=i/1000,ratio=2.90-.60*t+.08*Math.sin(Math.PI*t*2)
   g.lineTo(110+i,455-(ratio-2)*325)
 }
 g.lineWidth=5;g.strokeStyle='#35649e';g.stroke()
 return canvas
}
