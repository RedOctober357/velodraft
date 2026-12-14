import {matchShims} from '../ui/linkage/axles'
import {strict as assert} from 'node:assert'
export function checkShims(){
 let seed=73
 const rand=(limit:number)=>(seed=(seed*16807)%2147483647)%limit
 for(let i=0;i<1000;i++){
   const stock=Array.from({length:1+rand(10)},()=>1+rand(100)),slots=1+rand(stock.length),gap=1+rand(340)
   let best=0,count=0
   for(let bits=0;bits<1<<stock.length;bits++){
      const row=stock.filter((_,j)=>bits&(1<<j)),sum=row.reduce((a,b)=>a+b,0)
      if(row.length<=slots&&sum<=gap&&(sum>best||sum===best&&row.length<count)){best=sum;count=row.length}
   }
   const result=matchShims(stock.map(x=>x/100).join(' '),gap/100,slots)
   assert.equal(result.used,best/100);assert.equal(result.pieces.length,count)
 }
 const big=matchShims([...Array(62).fill(.5),.012,.004].join(' '),.016,16)
 assert.deepEqual(big.pieces,[.012,.004])
 for(const list of ['0','3/8','500','0.03512','0.1 -0.2','word','1 '.repeat(65)])assert.ok(matchShims(list,1,16).error)
 console.log('PASS 1000 exact shim subset checks, 64 physical pieces and invalid measurements')
}
