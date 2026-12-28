import React,{useState,useEffect,useMemo} from 'react'
import {ArrowDownToLine,Plus,Trash2,Check,FileDown,Printer,TriangleAlert,Repeat2,ChevronRight,ScanLine} from 'lucide-react'
import {useV} from './studio'
import {Switch,Button,IconButton,Segment,Select,NumberBox,Hint,ModalBox} from './Controls'
import {Scene,Contact,Relief,shopName,shortName,Solution} from './types'
import {compact,fmt,clamp} from './math'
import {pair,stayEnd} from './shop'
import {solveDesign,saveOutput,rpc,errorText} from './bridge'
import {SheetPreview} from './print/svg'
import {reliefDetail,reliefPlan,reliefSheets} from './print/reliefs'
import {pdfFile} from './print/pdf'
import {hardware} from './print/gaps'
import {reliefDxf} from './output/dxf'
import {edgeFor,enabledReliefs,nearestEdge,projected,readyStays,reliefFace,outlinedStays} from './relief'
import './fittings.css'
import './reliefs.css'

const first=(tube:string):Relief=>({tube,enabled:true,offset:180,depth:4,outside:false,fromB:false,widthMode:false,size:70})
const tubes=['cs','csL','ss','ssL'].map(id=>[id,(id.startsWith('cs')?'CS':'SS')+(id.endsWith('L')?' · Non-drive':' · Drive')] as const)
export function ReliefDialog(){
 const v=useV(),{doc,prefs}=v
 const [rows,change]=useState<Relief[]>(()=>v.s.reliefs.length?v.s.reliefs.map(r=>r.spec):[first(v.stay)])
 const [i,pick]=useState(()=>v.sub.startsWith('relief/')?clamp(Number(v.sub.slice(7))-1,0,rows.length-1):Math.max(0,rows.findIndex(r=>r.tube===v.stay)))
 useEffect(()=>{if(v.sub.startsWith('relief/'))v.setSub('')},[])
 const [preview,set]=useState<Scene>(),[error,fail]=useState(''),[saving,lock]=useState(false)
 const design=useMemo(()=>({...doc.design,reliefs:rows}),[doc.design,rows])
 const busy=saving||preview?.doc.design!==design
 useEffect(()=>{
   let live=true
   fail('')
   const timer=setTimeout(()=>solveDesign(doc,design).then(s=>{if(live)set({doc:{...doc,design},s})}).catch(e=>{if(live)fail(errorText(e))}),36)
   return()=>{live=false;clearTimeout(timer)}
 },[design,doc])
 const scene=preview??v.data
 const f=rows[i],r=scene.s.reliefs[i]?.spec.tube===f?.tube?scene.s.reliefs[i]:undefined,m=r?.mark
 const edges=r?scene.s.relief_edges[r.spec.tube]:undefined
 const on=enabledReliefs(scene),ready=readyStays(scene),all=outlinedStays(scene)
 const update=(patch:Partial<Relief>)=>change(rs=>rs.map((p,j)=>j===i?{...p,...patch}:p))
 const duplicate=(p:Relief)=>{change([...rows,p]);pick(rows.length)}
 const remove=()=>{change(rows.filter((_,j)=>j!==i));pick(Math.max(0,i-1))}
 const add=()=>duplicate({...first(f?.tube||v.stay),offset:f&&Math.abs(f.offset-180)<50?95:180})
 const reverse=(fromB:boolean)=>update({fromB,offset:m?(fromB?m.edgeB:m.edgeA):f.offset})
 const switchMode=(widthMode:boolean)=>{
   if(busy||!r||widthMode===f.widthMode)return
   const size=widthMode?r.width:r.diameter
   if(size<.01||size>4000||f.depth*2>=size){v.say('Adjust width or depth before switching input.','error');return}
   update({widthMode,size})
 }
 const gaps=f?scene.s.gaps.filter(c=>c.id===f.tube&&c.valid):[]
 const locate=(c:Contact)=>{
   if(!edges)return
   const outside=c.kind!=='tire'
   const hit=nearestEdge(edgeFor(edges,outside),projected(scene,c.id,c.surface))
   update({outside,offset:f.fromB?hit.length-hit.offset:hit.offset})
 }
 const save=async(mode:'pdf'|'dxf'|'one')=>{
   if(busy)return
   lock(true)
   try{
     const ctx={...scene,shop:prefs.shop,print:prefs.print}
     const name=doc.name+' - '+(mode==='one'?shortName(f.tube)+' reliefs':'stay reliefs')
     if(mode==='dxf'){
       if(await saveOutput(name,'dxf',reliefDxf(scene).file()))v.say('Saved relief DXF.','ok')
     }else{
       const pages=reliefSheets(ctx,mode==='one'?f.tube:undefined)
       if(!pages.length)throw Error('Enable a relief before printing.')
       if(await saveOutput(name,'pdf',await pdfFile(pages,doc,'Stay reliefs')))v.say('Saved '+pages.length+(pages.length===1?' page.':' pages.'),'ok')
     }
   }catch(e){v.problem(e)}finally{lock(false)}
 }
 const commit=async()=>{
   if(busy)return
   const action=v.patch({reliefs:rows})
   if(f&&v.page==='Stays')v.setStay(f.tube)
   v.dismiss()
   await action
 }
 return <ModalBox units wide extra="fittingModal reliefModal" title="Stay reliefs" tag="Leveled top view  /  Millimeters" foot={<>
   <Button icon={FileDown} disabled={busy||!on.length} onClick={()=>save('pdf')}>All reliefs PDF</Button>
   <Button icon={Printer} disabled={busy||!f||!all.includes(f.tube)} onClick={()=>save('one')}>This stay PDF</Button>
   <Button icon={ArrowDownToLine} disabled={busy||!ready.length} onClick={()=>save('dxf')}>Profiles DXF</Button>
   <span className="grow"/>
   <span className="minor">{ready.length} of {all.length} stays ready for 1:1</span>
   <Button onClick={v.dismiss}>Cancel</Button>
   <Button kind="primary" icon={Check} disabled={busy||!!error} onClick={commit}>Apply reliefs</Button>
 </>}>
 <div className="fittingGrid">
  <aside className="fittingList">
    <div className="fittingHead"><strong>Reliefs · {rows.length}</strong><IconButton title="Add relief" icon={Plus} onClick={add} disabled={rows.length>=32}/></div>
    <div className="fittingMenu">
     {rows.map((p,j)=><button key={j} className={j===i?'current':''} onClick={()=>pick(j)}>
       <span className="fittingId" style={{background:p.enabled?'#b95417':'#89919a'}}>{j+1}</span>
       <span>{shortName(p.tube)} · {reliefFace(p)}<small>{p.enabled?compact(p.offset)+' from '+(p.fromB?'B':'A'):'Off'}</small></span>
       {p.enabled&&scene.s.reliefs[j]?.holds.length?<TriangleAlert size={15} color="#b24b1f"/>:j===i?<ChevronRight size={15}/>:null}
     </button>)}
    </div>
    {f&&<div className="fittingClones">
     <p>Each stay has its own reliefs, even when the bends are linked.</p>
     <Button icon={Repeat2} disabled={busy||rows.length>=32} onClick={()=>duplicate({...f,tube:pair(f.tube)})}>Mirror to {shortName(pair(f.tube))}</Button>
     <Button icon={Trash2} onClick={remove}>Remove relief</Button>
    </div>}
  </aside>
  <div className="fittingBody">
   <div className="fittingHead"><strong>{f?'#'+(i+1)+' · '+shopName(f.tube)+' · '+reliefFace(f):'Stay layouts'}</strong><span>Front → · Drive ↓</span></div>
   {error?<Hint warning>{error}</Hint>:f&&r?<>
     <div className="reliefCard">
       <div className="reliefEnds"><b>A · Dropout</b><span>Follow the blue edge</span><b>B · {stayEnd(scene,f.tube)}</b></div>
       <SheetPreview sheet={reliefPlan(scene,f.tube,i)} className="reliefOverview"/>
       <input type="range" min={0} max={r.edgeLength} step={.1} aria-label="Move edge mark from A" value={clamp(f.fromB?r.edgeLength-f.offset:f.offset,0,r.edgeLength)} onChange={e=>update({offset:f.fromB?r.edgeLength-Number(e.target.value):Number(e.target.value)})}/>
     </div>
     {m&&<div className="reliefReadings">
       <span>Mark position · mm</span><span>From A</span><span>From B</span>
       <b>Along {reliefFace(r.spec).toLowerCase()} edge</b><b>{fmt(m.edgeA,2)}</b><b>{fmt(m.edgeB,2)}</b>
       <span>Projected run</span><span>{fmt(m.run,2)}</span><span>{fmt(m.back,2)}</span>
       <span>Developed centerline ≈</span><span>{fmt(m.station,2)}</span><span>{fmt(scene.s.tubes[f.tube].length-m.station,2)}</span>
     </div>}
     <div className="fittingHead"><strong>Profile detail</strong><span>{m?.first!=null&&m?.last!=null?'Edge limits '+fmt(m.first,2)+' – '+fmt(m.last,2)+' from A':'Check intersection'}</span></div>
     <SheetPreview sheet={reliefDetail(scene,i)} className="reliefDetail"/>
     {!f.enabled?<Hint>This relief is stored but off. It is omitted from drawings and checks.</Hint>:r.holds.length?<Hint warning>Hold · {r.holds.join(' ')} This stay has no 1:1 relief sheet or DXF.</Hint>:
        <Hint>{r.hints.join(' ')} The dashed line shows the original edge. Clearance uses the full tube.</Hint>}
   </>:!rows.length?<Button icon={Plus} onClick={add}>Add first relief</Button>:<p>Calculating the edges…</p>}
  </div>
  <aside className="fittingForm">
   {f&&<>
    <Switch label="Include relief" value={f.enabled} set={enabled=>update({enabled})}/>
    <Select label="Stay" aria="Relief stay" inline value={f.tube} options={tubes} set={tube=>update({tube})}/>
    <Segment label="Relief face" value={f.outside?'out':'in'} options={[['in','Inside'],['out','Outside']]} onChange={n=>update({outside:n==='out'})}/>
    <p>Inside faces the wheel. Changing faces keeps the same edge distance.</p>
    <div className="overline">Edge mark</div>
    <Select inline label="From" aria="Measure relief from" disabled={busy} value={f.fromB?'B':'A'} options={[['A','A · Dropout'],['B','B · '+stayEnd(scene,f.tube)]]} set={n=>reverse(n==='B')}/>
    <NumberBox label="Edge distance" v={f.offset} min={0} max={10000} set={offset=>update({offset})}/>
    <div className="overline">Circular profile</div>
    <Segment label="Relief size method" value={f.widthMode?'W':'D'} options={[['D','Diameter'],['W','Width']]} onChange={n=>switchMode(n==='W')}/>
    <NumberBox label={f.widthMode?'Flat chord':'Circle diameter'} v={f.size} min={.01} max={4000} set={size=>update({size})}/>
    <NumberBox label="Relief depth" v={f.depth} min={.01} max={100} step={.5} set={depth=>update({depth})}/>
    <p>Width is the chord on a straight edge. The span on a bend can differ.</p>
    {gaps.length>0&&<>
      <div className="overline">Move to closest gap</div>
      <div className="reliefGaps">{gaps.map(c=><Button key={c.kind+c.index} icon={ScanLine} disabled={busy} title={'Locate the '+hardware(scene,c)+' gap on the '+(c.kind==='tire'?'inside':'outside')+' edge'} onClick={()=>locate(c)}>{hardware(scene,c)}<span className="grow"/>{fmt(c.gap,2)} mm</Button>)}</div>
      {doc.design.g.referenceCrank&&gaps.some(c=>c.kind!=='tire')&&<p>Crank hidden in source. Confirm its dimensions.</p>}
    </>}
   </>}
  </aside>
 </div>
 </ModalBox>
}
