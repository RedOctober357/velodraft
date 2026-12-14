import assert from 'node:assert/strict'
import {type BendLog,fitRig,rigKey} from '../ui/bench'
import {distribution,repeatGroups,relativeMean,repeatsCsv,setupReadingsCsv} from '../ui/repeats'
import {firstPrefs} from '../ui/types'
export function checkRepeatability(call:(cmd:string,args:any)=>any){
 const a:BendLog={key:'s1',date:'2026-01-04',lot:'h1',recorded:'2026-01-04T00:00:01Z',nominal:115,machine:'TOOB',die:'die',groove:'16',
   material:'Steel',height:16,width:16,wall:.8,clock:0,plane:90,from:'A',loaded:14,released:12,radius:115,pointer:101,lead:100,
   check:false,method:'Gauge',note:'@shop-only'}
 const row=(id:number,data:Partial<BendLog>)=>({...a,...data,key:'s'+id,recorded:new Date(Date.parse(a.recorded)+id*1000).toISOString()})
 const b=row(2,{released:12.2,radius:116,lead:99.8})
 const c=row(3,{released:12.1,check:true})
 const d=row(4,{lot:'h2',released:11.8}),e=row(5,{lot:'h2',released:11.7}),f=row(6,{lot:'',released:10})
 const g=row(7,{lot:undefined,check:true}),h=row(8,{retired:'2026-01-06',released:15})
 const changes=[{machine:'Cobra 2'},{die:'Other'},{groove:'17'},{nominal:110},{material:'Ti'},{height:14},{width:16.1},{wall:.85},{clock:90},{from:'B' as const},{plane:270}]
 const others=changes.map((o,i)=>row(i+12,o))
 others.forEach(o=>assert.notEqual(rigKey(o),rigKey(a)))
 const list=[...others,h,g,c,a,d,b,e,f,row(24,{lot:'h3',released:10}),row(25,{loaded:14.2}),
    row(26,{pointer:103}),row(27,{method:'Other'}),row(28,{method:'Other',check:true})]
 const selected=repeatGroups(list,a)
 assert.equal(selected.excluded,1)
 assert.equal(selected.settings.length,4)
 assert.equal(selected.settings[0].exact.length,8)
 assert.equal(selected.settings[0].checks,2)
 const s=selected.settings[0]
 assert.equal(s.lots.length,4)
 const lot=(k:string)=>s.lots.find(l=>l.lot===k)!
 assert.equal(lot('h3').measures.released.spread,null)
 assert.equal(lot('h3').measures.released.deviation,null)
 assert.equal(relativeMean(lot('h3'),lot('h1'),'released'),null)
 assert.equal(relativeMean(lot(''),lot('h1'),'released'),null)
 assert.ok(Math.abs(relativeMean(lot('h2'),lot('h1'),'released')!+.35)<1e-9)
 assert.ok(Math.abs(lot('h1').measures.released.deviation!-.1)<1e-10)
 assert.equal(lot('h1').measures.radius.spread,1)
 assert.ok(repeatsCsv(s,lot('h1')).includes(',-0.35'))
 const raw=setupReadingsCsv(selected.related)
 assert.ok(raw.includes('Retired')&&raw.includes("'@shop-only"))
 assert.equal(distribution([3,3,3]).deviation,0)
 assert.throws(()=>distribution([NaN]))
 assert.equal(fitRig(list,a),undefined)
 assert.equal(fitRig([a,b,d],a,a)?.test,undefined)
 assert.equal(fitRig([a,b,c,d],a,a)?.test?.key,c.key)
 assert.equal(fitRig([a,b,c,d],a,d),undefined)
 assert.equal(fitRig([a,b,c,row(30,{check:true}),row(31,{method:'Other',check:true})],a,a)?.test?.key,'s30')
 const check=(bends:BendLog[])=>call('check_workshop',{format:'velodraft.workshop',version:1,print:firstPrefs.print,shop:firstPrefs.shop,
  book:{version:1,bends,scale:[],calibrations:[]}})
 check(list)
 assert.throws(()=>check([{...a,lot:'x'.repeat(121)}]))
 assert.throws(()=>check([{...a,lot:'lot\n2'}]))
 console.log('PASS Offcut repeats · lot, setup, load, mark, method, sample spread, checks, retirement and private CSV')
}
