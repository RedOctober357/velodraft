import assert from 'node:assert/strict'
import {traceScale,chart,valueAt,pixelAt,axisAt,Scale,maxDots,chartEnd,graphInput,traceCsv,TraceSetup} from '../ui/linkage/trace'
import {Axis,Reading,Pair,Row,Report,probes} from '../ui/linkage/model'
import {compareFields,fieldKeys,parseReadings} from '../ui/linkage/compare'
import {rasterType} from '../ui/linkage/traceImage'

// Tick labels are treated as exact. Vary both tick positions AND the
// reading in image pixels. The denominator keeps its sign, so the
// linear-fractional map has extrema at the eight corners of this box.
export function spanAt(s:Scale,p:number,pixels:number):Pair{
 let low=Infinity,high=-Infinity
 if(!(pixels>=0&&pixels<=5&&Math.abs(s.b-s.a)>2*pixels))throw Error('Check tick spacing and pixel allowance.')
 const d=[-pixels,pixels]
 for(const a of d)for(const b of d)for(const q of d){
   const v=valueAt({...s,a:s.a+a,b:s.b+b},p+q)
   low=Math.min(low,v);high=Math.max(high,v)
 }
 return [low,high]
}
const within=(n:number,s:Scale)=>Math.min(s.a,s.b)<=n&&n<=Math.max(s.a,s.b)
export function tracePlan(r:Pick<Report,'travel'|'stroke'>,setup:TraceSetup){
 const {axis,pixels,ticks,dots}=setup,scales=chart(ticks)
 if(!dots.length||dots.length>maxDots)throw Error('Mark 1 to '+maxDots+' curve points.')
 const max=chartEnd(axis,r)
 if(!Number.isFinite(max)||max<=0)throw Error('Check the travel and stroke.')
 const readings:Reading[]=[]
 const index=new Map<number,number>()
 function request(at:number){
   const pos=Math.min(max,Math.max(0,at)),i=index.get(pos)
   if(i!=null)return i
   const next=readings.push({at:pos,axis})-1
   index.set(pos,next)
   return next
 }
 const marks=dots.map(([x,y])=>{
    if(![x,y].every(Number.isFinite))throw Error('Invalid point on the image.')
    const at=valueAt(scales.x,x),given=valueAt(scales.y,y)
    const horizontal=spanAt(scales.x,x,pixels),vertical=spanAt(scales.y,y,pixels)
    const issue=!within(x,scales.x)||!within(y,scales.y)?'Outside ticks':at< -1e-8||at>max+1e-8?'Outside model':null
    const corners=issue?[]:[request(at),request(horizontal[0]),request(horizontal[1])]
    return {x,y,at,given,horizontal,vertical,issue,corners,edge:horizontal[0]<0||horizontal[1]>max}
 })
 return {setup,scales,marks,readings}
}
export function traceResults(plan:ReturnType<typeof tracePlan>,rows:Row[]){
 if(rows.length!==plan.readings.length)throw Error('The comparison changed. Mark the curve again.')
 const field=compareFields[plan.setup.channel]
 return plan.marks.map(({corners,...mark})=>{
   const values=corners.map(i=>field.read(rows[i]))
   const calc=values[0]??null,delta=calc==null?null:calc-mark.given
   const result={...mark,calc,delta}
   if(mark.issue||values.some(v=>v==null||!Number.isFinite(v))||delta==null)
      return {...result,status:mark.issue??'Unavailable',range:null}
   // Sample the model at the clicked position and both X limits. This
   // describes plotting sensitivity, not a bound on the physical design.
   const low=Math.min(...values as number[])-mark.vertical[1],high=Math.max(...values as number[])-mark.vertical[0]
   const status=Math.abs(delta)<=field.tol+1e-8?'Close':low>field.tol+1e-8||high< -field.tol-1e-8?'Review':'Pixel limit'
   return {...result,status,range:[low,high] as Pair}
 })
}

const near=(u:number,v:number,err=1e-7)=>assert.ok(Math.abs(u-v)<err,String(u)+' vs '+v)
export function checkTrace(call:(cmd:string,args:any)=>any){
 const setup:TraceSetup={axis:'shockPercent',channel:'lr',ticks:[
    {at:110,value:'0'},{at:1110,value:'100'},{at:455,value:'2'},{at:65,value:'3,2'}
 ],dots:[[610,260]],pixels:1}
 const scale=chart(setup.ticks),tick=(at:number,value:string)=>({at,value})
 near(valueAt(scale.x,610),50)
 near(valueAt(scale.y,260),2.6)
 const [u,v]=spanAt(scale.x,610,1)
 near(u,49.8);near(v,50.2)
 const [c,d]=spanAt(scale.y,260,1)
 near(c,2.6-2/325);near(d,2.6+2/325)
 assert.throws(()=>traceScale(tick(0,'a'),tick(25,'5'),'X'))
 assert.throws(()=>traceScale(tick(0,'5'),tick(25,'5'),'X'))
 assert.throws(()=>traceScale(tick(0,'0'),tick(20,'1'),'X'))
 assert.throws(()=>traceScale({value:'0'},tick(200,'5'),'X'))
 let tests=0
 for(const first of [-5.3,27,100])for(const last of [0,250])for(const a of [0,240])for(const b of [26.7,128,360]){
    const s=traceScale(tick(a,String(first)),tick(b,String(last)),'Y')
    for(let i=-10;i<=10;i++){
      const x=a+i*(b-a)/10
      near(pixelAt(s,valueAt(s,x)),x)
      const [lo,hi]=spanAt(s,x,5)
      for(const da of [-5,-4,0,2.2,5])for(const db of [-5,-1.7,0,3,5])for(const dx of [-5,-4,0,1,5]){
        const f=(x+dx-a-da)/(b+db-a-da)
        const value=(1-f)*first+f*last
        assert.ok(lo<=value+1e-8&&hi>=value-1e-8)
        tests++
      }
    }
 }
 const doc=call('new',{bike:'trail',layout:'horst'})
 const get=(args:Record<string,unknown>)=>call('suspension',{design:doc.design,gears:false,clearance:false,...args}) as Report
 const r=get({samples:41}),known=r.rows[13]
 const check=(s:TraceSetup)=>call('check_graph',{design:doc.design,graph:graphInput(s)})
 const p=tracePlan(r,setup)
 const rows=get({samples:2,rows:false,readings:p.readings}).readings
 near(rows[0].s,r.stroke/2)
 const [mid]=traceResults(p,rows)
 const fromNative=check(setup)
 assert.equal(fromNative.limit,100)
 assert.equal(fromNative.rows[0].status,mid.status)
 near(fromNative.rows[0].range[0],mid.range![0])
 near(fromNative.rows[0].range[1],mid.range![1])
 assert.throws(()=>check({...setup,channel:'shock',axis:'shock'}))
 assert.throws(()=>check({...setup,dots:[[0,-5]]}))
 assert.throws(()=>check({...setup,pixels:5.1}))
 assert.throws(()=>check({...setup,dots:Array(129).fill([10,12])}))
 const many=check({...setup,dots:Array.from({length:128},(_,i)=>[110+i*1000/127,260])})
 assert.equal(many.rows.length,128)
 assert.ok(many.rows.every((q:any)=>Number.isFinite(q.calc)))
 near(mid.at,50);near(mid.given,2.6)
 assert.equal(mid.status,'Review');near(mid.delta!,r.rows[20].lr-2.6)
 assert.throws(()=>tracePlan(r,{...setup,dots:[]}))
 assert.throws(()=>tracePlan(r,{...setup,dots:Array(129).fill([1,1])}))
 assert.throws(()=>tracePlan(r,{...setup,pixels:6}))
 assert.throws(()=>traceResults(p,[]))
 const outside=tracePlan(r,{...setup,ticks:[tick(110,'-1'),tick(1110,'101'),...setup.ticks.slice(2)] as TraceSetup['ticks'],dots:[[110,260],[1110,260],[610,64],[109,200]]})
 assert.deepEqual(outside.readings,[])
 assert.deepEqual(traceResults(outside,[]).map(t=>t.status),['Outside model','Outside model','Outside ticks','Outside ticks'])
 const occluded=rows.map(v=>({...v,ic:null}))
 assert.equal(traceResults({...p,setup:{...setup,channel:'cy'}},occluded)[0].status,'Unavailable')
 for(const [error,expected] of [[0,'Close'],[.014,'Pixel limit'],[.06,'Review']] as const){
    const t=tracePlan(r,{...setup,dots:[[610,pixelAt(scale.y,mid.calc!+error)]]})
    assert.equal(traceResults(t,rows)[0].status,expected)
 }
 let cases=0
 for(const axis of Object.keys(probes) as Axis[]){
   const at=axisAt(known,r,axis),max=chartEnd(axis,r)
   for(const channel of fieldKeys){
     if(channel===axis)continue
     const number=compareFields[channel].read(known)
     if(number==null)continue
     const test:TraceSetup={...setup,channel,axis,ticks:[tick(0,'0'),tick(1000,String(max)),tick(460,String(number-1)),tick(60,String(number+1))],dots:[[1000*at/max,260]]}
     const plan=tracePlan(r,test)
     const result=traceResults(plan,get({samples:2,rows:false,readings:plan.readings}).readings)
     assert.equal(result[0].status,'Close',axis+'/'+channel)
     near(result[0].delta!,0,.00001)
     const native=check(test)
     assert.equal(native.threshold,compareFields[channel].tol)
     assert.equal(native.differenceUnit,compareFields[channel].unit==='%'?'pp':compareFields[channel].unit)
     const q=native.rows[0]
     assert.equal(q.status,result[0].status)
     near(q.delta,result[0].delta!)
     near(q.range[0],result[0].range![0]);near(q.range[1],result[0].range![1])
     const data=traceCsv(test,result,false,1200,540)
     const roundTrip=parseReadings(data,axis)
     near(roundTrip.readings[0].source[channel]!,number)
     near(roundTrip.readings[0].probe.at,at)
     cases++
   }
 }
 const png=new DataView(new ArrayBuffer(33))
 ;[0x89504e47,0x0d0a1a0a,13,0x49484452,1200,540].forEach((n,i)=>png.setUint32(i*4,n))
 assert.equal(rasterType(png.buffer),'image/png')
 png.setUint32(16,999999);assert.throws(()=>rasterType(png.buffer))
 png.setUint32(16,6000);png.setUint32(20,6000);assert.throws(()=>rasterType(png.buffer))
 assert.throws(()=>rasterType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>').buffer))
 const jpeg=new Uint8Array([255,216,255,224,0,3,0,255,194,0,8,8,2,29,3,28,3])
 assert.equal(rasterType(jpeg.buffer),'image/jpeg')
 for(let i=0;i<jpeg.length;i++)assert.throws(()=>rasterType(jpeg.slice(0,i).buffer))
 console.log('PASS Graph trace',cases,'axis/channel comparisons,',tests,'scale perturbations, stroke limits, pixel sensitivity, CSV, raster checks')
}
