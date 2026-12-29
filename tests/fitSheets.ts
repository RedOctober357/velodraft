import assert from 'node:assert/strict'
import {fitSheets,resultRows,initial} from '../ui/fitStudy'
import {firstPrefs,type Doc} from '../ui/types'

export function checkFitPages(doc:Doc){
 const fields=Array.from({length:33},(_,i)=>({
   key:i<23?'dimension'+i:'tt.measure'+i,label:'Measurement '+i,degree:false,base:100+i
 }))
 const rows=resultRows(fields,initial(),{policy:'drop',warnings:[],holds:[],errors:[],rank:0,checks:1,ok:true},'mm')
 const flags=Array.from({length:28},(_,i)=>'Review '+i)
 for(const paper of ['Letter','A4','A3','Tabloid','Roll'] as const){
   for(const margin of [5,10,22]){
     for(const review of [[],flags]){
       const pages=fitSheets({...firstPrefs.print,paper,margin},doc,rows,'Front welded','Reference',review,2)
       const text=pages.map(s=>s.items.flatMap(t=>t.type==='text'?[t.value]:[]))
       const labels=text.flat().filter(t=>/^(Measurement|Review) \d+$/.test(t))
       assert.deepEqual(labels,[...fields.map(f=>f.label),...review])
       const tubePages=text.filter(p=>p.includes('Measurement 23')||p.includes('Measurement 32'))
       assert.equal(tubePages.length,1)
       if(paper==='Letter'||paper==='A4')assert(!text[0].includes('Measurement 23'))
       else if(!review.length)assert.equal(pages.length,1)
     }
   }
 }
 console.log('PASS frame measurements keep tube lengths together and retain all warnings on five paper sizes')
}
