// Read only static model-space geometry from text DXF. Entity names,
// layer names, text, hyperlinks, application data and external references
// never reach the SVG. Work in drawing units until calibration is verified.
import type {Decal} from './Decal'
import type {V} from './types'
import {add,angle,dist,mid,mul,perp,polar,pt,rad,sub} from './math'

type Tag=[number,string]
type Entity={type:string,tags:Tag[],vertices?:Tag[][]}
type Circle={o:V,r:number}
type Arc=Circle&{start:number,sweep:number}
type Edge={a:V,b:V,arc?:Arc}
type Vertex={p:V,bulge:number}
export type DxfArc=Circle&{a:V,m:V,b:V,start:number,sweep:number}
export type DxfData={
 units:string,curves:DxfArc[],circles:Circle[],nodes:V[],lines:number,
 notes:string[],origin:V
}
export type DxfDrawing=Decal & {dxf:DxfData}
export const drawingUnits:Record<string,[string,number]>={
 '1':['Inches',25.4],'2':['Feet',304.8],'4':['Millimeters',1],
 '5':['Centimeters',10],'6':['Meters',1000],'9':['Mils',.0254],'13':['Microns',.001]
}
const maxBytes=4*1024*1024
const get=(tags:Tag[],code:number)=>tags.find(q=>q[0]===code)?.[1]
const parse=(s:string)=>{
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)||!Number.isFinite(+s)||Math.abs(+s)>1e10)
    throw Error('Invalid DXF coordinate. Export a flat model-space drawing near the origin.')
 return +s
}
function num(tags:Tag[],code:number,fallback?:number){
 const s=get(tags,code)
 if(s!=null)return parse(s)
 if(fallback!=null)return fallback
 throw Error('This DXF is missing a required coordinate.')
}
const modulo=(a:number)=>((a%360)+360)%360

function entities(source:string){
 if(source.length>maxBytes)throw Error('Choose a DXF up to 4 MB.')
 if(source.includes('\0')||source.startsWith('AutoCAD Binary DXF'))throw Error('Export an ASCII DXF. Binary DXF is unavailable.')
 const lines=source.replace(/^\ufeff/,'').trimEnd().split(/\r\n?|\n/)
 if(lines.length>400000)throw Error('Export a smaller DXF with just the hardware.')
 if(lines.length%2)throw Error('Incomplete DXF. Export the whole file including the EOF record.')
 const rows:Entity[]=[]
 let row:Entity|undefined
 for(let i=0;i<lines.length;i+=2){
    const key=lines[i].trim(),val=lines[i+1].trim()
    if(!/^\d{1,4}$/.test(key))throw Error('Use a text DXF with code and value on separate lines.')
    const code=+key
    if(code===999)continue
    if(!code){
       row={type:val.toUpperCase(),tags:[]}
       rows.push(row)
    }else if(row)row.tags.push([code,val])
    else throw Error('This file does not start with a DXF section.')
 }
 if(rows.at(-1)?.type!=='EOF')throw Error('The DXF is incomplete. Export it again with an EOF record.')
 const visible:Entity[]=[],hidden=new Set<string>()
 let scope='',units='',hasGeometry=false,chain:Entity|undefined
 for(const e of rows){
    const {type,tags}=e
    if(type==='SECTION'){
       if(scope)throw Error('Overlapping DXF sections.')
       scope=get(tags,2)?.toUpperCase()||''
       if(scope==='HEADER'){
          const n=tags.findIndex(([k,v])=>k===9&&v.toUpperCase()==='$INSUNITS')
          if(n>=0&&tags[n+1]?.[0]===70)units=String(parse(tags[n+1][1]))
       }
       if(scope==='ENTITIES')hasGeometry=true
    }else if(type==='ENDSEC'){
       if(chain)throw Error('Unfinished DXF polyline.')
       scope=''
    }else if(scope==='TABLES'&&type==='LAYER'){
       if(num(tags,62,7)<0||(num(tags,70,0)&1))hidden.add((get(tags,2)||'').toUpperCase())
    }else if(scope==='ENTITIES'){
       if(chain){
          if(type==='SEQEND'){chain=undefined;continue}
          if(type!=='VERTEX')throw Error('Missing DXF end of polyline.')
          chain.vertices!.push(tags)
       }else{
          if(type==='POLYLINE'){chain=e;e.vertices=[]}
          visible.push(e)
       }
    }
 }
 if(!hasGeometry||scope)throw Error('No complete DXF ENTITIES section. Export the part in model space.')
 return {visible,hidden,units}
}

function polyline(e:Entity,sign:number):Vertex[]{
 const result:Vertex[]=[]
 if(e.vertices){
    for(const tags of e.vertices){
       result.push({p:pt(sign*num(tags,10),num(tags,20)),bulge:sign*num(tags,42,0)})
    }
 }else{
    for(const [code,s] of e.tags){
       if(code===10)result.push({p:pt(sign*parse(s),NaN),bulge:0})
       else if(code===20||code===42){
          const v=result.at(-1)
          if(!v)throw Error('Unordered DXF polyline vertices.')
          if(code===20)v.p.y=parse(s)
          else v.bulge=sign*parse(s)
       }
    }
    if(result.length!==num(e.tags,90)||result.some(v=>!Number.isFinite(v.p.y)))
       throw Error('Check the number of DXF polyline vertices.')
 }
 return result
}

function curve(a:V,b:V,bulge:number):Arc|undefined{
 if(Math.abs(bulge)<1e-10)return
 const center=add(mid(a,b),mul(perp(sub(b,a)),(1/bulge-bulge)/4))
 return {o:center,r:dist(center,a),start:angle(sub(a,center)),sweep:4*Math.atan(bulge)/rad}
}
const containsAngle=(c:Arc,a:number)=>modulo((a-c.start)*Math.sign(c.sweep))<=Math.abs(c.sweep)+1e-9

export function parseDxf(source:string,name='Part.dxf'):DxfDrawing{
 const {visible,hidden,units}=entities(source)
 const edges:Edge[]=[],circles:Circle[]=[],skipped=new Map<string,number>()
 const omit=(type:string)=>skipped.set(type,1+(skipped.get(type)??0))
 let loX=Infinity,loY=Infinity,hiX=-Infinity,hiY=-Infinity
 const include=(p:V)=>{
    loX=Math.min(loX,p.x);loY=Math.min(loY,p.y)
    hiX=Math.max(hiX,p.x);hiY=Math.max(hiY,p.y)
 }
 const addEdge=(a:V,b:V,c?:Arc)=>{
    if(dist(a,b)<1e-10)return
    if(edges.length+circles.length>=12000)throw Error('Export just the hardware. Limit the DXF to 12,000 line or arc segments.')
    if(c){
       if(!(c.r>0&&c.r<=1e11))throw Error('Check the DXF arc radius.')
       for(const j of [0,90,180,270])if(containsAngle(c,j))include(polar(c.o,j,c.r))
    }
    include(a);include(b);edges.push({a,b,arc:c})
 }
 let zMin=Infinity,zMax=-Infinity
 const elevation=(z:number)=>{zMin=Math.min(zMin,z);zMax=Math.max(zMax,z)}
 let width=false
 for(const e of visible){
    const {tags,type}=e
    if(num(tags,67,0)||num(tags,60,0)||hidden.has((get(tags,8)||'').toUpperCase())){
       omit('hidden or paper space');continue
    }
    if(!['ARC','CIRCLE','LINE','POLYLINE','LWPOLYLINE'].includes(type)){
       omit(['TEXT','MTEXT','HATCH','DIMENSION','SPLINE','INSERT','ELLIPSE','POINT'].includes(type)?type:'other')
       continue
    }
    if(num(tags,39,0)!==0)width=true
    if(type==='LINE'){
       const z=num(tags,30,0)
       if(Math.abs(z-num(tags,31,0))>1e-7){omit('nonplanar');continue}
       elevation(z)
       addEdge(pt(num(tags,10),num(tags,20)),pt(num(tags,11),num(tags,21)))
       continue
    }
    // For a negative Z normal the DXF arbitrary axis convention mirrors
    // object X and reverses the sweep. Tilted surfaces project to ellipses.
    const nz=num(tags,230,1)
    if(!nz||Math.hypot(num(tags,210,0),num(tags,220,0))>1e-9*Math.abs(nz)){omit('tilted');continue}
    const sign=Math.sign(nz)
    elevation(sign*num(tags,type==='LWPOLYLINE'?38:30,0))
    if(type==='CIRCLE'||type==='ARC'){
       const o=pt(sign*num(tags,10),num(tags,20)),r=num(tags,40)
       if(!(r>0))throw Error('The DXF contains a circle or arc with an invalid radius.')
       if(type==='CIRCLE'){
          if(edges.length+circles.length>=12000)throw Error('Use a smaller DXF.')
          circles.push({o,r});include(pt(o.x-r,o.y-r));include(pt(o.x+r,o.y+r))
       }else{
          const a=num(tags,50),b=num(tags,51),start=sign<0?180-a:a
          const sweep=sign*modulo(b-a)
          if(!sweep){omit('zero-angle arc');continue}
          addEdge(polar(o,start,r),polar(o,start+sweep,r),{o,r,start,sweep})
       }
    }else{
       const flags=num(tags,70,0)
       if(type==='POLYLINE'&&((flags&126)||e.vertices?.some(t=>num(t,70,0)&(32|64|128)))){omit('nonflat or fitted polyline');continue}
       if(tags.some(([k,v])=>(k===40||k===41||k===43)&&parse(v)!==0)||
          e.vertices?.some(t=>num(t,40,0)||num(t,41,0)))width=true
       const list=polyline(e,sign)
       for(let i=0;i<list.length-(flags&1?0:1);i++){
          const {p:a,bulge}=list[i],b=list[(i+1)%list.length].p
          addEdge(a,b,curve(a,b,bulge))
       }
    }
 }
 const notes:string[]=[]
 if(skipped.size)notes.push('Skipped '+Array.from(skipped,([type,n])=>n+' '+type).join(', ')+'.')
 if(width)notes.push('Width or thickness ignored. Check the traced edge.')
 if(zMax-zMin>1e-7)notes.push('Multiple elevations projected into XY. Check for overlapping views.')
 const span=Math.max(hiX-loX,hiY-loY)
 if(!Number.isFinite(span)||span<1e-8)
    throw Error('No visible model-space lines, circles, arcs or flat polylines. Explode blocks and export a flat DXF. '+notes.join(' '))
 const pad=span*.12,w=hiX-loX+2*pad,h=hiY-loY+2*pad
 const origin=pt(loX-pad,hiY+pad)
 const page=(p:V)=>pt(p.x-origin.x,origin.y-p.y)
 const point=(p:V)=>p.x+' '+p.y
 const paths:string[]=[],nodes:V[]=[],curves:DxfArc[]=[]
 for(const e of edges){
    const a=page(e.a),b=page(e.b),c=e.arc
    nodes.push(a,b)
    if(c){
       const {start,sweep,o,r}=c
       const m=page(polar(o,start+sweep/2,r))
       curves.push({o:page(o),a,b,m,r,start,sweep})
       paths.push(`M${point(a)}A${r} ${r} 0 ${Math.abs(sweep)>180?1:0} ${sweep>0?0:1} ${point(b)}`)
    }else paths.push('M'+point(a)+'L'+point(b))
 }
 const round=circles.map(c=>({o:page(c.o),r:c.r}))
 for(const {o,r} of round)paths.push(`M${o.x-r} ${o.y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`)
 const root:Decal['root']={tag:'g',attrs:{stroke:'#354962','stroke-width':String(span*.0025),fill:'none'},children:[]}
 for(let i=0;i<paths.length;i+=200)root.children.push({tag:'path',attrs:{d:paths.slice(i,i+200).join(' ')},children:[]})
 return {name,view:[0,0,w,h],root,dxf:{curves,circles:round,nodes,origin,lines:edges.length-curves.length,notes,units:drawingUnits[units]?units:''}}
}

export async function readDxf(file:File){
 if(file.size>maxBytes)throw Error('Choose a DXF up to 4 MB.')
 return parseDxf(await file.text(),file.name)
}

// Snap directly in drawing units, before any rendering or SVG rounding.
// In arc mode the first click can supply all three analytic points. Later
// clicks sample the nearest curve or circle for an independent check.
export function dxfPick(data:DxfData,p:V,tolerance:number,mode:'point'|'arc'|'check'){
 let d=tolerance,point=p,arc:DxfArc|undefined
 const take=(v:V,a?:DxfArc)=>{
   const gap=dist(p,v)
   if(gap<d){d=gap;point=v;arc=a}
 }
 if(mode==='point'){
    for(const c of data.circles)take(c.o)
    for(const c of data.curves)take(c.o)
    for(const n of data.nodes)take(n)
 }else{
    for(const c of data.circles)take(polar(c.o,angle(sub(p,c.o)),c.r))
    for(const a of data.curves){
       const theta=-angle(sub(p,a.o))
       if(containsAngle(a,theta))take(pt(a.o.x+a.r*Math.cos(theta*rad),a.o.y-a.r*Math.sin(theta*rad)),a)
       take(a.a,a);take(a.b,a)
    }
 }
 return mode==='arc'&&arc?{point,picks:[arc.a,arc.m,arc.b]}:{point}
}
