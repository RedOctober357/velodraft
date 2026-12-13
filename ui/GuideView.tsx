import React,{useEffect,useMemo,useRef,useState} from 'react'
import {RotateCcw,Rotate3d,ZoomIn,ZoomOut,ScanLine,Grip,Axis3D} from 'lucide-react'
import {MeshFile,Pattern,V} from './types'
import {fromBase64} from './bridge'
import {clamp,cos,sin,pt,unit,mul,add,mid,len,sub} from './math'
import {Button,IconButton} from './Controls'
import {useBox} from './Stays'

type Spin={yaw:number,pitch:number,zoom:number}
type Chunk={data:Float32Array,shift:V,ink:number[]}
const initial:Spin={yaw:26,pitch:23,zoom:1}
const vertex=`
attribute vec3 position;
attribute vec3 normal;
uniform vec3 shift;
uniform mat3 basis;
uniform vec3 project;
varying vec3 facing;
void main(){
 vec3 view=basis*(position+shift);
 gl_Position=vec4(view*project,1.);
 facing=basis*normal;
}`
const fragment=`
precision mediump float;
varying vec3 facing;
uniform vec3 ink;
void main(){
 vec3 n=normalize(facing);
 float light=max(0.,dot(normalize(vec3(-.43,.73,.46)),n));
 float reflected=max(0.,dot(normalize(vec3(.83,.28,.45)),n));
 float hi=pow(max(0.,dot(normalize(vec3(-.25,.39,.89)),n)),19.);
 float edge=pow(1.-abs(n.z),2.);
 vec3 col=ink*(.51+.53*light+.17*reflected)+vec3(.32*hi+.11*edge);
 gl_FragColor=vec4(col,1.);
}`

function geometry(files:MeshFile[],p:Pattern){
 let maxZ=0,minZ=Infinity,r=0
 const parts=files.map((f,index)=>{
   const bytes=fromBase64(f.base64)
   const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
   const count=view.getUint32(80,true)
   const data=new Float32Array(count*18)
   for(let i=0;i<count;i++){
    let at=84+i*50
    for(let j=0;j<3;j++){
     let base=i*18+j*6
     for(let k=0;k<3;k++){data[base+k]=view.getFloat32(at+12+j*12+k*4,true);data[base+k+3]=view.getFloat32(at+k*4,true)}
     maxZ=Math.max(maxZ,data[base+2]);minZ=Math.min(minZ,data[base+2])
     r=Math.max(r,Math.hypot(data[base],data[base+1]))
    }
   }
   const shift=files.length>1?mul(unit(pt((p.end==='B'?-1:1)*p.height,p.breadth)),(index?-1:1)*Math.min(12,r*.35)):pt(0,0)
   return {data,shift,ink:index?[.28,.48,.68]:[.30,.59,.93]}
 })
 return {parts,center:pt(0,0,-(maxZ+minZ)/2),extent:Math.hypot(r,(maxZ-minZ)/2)}
}
type Mesh=ReturnType<typeof geometry>
const frame=(a:Spin)=>{
 const h=sin(a.yaw),k=cos(a.yaw),v=sin(a.pitch),u=cos(a.pitch)
 return [k,h*v,-h*u,-h,k*v,-k*u,0,u,v]
}
function glScene(canvas:HTMLCanvasElement,mesh:Mesh){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true})
 if(!gl)return null
 const shader=(type:number,src:string)=>{
  const s=gl.createShader(type)!
  gl.shaderSource(s,src);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'Cannot show the model')
  return s
 }
 const pr=gl.createProgram()!
 const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment)
 gl.attachShader(pr,vs);gl.attachShader(pr,fs);gl.linkProgram(pr)
 if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr)||'Cannot link preview')
 gl.useProgram(pr)
 const uniform=(name:string)=>gl.getUniformLocation(pr,name)
 const pos=gl.getAttribLocation(pr,'position'),norm=gl.getAttribLocation(pr,'normal')
 const buffers=mesh.parts.map(part=>{const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,part.data,gl.STATIC_DRAW);return buf})
 gl.enable(gl.DEPTH_TEST);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(norm)
 const draw=(spin:Spin,spread:boolean)=>{
   const W=canvas.width,H=canvas.height
   gl.viewport(0,0,W,H)
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   const d=mesh.extent+(spread?len(mesh.parts[0].shift)*.64:0)
   const k=Math.min(W,H)*.88/d*spin.zoom
   gl.uniformMatrix3fv(uniform('basis'),false,frame(spin))
   gl.uniform3f(uniform('project'),k/W,k/H,-.45/d)
   mesh.parts.forEach((part,i)=>{
     const p=add(mesh.center,mul(part.shift,spread?1:0))
     gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i])
     gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0)
     gl.vertexAttribPointer(norm,3,gl.FLOAT,false,24,12)
     gl.uniform3f(uniform('shift'),p.x,p.y,p.z)
     gl.uniform3fv(uniform('ink'),part.ink)
     gl.drawArrays(gl.TRIANGLES,0,part.data.length/6)
   })
 }
 const clean=()=>{buffers.forEach(buf=>gl.deleteBuffer(buf));gl.deleteProgram(pr);gl.deleteShader(vs);gl.deleteShader(fs)}
 return {draw,clean}
}
// Software rasterizer keeps end inspection available with GPU disabled.
// Use a depth buffer so looking through the bore also works in split mode.
function software(canvas:HTMLCanvasElement,mesh:Mesh){
 const g=canvas.getContext('2d')!
 const draw=(spin:Spin,spread:boolean)=>{
  const W=canvas.width,H=canvas.height,basis=frame(spin)
  const f=g.createImageData(W,H),z=new Float32Array(W*H).fill(-1e6)
  const ext=mesh.extent+(spread?len(mesh.parts[0].shift)*.64:0),k=Math.min(W,H)*.44/ext*spin.zoom
  const v=(x:number,y:number,h:number,i:number)=>basis[i]*x+basis[i+3]*y+basis[i+6]*h
  for(const part of mesh.parts){
    const t=add(mesh.center,mul(part.shift,spread?1:0)),a=part.data
    const map=(i:number)=>{
     const x=a[i]+t.x,y=a[i+1]+t.y,h=a[i+2]+t.z
     return pt(W/2+k*v(x,y,h,0),H/2-k*v(x,y,h,1),v(x,y,h,2))
    }
    for(let i=0;i<a.length;i+=18){
      const p=map(i),q=map(i+6),r=map(i+12)
      const ax=q.x-p.x,bx=r.x-p.x,ay=q.y-p.y,by=r.y-p.y
      const den=ax*by-bx*ay
      if(den>-.00001)continue
      const left=Math.max(0,Math.floor(Math.min(p.x,q.x,r.x))),right=Math.min(W-1,Math.ceil(Math.max(p.x,q.x,r.x)))
      const top=Math.max(0,Math.floor(Math.min(p.y,q.y,r.y))),bottom=Math.min(H-1,Math.ceil(Math.max(p.y,q.y,r.y)))
      const n=(j:number)=>v(a[i+3],a[i+4],a[i+5],j)
      const light=.54+.5*Math.max(0,-.4*n(0)+.7*n(1)+.5*n(2))+.12*Math.max(n(0),0)
      const rgb=part.ink.map(c=>255*c*light)
      for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
        const dx=x-p.x,dy=y-p.y,s=(by*dx-bx*dy)/den,t=(ax*dy-ay*dx)/den
        if(s<0||t<0||s+t>1)continue
        const ix=y*W+x,h=p.z+(q.z-p.z)*s+(r.z-p.z)*t
        if(h<=z[ix])continue
        z[ix]=h;f.data[ix*4]=rgb[0];f.data[ix*4+1]=rgb[1];f.data[ix*4+2]=rgb[2];f.data[ix*4+3]=255
      }
    }
  }
  g.putImageData(f,0,0)
 }
 return {draw,clean:()=>{}}
}



export function GuideView({files,pattern}:{files:MeshFile[],pattern:Pattern}){
 const {el,w,h}=useBox()
 const [spin,set]=useState(initial),[spread,separate]=useState(true),[failed,fail]=useState(false)
 const ref=useRef<HTMLCanvasElement>(null),current=useRef<ReturnType<typeof glScene>>(null)
 const drag=useRef<{x:number,y:number,spin:Spin}|null>(null)
 const mesh=useMemo(()=>geometry(files,pattern),[files,pattern])
 const dpi=Math.min(2,window.devicePixelRatio||1)
 useEffect(()=>{
   if(!ref.current)return
   try{current.current=glScene(ref.current,mesh)??software(ref.current,mesh);fail(false)}
   catch{fail(true)}
   return()=>{current.current?.clean();current.current=null}
 },[mesh])
 useEffect(()=>{
  const id=requestAnimationFrame(()=>{try{current.current?.draw(spin,spread)}catch{fail(true)}})
  return()=>cancelAnimationFrame(id)
 },[w,h,dpi,spin,mesh,spread])
 const zoom=(factor:number)=>set(s=>({...s,zoom:clamp(s.zoom*factor,.3,3.5)}))
 return <div className="meshpreview" ref={el}>
  <canvas ref={ref} width={Math.max(1,w*dpi)} height={Math.max(1,h*dpi)} aria-label="Rotate STL preview"
   onWheel={e=>zoom(e.deltaY>0?.91:1.1)}
   onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,spin}}}
   onPointerMove={e=>{const d=drag.current;if(!d)return;set({...d.spin,yaw:d.spin.yaw+(e.clientX-d.x)*.56,pitch:clamp(d.spin.pitch+(e.clientY-d.y)*.52,-90,90)})}}
   onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null} onDoubleClick={()=>set(initial)}/>
  {failed&&<div className="previewUnavailable">This display cannot show the STL. The guide is ready to save.</div>}
  <div className="meshnav">
    <IconButton title="Reset guide view" icon={RotateCcw} onClick={()=>set(initial)}/>
    <IconButton title="Zoom in on guide" icon={ZoomIn} onClick={()=>zoom(1.18)}/>
    <IconButton title="Zoom out of guide" icon={ZoomOut} onClick={()=>zoom(.85)}/>
    <IconButton title="Look into shaped end" icon={ScanLine} onClick={()=>set({yaw:0,pitch:90,zoom:1})}/>
  </div>
  {files.length>1&&<Button className="spreadtoggle" icon={Rotate3d} onClick={()=>separate(!spread)}>{spread?'Join halves':'Separate halves'}</Button>}
  <div className="dragcaption"><Rotate3d size={16}/> Drag to rotate · scroll to zoom</div>
 </div>
}

