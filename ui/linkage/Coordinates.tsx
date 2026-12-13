import React,{useState} from 'react'
import {ArrowLeft,ClipboardList} from 'lucide-react'
import {Button,Hint} from '../Controls'
import {useStudy} from './session'
import {coordinateEdit,coordinateTable} from './pointTable'
import {Trial} from './Targets'
import {val,nodeName} from './model'

export function CoordinateEditor({back}:{back:()=>void}){
 const {r,a,scene}=useStudy()
 const [draft,edit]=useState({doc:scene.doc,text:coordinateTable(r)})
 const [error,fail]=useState(''),[result,set]=useState<ReturnType<typeof coordinateEdit>>()
 const current=scene.doc===draft.doc
 const reset=()=>{edit({doc:scene.doc,text:coordinateTable(r)});fail('');set(undefined)}
 const test=()=>{
   try{
    const q=coordinateEdit(r,draft.text)
    if(!q.changed.length)throw Error('These coordinates match the current layout.')
    set(q);fail('')
   }catch(e){fail(String((e as Error).message));set(undefined)}
 }
 return <div className="motionColumns coordinates">
  <div className="motionScroll motionAudit">
    <div className="motionPaper">
     <div className="motionTools"><Button onClick={back} icon={ArrowLeft}>Back to layout</Button><Button onClick={reset}>Use current values</Button></div>
     <h3>Enter coordinates together</h3>
     <p>Full extension, in mm from the BB. Positive X points forward and positive Y points up. Paste any subset of points. Keep the ID, X, Y order.</p>
     <textarea aria-label="Pivot table" rows={Math.min(14,3+r.nodes.length)} value={draft.text} onChange={e=>{edit({...draft,text:e.target.value});fail('');set(undefined)}} spellCheck={false}/>
     <small>Separate fields with commas, tabs or semicolons. Use a tab or semicolon for decimal commas. Include an optional Stroke row in mm. Locks still apply.</small>
     <div className="motionTools"><Button icon={ClipboardList} kind="primary" onClick={test} disabled={!current}>Preview coordinates</Button>
      {result&&current&&<small>Changed · {result.changed.join(', ')}</small>}</div>
     {!current?<Hint warning>The bike changed. Load current values before continuing.</Hint>:error?<Hint warning>{error}</Hint>:null}
     {current&&result?.patch.g&&<Hint>Moving R sets the horizontal rear center and BB drop.</Hint>}
    </div>
  </div>
  <div className="motionScroll motionAudit">
   {current&&result?<Trial patch={result.patch} changed onApply={back}/>:<div className="motionPaper">
    <h3>Current {r.name}</h3>
    <table className="motionTable"><thead><tr><th>Point</th><th>Body</th><th>X</th><th>Y</th></tr></thead>
    <tbody>{r.nodes.map(({id,body})=><tr key={id}><td>{id} · {nodeName(a,id)}</td><td>{body}</td>{r.setup.points[id].map((n,i)=><td key={i}>{val(n,3)}</td>)}</tr>)}</tbody></table>
    <p>The preview checks travel, leverage, anti-squat, anti-rise, kickback and clearances with the whole set of changes. Apply once to keep the previous curves pinned. Undo restores the original drawing.</p>
   </div>}
  </div>
 </div>
}
