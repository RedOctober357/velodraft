import React,{useEffect,useRef,useState} from 'react'
import {Check,BookmarkPlus,ChevronDown,ChevronUp,Eye,Brush,Copy,Paintbrush,RotateCcw,Undo2,ArrowRightLeft,PaintBucket,Palette,Image,Sun} from 'lucide-react'
import {useV} from './studio'
import {Style,Doc,tubeLabel,activeIds} from './types'
import {Button,IconButton,Section,NumberBox,Stat,Select,Segment,Switch,Hint} from './Controls'
import {DecalControls} from './DecalControls'
import {HeadBadge} from './HeadBadge'
import {hasLogo} from './Decal'
import {tubePaint} from './paint'
import {compact,fmt} from './math'

const samples=[
 ['Flame','#ee642e','#282f3c','#fff8ee','#2e3848','#bd8c60','solid'],
 ['Slate & sun','#3c6473','#f1ad37','#fff9e9','#293c47','#bf916c','contrast'],
 ['Spruce','#216963','#183736','#e7d3ab','#233137','#2c3232','rear'],
 ['Alpine','#ecebe5','#597dac','#162a42','#263243','#ba9168','split'],
 ['Cobalt','#205fb5','#1cb4b4','#f8fafc','#253b52','#1f2427','fade'],
 ['Lavender','#ae92c5','#4c3c7b','#fbf2e5','#413b51','#262730','fade'],
 ['Mulberry','#6c2844','#e49d96','#f3cdb9','#672a42','#d4a475','contrast'],
 ['Copper','#bc613f','#554135','#ffecbf','#362f29','#22272b','rear'],
 ['Sand','#daba8a','#484f44','#30382d','#3b4238','#33322b','split'],
 ['Glacier','#a4c6d9','#e5edf5','#152c48','#37465b','#2b3238','fade'],
 ['Graphite','#373c46','#14191c','#dde5ea','#272b30','#282c30','solid'],
 ['Pistachio','#b6cc76','#32634a','#173f33','#283833','#c3a377','contrast'],
] as const

export function ColorField({label,color,change}:{label:string,color:string,change:(c:string)=>void}){
 const [input,edit]=useState(color),[draft,pick]=useState(''),ref=useRef<HTMLInputElement>(null)
 useEffect(()=>{edit(color);pick('')},[color])
 const apply=()=>{
    const q=input.trim().replace(/^#/,'')
    if(!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(q)){edit(color);return}
    const c='#'+(q.length===3?[...q].map(ch=>ch+ch).join(''):q).toLowerCase()
    if(c!==color)change(c);edit(c)
 }
 return <div className="colorfield">
  <span>{label}</span>
  <div>
   <label title={'Choose '+label.toLowerCase()} style={{background:draft||color}}>
    <input type="color" ref={ref} aria-label={'Pick '+label} value={draft||color} onChange={e=>{pick(e.target.value);change(e.target.value)}}/>
   </label>
   <input className="chiphex" aria-label={label+' hex'} value={input} maxLength={7} onChange={e=>edit(e.target.value)} onBlur={apply} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();if(e.key==='Escape')edit(color)}}/>
  </div>
 </div>
}
const hardware=[
  ['fork','Fork'],['bar','Bar & stem'],['tape','Grip / tape'],['saddle','Saddle'],['post','Seatpost'],['rim','Rims'],['spoke','Spokes'],['tire','Tread'],['sidewall','Sidewalls']
] as const
export function Finish(){
 const v=useV(),k=v.doc.style
 const set=(values:Partial<Style>,record=true)=>v.paint(values,record)
 const [tube,select]=useState('tt'),[mark,where]=useState('dt'),[name,title]=useState('')
 const [replace,ask]=useState('')
 const decal=useRef<HTMLDivElement>(null)
 const [decalVisit,openDecal]=useState(0)
 useEffect(()=>{
    if(v.sub!=='find-decal'&&v.sub!=='find-badge')return
    where(v.sub==='find-badge'?'ht':'dt');openDecal(n=>n+1);v.setSub('')
    requestAnimationFrame(()=>decal.current?.scrollIntoView({block:'start'}))
 },[v.sub])
 const group='Color scheme',saved=v.prefs.parts.filter(p=>p.category===group),key=name.trim(),exists=saved.find(p=>p.name===key)
 const items=activeIds(v.doc.design,v.s).filter(k=>!k.endsWith('L'))
 const id=items.includes(tube)?tube:items[0]
 const clean=({...rest}:Record<string,string>,key:string)=>{delete rest[key];return rest}
 const save=()=>{
   if(!key)return
   if(exists&&replace!==key){ask(key);return}
   const patch={style:{...k}}
   v.pref({parts:[{name:key,category:group,patch},...v.prefs.parts.filter(q=>q!==exists)]});title('');ask('')
   v.say('Saved color scheme.','ok')
 }
 return <>
  <Section name="Paint schemes">
   <div className="colorpalettes">{samples.map(([n,frame,accent,ink,fork,sidewall,finish])=>
    <button key={n} className={k.frame===frame&&k.accent===accent?'hot':''} aria-label={n} title={n} onClick={()=>set({frame,accent,ink,fork,sidewall,finish,paintTubes:{},stripeColor:ink})}><i style={{background:`linear-gradient(116deg,${frame} 0% 60%,${accent} 60% 85%,${ink} 85%)`}}/>{k.frame===frame&&k.accent===accent&&<Check size={12}/>}</button>)}</div>
   {saved.length>0&&<Select label="My colors" value="" options={[['','Select a scheme…'],...saved.map((p,i)=>[String(i),p.name] as const)]} set={n=>{if(n!=='')set({badgeArt:null,badgeMode:'off',badgeHeight:34,badgeAngle:0,badgeAt:50,badgeFace:'front',decalArt:null,decalMode:'text',decalHeight:22,...saved[+n].patch.style})}}/>}
   <Select label="Pattern" inline value={k.finish} options={[['solid','Solid'],['contrast','Head tube'],['rear','Rear stays'],['split','Split'],['fade','Fade']]} set={finish=>set({finish})}/>
   {k.finish==='fade'&&<NumberBox label="Fade position" v={k.fadeAt} set={fadeAt=>set({fadeAt})} unit="%" min={0} max={100}/>}
   <ColorField label="Frame" color={k.frame} change={frame=>set({frame})}/>
   <ColorField label="Accent" color={k.accent} change={accent=>set({accent})}/>
   <ColorField label="Lettering" color={k.ink} change={ink=>set({ink})}/>
   <Segment label="Surface" value={k.surface} options={[['matte','Matte'],['satin','Satin'],['gloss','Gloss'],['flat','Flat']]} onChange={surface=>set({surface})}/>
   {v.model!=='bike'&&<Button icon={Eye} onClick={()=>v.setModel('bike')}>Review complete bike</Button>}
  </Section>
  <div ref={decal} className="decalGroup"><Section key={decalVisit} name="Decals">
   <Segment label="Decal tube" value={mark} onChange={where} options={[['dt','Down tube'],['tt','Top tube'],['ht','Head badge']]}/>
   {mark==='ht'?<HeadBadge/>:mark==='dt'?<>
    <DecalControls/>
    <NumberBox v={k.decalOffset} label="From BB" unit="%" min={0} max={100} set={decalOffset=>set({decalOffset})}/>
    {!hasLogo(k)&&<NumberBox v={k.decalWidth} label="Width" unit="%" min={20} max={400} set={decalWidth=>set({decalWidth})}/>}
    <NumberBox v={k.decalAngle} label="Rotate" unit="°" min={-180} max={180} set={decalAngle=>set({decalAngle})}/>
   </>:<>
    <label className="fitname"><span>Model name</span><input value={k.topLabel} aria-label="Model name" onChange={e=>set({topLabel:e.target.value})} maxLength={90}/></label>
    <NumberBox label="Letter size" v={k.topSize} min={1} max={100} set={topSize=>set({topSize})}/>
    <NumberBox label="From seat" v={k.topAt} min={0} max={100} unit="%" set={topAt=>set({topAt})}/>
   </>}
   {mark!=='ht'&&(mark!=='dt'||!hasLogo(k))&&<Select label="Type style" inline value={k.decalStyle} set={decalStyle=>set({decalStyle})} options={[['italic','Slanted'],['bold','Heavy'],['spaced','Spaced'],['light','Light']]}/>}
   <Select label="Seat band" inline value={k.stripeType} set={stripeType=>set({stripeType})} options={[['double','Double'],['single','Single'],['none','None']]}/>
   {k.stripeType!=='none'&&<>
    <NumberBox v={k.stripeWidth} label="Band width" min={1} max={300} set={stripeWidth=>set({stripeWidth})}/>
    <NumberBox v={k.stripeAt} label="From BB" min={0} max={100} unit="%" set={stripeAt=>set({stripeAt})}/>
    <ColorField label="Band color" color={k.stripeColor} change={stripeColor=>set({stripeColor})}/>
   </>}
  </Section></div>
  <Section name="Single tube" open={false}>
   <Select aria="Select tube to paint" value={id} set={select} options={items.map(n=>[n,tubeLabel[n]+(k.paintTubes[n]?' · custom':'')] as const)}/>
   <ColorField label="Tube color" color={tubePaint(k,id)} change={c=>set({paintTubes:{...k.paintTubes,[id]:c}})}/>
   <Button icon={RotateCcw} disabled={!k.paintTubes[id]} onClick={()=>set({paintTubes:clean(k.paintTubes,id)})}>Follow frame scheme</Button>
  </Section>
  <Section name="Components" open={false}>
   {hardware.map(([name,label])=><ColorField key={name} label={label} color={k[name]} change={color=>set({[name]:color})}/>)}
   <Button onClick={()=>set({fork:k.frame})}>Match fork to frame</Button>
   <Button onClick={()=>set({sidewall:k.tire})}>Match sidewall to tread</Button>
  </Section>
  <Section name="Save scheme">
   <label className="fitname"><span>Scheme name</span><input placeholder="Save to My library" aria-label="Scheme name" value={name} maxLength={100} onChange={e=>{title(e.target.value);ask('')}}/></label>
   <Button icon={BookmarkPlus} disabled={!key} onClick={save}>{exists?(replace===key?'Confirm replacement':'Update scheme'):'Save scheme'}</Button>
   <Hint>Includes lettering, SVG artwork, layout, tube colors and components. Your frame geometry stays unchanged.</Hint>
  </Section>
 </>
}
