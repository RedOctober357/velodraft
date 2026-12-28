import React,{useState} from 'react'
import {Bookmark,Check,ChevronsRight,Plus,RotateCcw,Trash2} from 'lucide-react'
import {Button,ModalBox,Select,Hint,IconButton} from './Controls'
import {useV} from './studio'
import {fixture,withDir,switchFixture} from './jig'
import {Jig,Unit,firstPrefs} from './types'
import {compact,compactU,fmtU,signed,parseField,parseLength} from './math'

type Cell='base'|'reading'|'lo'|'hi'
type Entry={text:string,unit:Unit,digits:number}
export function JigProfiles(){
 const v=useV(),{shop,unit,digits}=v.prefs
 const [list,items]=useState(shop.jigs||[]),[active,select]=useState(-1)
 const [start,load]=useState(shop.jig)
 const [name,title]=useState(start.name||'My frame fixture')
 const [confirm,setConfirm]=useState(false)
 const [inputs,set]=useState<Record<string,Partial<Record<Cell,Entry>>>>({})
 const f=fixture(v.data,{...shop,jig:start})
 const edit=(k:string,c:Cell,text:string)=>set(old=>({...old,[k]:{...old[k],[c]:{text,unit,digits}}}))
 const j:Jig={...start,range:{}}
 const errors:string[]=[]
 const rows=f.rows.map(r=>{
   const record=inputs[r.key]||{}
   const saved=start.range?.[r.key]
   const degree=r.unit==='°'
   // Keep the original entry and its unit across toggles. Neither the
   // calculated reference nor a saved limit should drift with rounding.
   const num=(k:Cell)=>{
     const cell=record[k]
     if(!cell)return k==='base'?r.ref:k==='reading'?undefined:saved?.[k]
     return !cell.text.trim()?undefined:degree?parseField(cell.text):parseLength(cell.text,cell.unit)
   }
   const value=(k:Cell)=>{
     const cell=record[k],n=num(k)
     if(cell&&(degree||unit===cell.unit&&digits===cell.digits||!Number.isFinite(n)))return cell.text
     return n==null?'':degree?compact(n,5):compactU(n,unit,digits)
   }
   const reading=num('reading'),lo=num('lo'),hi=num('hi')
   const base=num('base')
   const adj=reading==null?r.adjust:reading-(base??NaN)
   const error=![reading,lo,hi,base].every(n=>n==null||Number.isFinite(n)&&Math.abs(n)<1e5)||!Number.isFinite(adj)?
      'Check the reference and reading.':Math.abs(adj)>(r.unit==='°'?90:2000)?'Correction outside adjustment range.':
      lo!=null&&hi!=null&&lo>hi?'Minimum exceeds maximum.':''
   if(error)errors.push(r.code+' · '+error)
   else{
     j[r.key]=adj
     if(lo!=null||hi!=null)j.range![r.key]={lo,hi}
   }
   const input=(k:Cell,caption:string,placeholder='')=><input type="text" inputMode="decimal" aria-label={r.code+' '+caption} value={value(k)} onFocus={e=>e.target.select()} onChange={e=>edit(r.key,k,e.target.value)} placeholder={placeholder}/>
   const target=r.ref+adj
   const outside=lo!=null&&target<lo-.000001||hi!=null&&target>hi+.000001
   return <tr key={r.key} className={error?'check':outside?'outside':''}>
     <td><b>{r.code} · {r.title}</b><small>+ {r.positive.toLowerCase()} · {degree?'°':unit}</small></td>
     <td>{input('base','reference')}</td>
     <td>{input('reading','observed scale','Keep')}</td>
     <td className="correction">{error?'—':degree?signed(adj,3):(adj>0?'+':'')+fmtU(adj,unit,digits)}</td>
     <td>{input('lo','minimum','—')}</td>
     <td>{input('hi','maximum','—')}</td>
     <td className="result">{error?'Check':withDir({...r,read:target,dir:Math.abs(target)<.005?'Zero':target>=0?r.positive:r.negative},true,unit,digits)}
       {outside&&<small>Outside scale</small>}</td>
    </tr>
 })
 const choose=(i:number)=>{
   const next=i===-2?firstPrefs.shop.jig:i===-1?shop.jig:list[i]
   select(i);load(next);title(next.name||'My frame fixture')
   set({});setConfirm(false)
 }
 const save=(remember:boolean)=>{
   if(errors.length)return
   if(remember&&!name.trim()){v.say('Name the fixture profile.','error');return}
   const named={...j,name:remember?name.trim():start.name}
   const updated=remember?[named,...list.filter(p=>p.name!==named.name)]:list
   v.setShop({...switchFixture(shop,named),jigs:updated});v.dismiss()
 }
 const existing=list.find(t=>t.name===name.trim())
 const drop=()=>{
    if(!confirm){setConfirm(true);return}
    items(list.filter((_,k)=>k!==active));choose(-1)
 }
 return <ModalBox units title="My fixtures" tag="Workshop  /  Calibrate and save" extra="jigPanel" foot={<>
   <small>Saved locally · Designs keep their geometry.</small>
   <span className="grow"/><Button onClick={v.dismiss}>Cancel</Button>
   <Button onClick={()=>save(false)} disabled={!!errors.length}>Use settings</Button>
   <Button kind="primary" icon={Bookmark} onClick={()=>save(true)} disabled={!!errors.length||!name.trim()}>{existing?'Update profile':'Save as profile'}</Button>
 </>}>
  <div className="profileArea">
   <div className="profileTop">
     <Select label="Start with" value={String(active)} options={[[ '-1','Current setup'],['-2','Factory zero'],...list.map((q,i)=>[String(i),q.name!] as const)]} set={v=>choose(+v)}/>
     {active>=0&&<Button kind="danger" icon={Trash2} onClick={drop}>{confirm?'Confirm removal':'Remove'}</Button>}
     <label className="fieldLabel">Profile name<input className="field" aria-label="Fixture profile name" value={name} onChange={e=>title(e.target.value)} maxLength={42}/></label>
     <div className="profileDatum"><b>{f.style.name}</b><span>{f.orientation} · {f.jigWord}</span><small>{start.bare?'Bare faces':'Hub contacts'} · Inserts {compactU(start.left,unit,digits)} / {compactU(start.right,unit,digits)} {unit}</small></div>
   </div>
   <div className="profileIntro">
     <h3>Match a known frame</h3>
     <p>Enter a verified dimension and its reading on the fixture. The suggested reference comes from this design. Leave the reading empty to keep its correction. Optional scale limits apply after correction.</p>
   </div>
   <table className="table fixtureCal">
    <thead><tr><th>Scale</th><th>Reference</th><th>Reading</th><th>Correction</th><th>Minimum</th><th>Maximum</th><th>Set for this bike</th></tr></thead>
    <tbody>{rows}</tbody>
   </table>
   {errors.length>0?<Hint warning>{errors.join(' · ')}</Hint>:<Hint>Use signed readings. Positive follows the direction under each scale name. Each correction equals reading minus reference. Before transferring a profile, confirm your stops, cones and datum.</Hint>}
   <div className="profileBottom">
    <span>{existing?'Updating replaces the saved settings for “'+name.trim()+'”.':'A profile includes scale offsets, limits, view and tooling dimensions.'}</span>
    <Button kind="quiet" icon={RotateCcw} onClick={()=>choose(active)}>Reset worksheet</Button>
   </div>
  </div>
 </ModalBox>
}

