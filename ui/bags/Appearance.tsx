import React,{useRef,useState} from 'react'
import {flushSync} from 'react-dom'
import {createRoot} from 'react-dom/client'
import {ImagePlus,RefreshCw,Trash2} from 'lucide-react'
import {Button,IconButton,Hint,NumberBox,Select,Segment,Switch} from '../Controls'
import {Logo} from '../Decal'
import {readLocalArt} from '../localArt'
import {errorText} from '../bridge'
import {toBase64} from '../bytes'
import {defaultFinish,freshKey,visiblePiping} from './finish'
import {Zippers} from './Zippers'
import type {Style,Scene} from '../types'
import type {Bag,BagFinish,BagAssets,Cloth,BagPlan} from '../bagModel'
import './details.css'

// Swatch weights are starting estimates, adjustable per fabric and run.
// Product references and bases are recorded in docs/bag-designer.md.
export const swatches:Record<string,number>={
 'Ripstop nylon':110,'Cordura 500D':220,'Cordura 1000D':300,
 'X-Pac VX21':210,'X-Pac VX42':297,'ECOPAK EPX200':200,
 'Dyneema composite':100,'Ultra-PE 200X':155,'GORE-TEX laminate':150,
 'TPU-coated nylon':220,'Canvas':340,'Waxed canvas':450
}
type Panel='face'|'edge'|'reinforcement'
type Print=NonNullable<BagFinish['print']>
export function Tint({label,value,set}:{label:string,value:string,set:(v:string)=>void}){
 return <label className="bagTint">{label}<input type="color" aria-label={label} value={value} onChange={e=>set(e.target.value)}/></label>
}

// The native static artwork reader permits only checked paths, fills and
// gradients. Rasterize that normalized drawing. Never load an input SVG URL.
async function importImage(f:File){
 const art=await readLocalArt(f)
 if('png' in art)return 'data:image/png;base64,'+art.png
 const [, ,w,h]=art.view
 if(!(w>0&&h>0)||Math.max(w/h,h/w)>100)throw Error('Choose an SVG with a visible drawing area.')
 const scale=1440/Math.max(w,h)
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 if(!ctx)throw Error('Could not prepare the print preview.')
 canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
 const host=document.createElement('div'),root=createRoot(host)
 try{
    const style={decalArt:art,decalMode:'original',decalHeight:h} as Style
    flushSync(()=>root.render(<svg xmlns="http://www.w3.org/2000/svg" width={canvas.width} height={canvas.height}
       viewBox={[-w/2,-h/2,w,h].join(' ')}><g transform="scale(1 -1)"><Logo id="cloth" style={style}/></g></svg>))
    const source=new XMLSerializer().serializeToString(host.firstElementChild!)
    const image=new Image()
    image.src='data:image/svg+xml;base64,'+toBase64(new TextEncoder().encode(source))
    await image.decode()
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    const result=canvas.toDataURL('image/png')
    if(result.length>8*1024*1024)throw Error('Export a smaller fabric print.')
    return result
 }finally{root.unmount()}
}
type Props={q:Bag,scene:Scene,plan?:BagPlan,update:(p:Partial<Bag>)=>void,assets:BagAssets,setAssets:(n:BagAssets)=>void}
export function Appearance({q,scene,plan,update,assets,setAssets}:Props){
 const [panel,select]=useState<Panel>('face'),[error,report]=useState(''),[busy,lock]=useState(false)
 const file=useRef<HTMLInputElement>(null),active=useRef(q)
 const lastPiping=useRef<BagFinish['piping']>(undefined)
 active.current=q
 const finish=q.finish??defaultFinish(q)
 const set=(p:Partial<BagFinish>)=>update({finish:{...finish,...p}})
 const cloth=finish[panel],p=finish.print,pipe=finish.piping
 const togglePiping=(on:boolean)=>{
   if(!on)lastPiping.current=pipe
   set({piping:on?lastPiping.current??{diameter:4,color:finish.trim}:undefined})
 }
 const color=(k:'trim'|'zip')=>(v:string)=>set({[k]:v})
 const fabric=(changes:Partial<Cloth>)=>set({[panel]:{...cloth,...changes}})
 const custom=!Object.hasOwn(swatches,cloth.name)
 const patch=(v:Partial<Print>)=>{if(p)set({print:{...p,...v}})}
 const add=async(f:File)=>{
   lock(true);report('')
   try{
     const src=await importImage(f)
     if(!file.current||active.current!==q){report('The bag changed. Pick the image again.');return}
     const id=Object.keys(assets).find(k=>assets[k]===src)??freshKey()
     setAssets({...assets,[id]:src})
     set({print:p?{...p,asset:id}:{asset:id,size:100,face:'both',mode:'single',rotation:0,x:0,y:0}})
   }catch(e){report(errorText(e))}finally{lock(false)}
 }
 return <>
   <Zippers scene={scene} plan={plan} q={q} update={update}/>
   <div className="bagGroupHead">Fabric</div>
   <Segment label="Fabric panel" value={panel} onChange={select} options={[[ 'face','Main panels'],['edge','Gusset'],['reinforcement','Patches']]}/>
   <Select aria="Fabric material" value={custom?'':cloth.name} set={v=>fabric(v?{name:v,gsm:swatches[v]}:{name:'Custom'})}
     options={[...Object.keys(swatches).map(k=>[k,k===cloth.name&&cloth.gsm!==swatches[k]?k+' · edited':k+' · '+swatches[k]+' g/m²'] as const),['','Custom fabric']]}/>
   {custom&&<input className="field bagText" value={cloth.name} maxLength={100} placeholder="Supplier and fabric" aria-label="Custom fabric name" onChange={e=>fabric({name:e.target.value})}/>}
   <NumberBox label="Fabric weight" unit="g/m²" min={0} max={5000} v={cloth.gsm} set={gsm=>fabric({gsm})}/>
   {panel==='reinforcement'&&<NumberBox label="Patch area per bag" unit="cm²" v={finish.patchArea} set={patchArea=>set({patchArea})} min={0} max={100000}/>}
   <Tint label={panel==='face'?'Panel color':panel==='edge'?'Gusset color':'Patch color'} value={cloth.color} set={color=>fabric({color})}/>
   {!q.finish?<Button onClick={()=>update({finish})}>Estimate weight with these fabrics</Button>:<p className="bagGuide">Weights are estimates. Use your supplier’s g/m² for a closer match.</p>}
   <div className="bagFieldGroup">
     <div className="bagGroupHead">Details</div>
     <Tint label="Edge binding" value={finish.trim} set={color('trim')}/>
     <Tint label="Default zipper" value={finish.zip} set={color('zip')}/>
     {q.kind!=='bar'&&<>
       <Switch label="Sewn piping" value={!!pipe} set={togglePiping}/>
       {pipe&&<>
         <NumberBox label="Piping diameter" v={pipe.diameter} min={1} max={12} set={diameter=>set({piping:{...pipe,diameter}})}/>
         <Tint label="Piping color" value={pipe.color} set={color=>set({piping:{...pipe,color}})}/>
         {visiblePiping(q)?.reduced&&<Hint warning>Reduce the piping diameter or widen the gusset to fit both seams. The preview limits each seam to 45% of the narrowest gusset width.</Hint>}
         <p className="bagGuide">Piping runs around both panels, inside the finished bag dimensions. Fabric weight excludes the piping.</p>
       </>}
     </>}
   </div>
   <div className="bagFieldGroup">
     <div className="bagGroupHead">Graphic or pattern</div>
     <input type="file" hidden ref={file} accept=".svg,.png,.jpg,.jpeg,.webp" aria-label="Bag artwork" onChange={e=>{
       const f=e.target.files?.[0];e.target.value='';if(f)void add(f)
     }}/>
     <div className="bagImageLoad">
       {p&&assets[p.asset]&&<img alt="Bag print" src={assets[p.asset]}/>}
       <Button disabled={busy} icon={p?RefreshCw:ImagePlus} onClick={()=>file.current?.click()}>{busy?'Preparing…':p?'Replace image':'Add image'}</Button>
       {p&&<IconButton title="Remove print" icon={Trash2} disabled={busy} onClick={()=>{set({print:undefined});report('')}}/>}
     </div>
     {(error||p&&!assets[p.asset])&&<Hint warning>{error||'This drawing has no copy of the print. Replace or remove it.'}</Hint>}
     {!p?<p className="bagGuide">Use PNG, JPEG, WebP or outlined SVG. A local copy travels with your bike and saved bag.</p>:<>
       <Segment label="Image layout" value={p.mode} onChange={mode=>patch({mode})} options={[[ 'single','One image'],['repeat','Tile pattern']]}/>
       <Select inline label="Print on" value={p.face} set={v=>patch({face:v as Print['face']})}
          options={[[ 'both','Both panels'],['outer',q.kind==='handlebar'?'Front':q.kind==='fork'?'Outboard':'Drive side'],['inner',q.kind==='handlebar'?'Bar side':q.kind==='fork'?'Inboard':'Non-drive'],['all','Panels + gusset']]}/>
       <NumberBox label={p.mode==='single'?'Image width':'Tile width'} v={p.size} min={1} max={5000} set={size=>patch({size})}/>
       <NumberBox label="Move right" v={p.x} min={-5000} max={5000} set={x=>patch({x})}/>
       <NumberBox label="Move up" v={p.y} min={-5000} max={5000} set={y=>patch({y})}/>
       <NumberBox label="Rotation" unit="°" v={p.rotation} min={-360} max={360} set={rotation=>patch({rotation})}/>
       <Button onClick={()=>patch({x:0,y:0,rotation:0})}>Center image</Button>
       <p className="bagGuide">View both sides in 3D. Graphics are positioned from the center of each panel.</p>
     </>}
   </div>
 </>
}
