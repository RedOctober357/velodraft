import {V} from '../types'
import type {Cut} from './inspection'
import {cos,sin,pt,add,mul,len} from '../math'
export type Spin={cut?:Cut,highlight?:string,yaw:number,pitch:number,zoom:number,basis?:number[],width?:number,depth?:number}
export type Texture={width:number,height:number,pixels:Uint8Array,transferSize?:{w:number,h:number}}
export type Chunk={component?:string,data:Float32Array,shift:V,ink:number[],art?:{uv:Float32Array,texture:Texture}}
export type Mesh={parts:Chunk[],center:V,extent:number}
const vertex=`
attribute vec3 position;
attribute vec3 normal;
#ifdef DECAL
attribute vec2 texcoord;
varying vec2 uv;
#endif
uniform vec3 shift;
uniform mat3 basis;
uniform vec3 project;
uniform vec4 sectionPlane;
varying mediump float sectionSide;
varying vec3 facing;
void main(){
 sectionSide=dot(sectionPlane,vec4(position,1.));
 vec3 view=basis*(position+shift);
 gl_Position=vec4(view*project,1.);
 facing=basis*normal;
#ifdef DECAL
 uv=texcoord;
#endif
}`
const fragment=`
precision mediump float;
varying mediump float sectionSide;
varying vec3 facing;
uniform vec3 ink;
#ifdef DECAL
varying vec2 uv;
uniform bool painted;
uniform sampler2D decal;
#endif
void main(){
 if(sectionSide<0.)discard;
 vec3 n=normalize(facing);
 float light=max(0.,dot(normalize(vec3(-.43,.73,.46)),n));
 float reflected=max(0.,dot(normalize(vec3(.83,.28,.45)),n));
 float hi=pow(max(0.,dot(normalize(vec3(-.25,.39,.89)),n)),19.);
 float edge=pow(1.-abs(n.z),2.);
 vec3 base=ink;
#ifdef DECAL
 if(painted && min(uv.x,uv.y)>=0. && max(uv.x,uv.y)<=1.){
    vec4 face=texture2D(decal,uv);
    base=mix(base,face.rgb,face.a);
 }
#endif
 vec3 col=base*(.51+.53*light+.17*reflected)+vec3(.32*hi+.11*edge);
 gl_FragColor=vec4(sectionSide<.45?vec3(1.,.46,.09):col,1.);
}`

const frame=(a:Spin)=>{
 if(a.basis)return a.basis
 const h=sin(a.yaw),k=cos(a.yaw),v=sin(a.pitch),u=cos(a.pitch)
 return [k,h*v,-h*u,-h,k*v,-k*u,0,u,v]
}
export function glScene(canvas:HTMLCanvasElement,mesh:Mesh){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true})
 if(!gl)return null
 const textured=mesh.parts.some(p=>p.art)
 const shader=(type:number,src:string)=>{
  const s=gl.createShader(type)!
  gl.shaderSource(s,(textured?'#define DECAL\n':'')+src);gl.compileShader(s)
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
 const coords=textured?gl.getAttribLocation(pr,'texcoord'):-1
 // Painted segments under the same graphic have independent UV buffers.
 // Share the texture so one long fade cannot multiply GPU image memory.
 const maps=new Map<Texture,WebGLTexture|null>()
 const artwork=mesh.parts.map(({art})=>{
    if(!art)return null
    const buffer=gl.createBuffer(),{width,height,pixels}=art.texture
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,art.uv,gl.STATIC_DRAW)
    if(maps.has(art.texture))return {buffer,texture:maps.get(art.texture)!}
    const texture=gl.createTexture()
    maps.set(art.texture,texture)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    gl.generateMipmap(gl.TEXTURE_2D)
    return {buffer,texture}
 })
 gl.enable(gl.DEPTH_TEST);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(norm)
 const draw=(spin:Spin,spread:boolean)=>{
   const W=canvas.width,H=canvas.height
   gl.viewport(0,0,W,H)
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   const d=mesh.extent+(spread?len(mesh.parts[0].shift)*.64:0)
   const k=spin.width?2*spin.width:Math.min(W,H)*.88/d*spin.zoom
   const cut=spin.cut,sign=cut?.reverse?1:-1
   gl.uniform4f(uniform('sectionPlane'),cut?.axis===0?sign:0,cut?.axis===1?sign:0,cut?.axis===2?sign:0,cut?-cut.station*sign:2)
   gl.uniformMatrix3fv(uniform('basis'),false,frame(spin))
   gl.uniform3f(uniform('project'),k/W,k/H,-.45/(spin.depth||d))
   mesh.parts.forEach((part,i)=>{
     const p=add(mesh.center,mul(part.shift,spread?1:0))
     if(textured){
       const art=artwork[i]
       gl.uniform1i(uniform('painted'),art?1:0)
       if(art){
          gl.bindTexture(gl.TEXTURE_2D,art.texture)
          gl.bindBuffer(gl.ARRAY_BUFFER,art.buffer)
          gl.enableVertexAttribArray(coords)
          gl.vertexAttribPointer(coords,2,gl.FLOAT,false,0,0)
       }else gl.disableVertexAttribArray(coords)
     }
     gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i])
     gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0)
     gl.vertexAttribPointer(norm,3,gl.FLOAT,false,24,12)
     gl.uniform3f(uniform('shift'),p.x,p.y,p.z)
     gl.uniform3fv(uniform('ink'),spin.highlight&&part.component===spin.highlight?[.12,.53,.95]:part.ink)
     gl.drawArrays(gl.TRIANGLES,0,part.data.length/6)
   })
 }
 const clean=()=>{
   if(textured)gl.disableVertexAttribArray(coords)
   for(const item of artwork)if(item)gl.deleteBuffer(item.buffer)
   for(const texture of maps.values())gl.deleteTexture(texture)
   buffers.forEach(buf=>gl.deleteBuffer(buf));gl.deleteProgram(pr);gl.deleteShader(vs);gl.deleteShader(fs)}
 return {draw,clean}
}
// Software rasterizer keeps end inspection available with GPU disabled.
// Use a depth buffer so looking through the bore also works in split mode.
export function software(canvas:HTMLCanvasElement,mesh:Mesh){
 const g=canvas.getContext('2d')!
 const draw=(spin:Spin,spread:boolean)=>{
  const W=canvas.width,H=canvas.height,basis=frame(spin)
  const f=g.createImageData(W,H),z=new Float32Array(W*H).fill(-1e6)
  const ext=mesh.extent+(spread?len(mesh.parts[0].shift)*.64:0),k=spin.width||Math.min(W,H)*.44/ext*spin.zoom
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
      // Show both sides, as WebGL and the inspection ray do, including
      // open profiles and faces exposed by a section plane.
      if(Math.abs(den)<.00001)continue
      const left=Math.max(0,Math.floor(Math.min(p.x,q.x,r.x))),right=Math.min(W-1,Math.ceil(Math.max(p.x,q.x,r.x)))
      const top=Math.max(0,Math.floor(Math.min(p.y,q.y,r.y))),bottom=Math.min(H-1,Math.ceil(Math.max(p.y,q.y,r.y)))
      const n=(j:number)=>v(a[i+3],a[i+4],a[i+5],j)
      const light=.54+.5*Math.max(0,-.4*n(0)+.7*n(1)+.5*n(2))+.12*Math.max(n(0),0)
      const rgb=(spin.highlight&&part.component===spin.highlight?[.12,.53,.95]:part.ink).map(c=>255*c*light)
      const uv=part.art?.uv,at=i/3
      for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
        const dx=x+.5-p.x,dy=y+.5-p.y,s=(by*dx-bx*dy)/den,t=(ax*dy-ay*dx)/den
        if(s<0||t<0||s+t>1)continue
        const ix=y*W+x,h=p.z+(q.z-p.z)*s+(r.z-p.z)*t
        if(h<=z[ix])continue
        let rim=false
        if(spin.cut){
          const {axis,station,reverse}=spin.cut
          const j=i+axis,side=(a[j]*(1-s-t)+a[j+6]*s+a[j+12]*t-station)*(reverse?1:-1)
          if(side<0)continue
          rim=side<.45
        }
        z[ix]=h
        if(rim){f.data[ix*4]=255;f.data[ix*4+1]=117;f.data[ix*4+2]=23;f.data[ix*4+3]=255;continue}
        if(uv){
           const u=(1-s-t)*uv[at]+s*uv[at+2]+t*uv[at+4],v=(1-s-t)*uv[at+1]+s*uv[at+3]+t*uv[at+5]
           if(u>=0&&u<1&&v>=0&&v<1){
              const {width,height,pixels}=part.art!.texture
              const j=4*(Math.floor(v*height)*width+Math.floor(u*width)),mix=pixels[j+3]/255
              for(let c=0;c<3;c++)f.data[ix*4+c]=rgb[c]*(1-mix)+pixels[j+c]*mix*light
              f.data[ix*4+3]=255
              continue
           }
        }
        f.data[ix*4]=rgb[0];f.data[ix*4+1]=rgb[1];f.data[ix*4+2]=rgb[2];f.data[ix*4+3]=255
      }
    }
  }
  g.putImageData(f,0,0)
 }
 return {draw,clean:()=>{}}
}



