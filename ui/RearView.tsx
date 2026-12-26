import React,{useState,useMemo,useRef} from 'react'
import {ArrowDownToLine,ArrowLeftRight,ArrowRight,Box,CircleDot,Crosshair,Layers,MoveHorizontal,Printer,ScanLine,TriangleAlert} from 'lucide-react'
import {Button,IconButton,Metric,Select,Switch,NumberBox,Stat,Hint,Segment} from './Controls'
import {useV} from './studio'
import {useHoodPreview} from './useHoodPreview'
import type {HoodDrawing} from './scene/drawingHoods'
import {DropoutArt,YokeArt} from './RearArtwork'
import {yokeArm} from './scene/yokeBody'
import {dropoutBody} from './scene/dropoutBody'
import {placedModels} from './partModels'
import {modelOutline,modelPlan} from './scene/referenceOutline'
import {Scene,V,shortName,shopName} from './types'
import {fmt,compact,pt,add,mul,off,clamp,mid,dist,linePath,cos,sin,sub} from './math'
import {StayPair,Slice,ViewLeft,sectionName,projectedTube,projectRear,tirePlan,rearSlice,referenceStops,trialStation,stationMax} from './rear'
const ink=['#1262CE','#027E74'],fill=['#DBEAFE','#CDF2EA']
const pale='#DEE7F1',dark='#1F3650',soft='#7488A1',hot='#E56A25'
const chooseSide=(left:boolean)=>left?1:0
export const currentPair=(stay:string)=>stay.slice(0,2) as StayPair

function Across({a,b,y,text,color=dark,size=7}:{a:number,b:number,y:number,text:string,color?:string,size?:number}){
 const x=(a+b)/2,k=size*.48,w=text.length*size*.61+size
 if(b<=a)return null
 return <g>
  <path d={`M${a} ${y}H${b} M${a} ${y-k}v${2*k}M${b} ${y-k}v${2*k}`} fill="none" stroke={color} strokeWidth={size*.065}/>
  {[a,b].map((p,i)=><path key={i} d={`M${p} ${y} l${k*(i?-1:1)} ${-k*.37}v${k*.74}Z`} fill={color}/>)}
  <rect x={x-w/2} y={y-size*.76} width={w} height={size*1.54} fill="white" rx={size*.36} fillOpacity=".94"/>
  <text x={x} y={y+size*.34} textAnchor="middle" fontFamily="var(--mono)" fontSize={size} fill={color}>{text}</text>
 </g>
}

// Display only. The section probe still reports the actual stay walls.
const RearContext=React.memo(function RearContext({scene,plan,chain}:{scene:Scene,plan:boolean,chain:boolean}){
 const models=placedModels(scene)
 const covered=(mount:string,left:boolean)=>models.some(p=>p.model.mount===mount&&(p.model.side==='whole'||p.left===left))
 const drive=chain&&!covered('yoke',false)?yokeArm(scene,false):undefined
 const far=chain&&(plan||scene.doc.design.g.yokeSplit)&&!covered('yoke',true)?yokeArm(scene,true):undefined
 return <g data-stay-hardware={plan?'plan':'side'} opacity=".92">
   {(drive||far)&&<YokeArt scene={scene} drive={drive} left={far} top={plan} sample={false}/>}
   {(plan?[true,false]:[false]).map(left=>{
      const body=!covered('dropout',left)&&dropoutBody(scene,left)
      return body?<DropoutArt scene={scene} body={body} key={String(left)} top={plan} sample/>:null
   })}
   {models.map(({model,start,angle,sign,left},i)=>{
      if(model.mount==='yoke'&&!chain||left&&!plan&&model.side!=='left')return null
      const path=plan?modelPlan(model,angle):modelOutline(model)
      if(!path)return null
      const transform=plan?`translate(${start.x} ${-start.z}) scale(1 ${sign})`:`translate(${start.x} ${start.y}) rotate(${angle})`
      return <path key={i} data-placed-part={model.mount} transform={transform} d={path} stroke="#576d82" strokeWidth=".8"
         fill="#b2c2d4" fillRule="evenodd" opacity={!plan&&left?.45:1}/>
   })}
 </g>
})

function Projection({scene,preview,cut,view,go,both,showTire}:{scene:Scene,preview:HoodDrawing,cut:Slice,view:ViewLeft,go:(n:number)=>void,both:boolean,showTire:boolean}){
 const {s,doc}=scene,{g}=doc.design,{p,m,tubes}=s
 const {pair,x}=cut
 const plan=view==='plan',color=plan?soft:dark
 const project=(v:V)=>projectRear(v,view)
 const ref=useRef<SVGSVGElement>(null)
 const keys=both?[pair==='cs'?'ss':'cs',pair]:[pair]
 const ids=keys.flatMap(q=>[q+'L',q])
 const {edges:trial,unresolved}=preview
 const parts=useMemo(()=>ids.map(id=>({id,...projectedTube(tubes[id],view,tubes[id].rimA||trial[id],tubes[id].rimB)})),[s,both,pair,view,trial])
 const surface=parts.flatMap(o=>o.outline)
 const minX=Math.min(p.rear.x-48,...surface.map(q=>q.x-9)),maxX=Math.max(31,...surface.map(q=>q.x+7))
 const half=Math.max(95,g.hubWidth/2+40,...(doc.design.hoods||[]).map(h=>g.hubWidth/2+h.inner+h.width+10),...surface.map(v=>Math.abs(v.y)+10))
 const maxY=plan?half:Math.max(...surface.map(q=>q.y),p.rear.y+60)+34
 const minY=plan?-half:Math.min(...surface.map(q=>q.y),-18,p.rear.y-43)-31
 const H=maxY-minY,W=maxX-minX
 const font=Math.max(W/53,H/28)
 const adjust=(e:React.PointerEvent)=>{
   const matrix=ref.current?.getScreenCTM()
   if(matrix){
     const v=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
     go(clamp(Math.round((v.x-p.rear.x)*10)/10,0,stationMax(scene)))
   }
 }
 const rear=project(p.rear)
 const y0=plan?0:p.rear.y
 const line=plan?tirePlan(scene):[]
 const safeX=clamp(x,minX+font*3.1,maxX-font*3.1)
 return <svg ref={ref} aria-label={plan?'Installed stays from above':'Installed stays from drive side'} viewBox={`${minX} ${-maxY-font*1.8} ${W} ${H+font*3.6}`}
   className="stayProjection" onPointerDown={e=>{if(e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);adjust(e)}}
   onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))adjust(e)}}
   onDoubleClick={()=>go(trialStation(scene,pair))}>
  <g transform="scale(1 -1)">
   {showTire&&(plan?<path d={linePath(line,true)} stroke="#BCCAD8" strokeWidth={.9} fill="#EDF2F8"/>:<circle cx={p.rear.x} cy={p.rear.y} r={(g.rearDia-g.rearTire)/2} fill="none" stroke="#E5ECF3" strokeWidth={g.rearTire}/>)}
   {plan&&g.bbPresent&&s.gaps.filter(a=>a.kind==='ring').map((a,i)=><rect key={i} x={-a.high} y={-a.face-a.thickness} width={a.high*2} height={a.thickness} fill="#A1AFBF" opacity=".9"/>)}
   <path d={`M${p.rear.x} ${minY}V${maxY}M0 ${minY}V${maxY}M${minX} 0H${maxX}`} fill="none" stroke="#98AEC4" strokeDasharray="6 2 1 2" strokeWidth=".68"/>
   <RearContext scene={scene} plan={plan} chain={keys.includes('cs')}/>
   {plan?<g>
     <rect x={p.rear.x-g.rearAxle/2} width={g.rearAxle} y={-g.hubWidth/2} height={g.hubWidth} rx="2" fill="#B2BFCE" stroke="#687C95"/>
     {g.bbPresent&&<rect x={-doc.design.tubes.bb.h/2} width={doc.design.tubes.bb.h} y={-g.bbWidth/2} height={g.bbWidth} rx="2" fill="#D0DCE8" stroke="#73879D"/>}
   </g>:<>
     {g.bbPresent&&<circle r={doc.design.tubes.bb.h/2} fill="white" stroke="#687C95"/>}
     <circle cx={rear.x} cy={y0} r={g.rearAxle/2+4} fill="#D0DCE8" stroke="#687C95"/>
   </>}
   {keys.map(t=>{
     const id=t==='cs'?'cbr':'sbr',tube=tubes[id]
     if(!(t==='cs'?g.enableCSBridge:g.enableSSBridge))return null
     if(!tube)return null
     const a=project(tube.a),b=project(tube.b),w=doc.design.tubes[id].h
     return plan?<line key={id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={soft} strokeWidth={w}/>:<circle key={id} cx={a.x} cy={a.y} r={w/2} fill={soft}/>
   })}
   {parts.map(({id,axis,outline,cut,rawA})=>{
      const t=tubes[id],selected=id.startsWith(pair),left=id.endsWith('L'),i=chooseSide(left),col=t.form_ok?ink[i]:hot
      const draft=!t.rimA&&trial[id]
      return <g key={id} data-installed-stay={id} opacity={selected?1:.41}>
        <path d={linePath(outline,true)} fill={fill[i]} stroke={col} strokeWidth={.95} strokeDasharray={!selected?'4 2':undefined} fillOpacity=".85"/>
        {cut&&draft&&<path data-draft-hood={id} data-hood-state={draft.kind} d={linePath(cut)} stroke={draft.kind==='limited'?'#bd3321':'#ac4919'} strokeWidth="1.2" strokeDasharray="3 1.5" fill="none"><title>{draft.message} Cutting remains on hold.</title></path>}
        {rawA&&unresolved[id]&&<path data-unresolved-hood={id} d={linePath(rawA)} stroke="#bd3321" strokeWidth="1.5" strokeDasharray="2 1" fill="none"><title>{unresolved[id]}</title></path>}
        <path d={linePath(axis)} fill="none" stroke={col} strokeWidth=".55" strokeDasharray="6 2 1 2"/>
        {selected&&t.bends.flatMap((b,j)=>[b.start,b.end].map((v,k)=>{
           const a=project(v)
           return <circle key={2*j+k} r={1.85} cx={a.x} cy={a.y} fill={k?col:'white'} stroke={col} strokeWidth={.85}/>
        }))}
        {selected&&[t.a,t.b].map((a,j)=><circle key={j} r="2.35" cx={project(a).x} cy={project(a).y} stroke="white" strokeWidth=".8" fill={col}/>)}
      </g>
   })}
  </g>
  <g fontSize={font} fontWeight={570}>
    {plan&&<><text x={minX+4} y={-maxY} fill={ink[1]}>Left · non-drive</text>
     <text x={minX+4} y={-minY+font*.95} fill={ink[0]}>Right · drive</text></>}
    <text x={maxX-5} y={-maxY} textAnchor="end" fill={soft}>Front →</text>
    <path d={`M${x} ${-maxY}V${-minY}`} stroke={hot} strokeWidth="1.3" fill="none"/>
    <g transform={`translate(${safeX} ${-maxY})`}>
     <rect x={-font*3.1} y={-font*1.18} width={font*6.2} height={font*1.67} rx={font*.42} fill="#cc571e"/>
     <text textAnchor="middle" fill="white" fontSize={font*.92} y={0} fontFamily="var(--mono)">{fmt(cut.station,1)}</text>
    </g>
    {cut.station>80&&<Across a={p.rear.x} b={x} y={-minY-font*.7} color={dark} size={font*.93} text={fmt(cut.station,1)+' mm'}/>}
  </g>
 </svg>
}

function SectionCut({scene,cut,showTire}:{scene:Scene,cut:Slice,showTire:boolean}){
 const {s}=scene,{p,tubes}=s,{left,right,inside,outside,span}=cut
 const pts=[...left.curves.flat(),...right.curves.flat()]
 const y=pts.length?(Math.min(...pts.map(q=>q.y))+Math.max(...pts.map(q=>q.y)))/2:p.rear.y
 const half=Math.max(65,...pts.map(q=>Math.abs(q.x)+14),...pts.map(q=>Math.abs(q.y-y)+30))
 const h=half*1.46,u=half/86
 const f=5.45*u
 const lo=pts.length?Math.min(...pts.map(q=>q.y)):y,hi=pts.length?Math.max(...pts.map(q=>q.y)):y
 const gauge=(a:number,b:number,yp:number,mm:number,desc:string)=>{
    const high=yp< -y
    return <g>
       <path d={`M${a} ${yp}V${-(high?hi:lo)} M${b} ${yp}V${-(high?hi:lo)}`} stroke={soft} strokeWidth={.26*u} fill="none"/>
       <Across a={a} b={b} y={yp} size={f} text={fmt(mm,2)+' '+desc}/>
    </g>
 }
 return <svg className="stationSection" aria-label="Cross section looking forward from rear" viewBox={`${-half} ${-y-h/2} ${half*2} ${h}`}>
  <defs><pattern id="stayTirePlot" x="0" y="0" patternUnits="userSpaceOnUse" width={5*u} height={5*u} patternTransform="rotate(35)">
   <rect width={5*u} height={5*u} fill="#EFF3F8"/><path d={`M0 0 V${5*u}`} stroke="#D0DBE6" strokeWidth={1*u}/>
  </pattern></defs>
  <g transform="scale(1 -1)">
    {showTire&&cut.tire.map((v,i)=><path key={i} d={linePath(v,true)} strokeWidth={u*.46} stroke="#8A9EB5" fill="url(#stayTirePlot)"/>)}
    {cut.ring.map((v,i)=><path key={i} d={linePath(v,true)} stroke={soft} fill="#B6C5D5" strokeWidth=".5"/>)}
    <path d={`M0 ${y-h/2} V${y+h/2} M${-half} 0H${half}`} fill="none" stroke="#738CA7" strokeWidth={.29*u} strokeDasharray={`${5*u} ${1.4*u} ${u} ${1.4*u}`}/>
    {[right,left].map((s,i)=><g key={i} stroke={s.valid?ink[i]:hot} strokeWidth={.66*u} fill={s.valid?fill[i]:'#FFEADF'}>
      {s.curves.map((q,k)=><path key={k} d={linePath(q,true)} fillOpacity=".84"/>)}
      {s.centers.map(({p},j)=><path key={j} strokeWidth={.38*u} d={`M${p.x-u*3} ${p.y}h${u*6} M${p.x} ${p.y-u*3}v${u*6}`}/>)}
    </g>)}
  </g>
  {inside!=null&&inside>0&&gauge(left.hi,right.lo,-hi-13*u,inside,'inside')}
  {outside!=null&&outside>0&&gauge(left.lo,right.hi,-lo+13*u,outside,'outside')}
  {!pts.length&&<g><rect x={-half*.85} y={-y-f*2} width={half*1.7} height={f*4} rx={f} fill="white"/><text x="0" y={-y+f*.3} textAnchor="middle" fill={soft} fontSize={f}>No stay at this section</text></g>}
 </svg>
}
function MeasureCell({value,label,warn=false,decimals=2}:{value:number|null,label:string,warn?:boolean,decimals?:number}){
 return <div className={'probeNum'+(warn?' alert':'')}><small>{label}</small><b>{value===null?'—':fmt(value,decimals)}{value!=null&&<em> mm</em>}</b></div>
}

export function RearView(){
 const v=useV(),{s,doc,g,stay}=v,pair=currentPair(stay)
 const [projection,view]=useState<ViewLeft>('plan'),[both,overlay]=useState(false),[showTire,show]=useState(true)
 const stops=useMemo(()=>referenceStops(v.data,pair),[s,pair])
 const max=stationMax(v.data)
 const at=clamp(v.probe[pair]??trialStation(v.data,pair),0,max)
 const go=(n:number)=>v.setProbe(old=>({...old,[pair]:n}))
 const cut=useMemo(()=>rearSlice(v.data,at,pair),[s,at,pair])
 const {left,right,inside,outside,middle,span}=cut
 const blocked=!s.tubes[pair].form_ok||!s.tubes[pair+'L'].form_ok
 const closest=s.gaps.filter(a=>a.id.startsWith(pair)&&a.kind==='tire'&&a.valid).sort((a,b)=>a.gap-b.gap)[0]
 const current=stops.findIndex(a=>Math.abs(a[1]-at)<.001)
 const over=middle!=null&&Math.abs(middle)>=.005?(middle>0?'drive':'left'):'center'
 const z=(n:number|null)=>n==null?'—':fmt(n,2)
 const preview=useHoodPreview(v.data)
 const {edges:trial,unresolved}=preview
 const other=pair==='cs'?'ss':'cs'
 const shown=[stay,stay===pair?pair+'L':pair,...both?[other,other+'L']:[]]
 const review=shown.find(id=>unresolved[id]&&s.tubes[id].form_ok)||shown.find(id=>trial[id]?.kind==='limited')
    ||shown.find(id=>trial[id]?.kind==='reference')||shown.find(id=>trial[id])
 const toExport=(kind:string)=>{v.setSub(kind);v.setModal('export')}
 return <div className="shopdeck rearDeck">
   <div className="shopmetrics">
     <MeasureCell label="Inside span" value={inside} warn={inside!=null&&inside<0}/>
     <MeasureCell label="Center to center" value={span}/>
     <MeasureCell label="Outside span" value={outside}/>
     <MeasureCell label={'Midpoint · '+over} value={middle==null?null:Math.abs(middle)}/>
     <MeasureCell label="Min. tire gap" value={blocked?null:closest?.gap??null} warn={!!closest&&closest.gap<g.minGap}/>
   </div>
   <section className="shopcard rearBox">
     <div className="probeControls">
       <Segment label="Installed projection" value={projection} onChange={view} options={[['plan','Top'],['side','Side']]}/>
       <IconButton icon={Layers} title="Show both stay pairs" active={both} onClick={()=>overlay(!both)}/>
       <Switch label="Tire" value={showTire} set={show}/>
       <div className="grow"/>
       <Select aria="Jump to reference" value={current<0?'auto':String(current)} set={k=>{if(k!=='auto')go(stops[+k][1])}} options={[['auto','Custom station'],...stops.map(([label,n],i)=>[String(i),label] as [string,string])]}/>
       <NumberBox label="From axle" min={0} max={max} v={at} set={go} digits={2} help="Horizontal distance forward from rear axle, parallel to the ground."/>
     </div>
     <div className="probeViews">
      <div className="tubeProjection">
       <div className="viewText"><MoveHorizontal size={15}/>{projection==='plan'?'From above':'From drive side'} · drag the cut line</div>
       <Projection scene={v.data} preview={preview} cut={cut} go={go} view={projection} both={both} showTire={showTire}/>
      </div>
      <div className="probeCut">
       <div className="viewText"><ScanLine size={15}/> Section · looking forward</div>
       <SectionCut scene={v.data} cut={cut} showTire={showTire}/>
       <div className="probeLegend"><i/>Left<span className="grow"/>Drive<i/></div>
      </div>
     </div>
     <div className="stationRange">
       <button onClick={()=>go(0)}>Axle</button>
       <input type="range" aria-label="Section station" min={0} max={max} step={.1} value={at} onChange={e=>go(+e.target.value)}/>
       <button onClick={()=>go(s.m.chainX)}>BB</button>
     </div>
     <div className="probeShortcuts">{stops.map(([name,n],i)=><button key={i} onClick={()=>go(n)} className={current===i?'active':''}>{name}</button>)}</div>
   </section>
   {review&&<div className="hoodReview">
     <TriangleAlert size={15}/>
     <span>{unresolved[review]?shopName(review)+' · Uncut end. '+unresolved[review]:
        trial[review]?.kind==='limited'?shopName(review)+' · '+trial[review]?.message:
        trial[review]?.kind==='reference'?shopName(review)+' · Preset hood only. Measure the flange before cutting.':
        'Dashed miters are drafts. Check the flange before cutting.'}</span>
     <button className="linkBtn" onClick={()=>{v.setStay(review);v.setEnd('A');v.setModal('hardwareFit')}}>Check landing <ArrowRight size={14}/></button>
   </div>}
   {blocked&&<Hint warning>At least one stay is unresolved. Clear bend errors before using these dimensions.</Hint>}
   <section className="shopcard probeData">
    <table className="table">
     <thead><tr><th>At this section</th><th>In from A*</th><th>Off center</th><th>Height from BB</th><th>Inside edge</th><th>Outside edge</th></tr></thead>
     <tbody>{[left,right].map((r,i)=>{
        const point=r.centers.length===1&&r.valid?r.centers[0]:undefined
        const valid=r.valid
        return <tr key={r.id}>
         <td><button className="probeSide" onClick={()=>v.setStay(r.id)} style={{color:ink[1-i]}}><CircleDot size={14}/>{i?'Right · drive':'Left · non-drive'}</button></td>
         <td>{z(point?.d??null)}</td><td>{z(point?Math.abs(point.p.x):null)}</td><td>{z(point?point.p.y:null)}</td>
         <td>{z(valid?i?r.lo:-r.hi:null)}</td><td>{z(valid?i?r.hi:-r.lo:null)}</td>
        </tr>
     })}</tbody>
    </table>
    <div className="probeNote"><span>*Along each stay from dropout joint A. Edges are lateral offsets. Spans are projected across this cut. Check tire clearance separately.</span>
     <Button kind="subtle" icon={Crosshair} onClick={()=>{v.selectGap('tire-'+(closest?.id||stay)+'-0');v.go('Clearance')}}>Check gap</Button>
     <Button kind="subtle" icon={Printer} onClick={()=>toExport('RearFull')}>1:1 plan</Button>
    </div>
   </section>
 </div>
}
