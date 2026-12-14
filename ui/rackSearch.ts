// Large same-section lists. All dimensions are integer hundredths. Add
// one kerf to each capacity and piece so an exact last cut fits flush.
type Entry={id:number,size:number}
type Group={bar:number,parts:number[]}
const size=(x:Entry)=>x.size
const sum=(v:Entry[])=>v.reduce((s,b)=>s+b.size,0)

export function cutGroups(raw:number[],usable:number[],kerf:number,limit=500000){
 const order=(mm:number,id:number)=>({size:mm+kerf,id})
 const work=raw.map(order).sort((a,b)=>b.size-a.size)
 const min=work.at(-1)?.size??Infinity
 const bars=usable.map(order).filter(b=>b.size>=min).sort((a,b)=>a.size-b.size)
 const n=work.length
 if(!n||!bars.length)return {groups:[] as Group[],complete:true}
 let visits=0
 let best:Group[]=[],covered=0,total=0,cost=0
 const more=()=>++visits<=limit
 function remember(groups:Group[]){
    const all=groups.flatMap(g=>g.parts),value=all.reduce((s,i)=>s+raw[i],0)
    const stock=groups.reduce((s,g)=>s+usable[g.bar],0)
    if(all.length>covered||all.length===covered&&(value>total||value===total&&(
       groups.length<best.length||groups.length===best.length&&stock<cost))){
       best=groups;covered=all.length;total=value;cost=stock
    }
 }
 // Always have a valid plan, including on unusually large inventories
 // that hit the interactive work limit before optimality is proved.
 for(const pieces of [work,work.slice().reverse()]){
    const open=bars.map(b=>({bar:b.id,left:b.size,parts:[] as number[]}))
    for(const piece of pieces){
       let bin
       for(const b of open)if(b.left>=piece.size&&(!bin||b.left<bin.left))bin=b
       if(bin){bin.left-=piece.size;bin.parts.push(piece.id)}
    }
    remember(open.filter(b=>b.parts.length).map(({bar,parts})=>({bar,parts})))
 }
 // Fixed inventory feasibility. Exchange equal free lengths freely.
 // At an exact fit, any smaller pieces in that slot can be swapped
 // with this piece on another bar, so no other slot needs a trial.
 function fit(pieces:Entry[],stock:Entry[]){
   const free=stock.map(size),piles=stock.map(b=>({bar:b.id,parts:[] as number[]}))
   const slack=sum(stock)-sum(pieces)
   if(slack<0||!stock.length||pieces[0].size>stock.at(-1)!.size)return false
   const minimum=pieces.at(-1)!.size
   const visit=(i:number):boolean=>{
     if(i===pieces.length)return true
     if(!more())return false
     let waste=0
     for(const cap of free)if(cap<minimum)waste+=cap
     if(waste>slack)return false
     const {size,id}=pieces[i]
     const exact=free.indexOf(size)
     for(let j=exact>=0?exact:0;j<free.length;j++){
       if(free[j]<size||free.indexOf(free[j])<j)continue
       free[j]-=size
       piles[j].parts.push(id)
       if(visit(i+1))return true
       piles[j].parts.pop()
       free[j]+=size
       if(exact>=0||visits>limit)return false
     }
     return false
   }
   if(!visit(0))return false
   remember(piles.filter(p=>p.parts.length))
   return true
 }
 // A feasible selection of k blanks implies that the k shortest also
 // fit on the k largest bars (or every bar if fewer are available).
 // Establish maximum coverage before optimizing length and material.
 const available=bars.slice(-n)
 for(let k=n;k>=Math.max(1,covered)&&visits<=limit;k--){
   if(k===covered||fit(work.slice(-k),available))break
 }
 const prefix=[0]
 for(const p of work)prefix.push(prefix.at(-1)!+p.size)
 const max=sum(available)
 function optimize(pieces:Entry[],weight:number){
   // For a fixed number of bars, if the largest ones cannot take the
   // pieces, no combination of smaller bars can either.
   for(let k=1;k<=Math.min(pieces.length,bars.length)&&visits<=limit;k++){
      if(weight===total+covered*kerf&&k>best.length)return
      const top=bars.slice(-k)
      if(sum(top)<weight||!fit(pieces,top))continue
      const stock:Entry[]=[]
      const counts=[0]
      for(const b of bars)counts.push(counts.at(-1)!+b.size)
      function select(start:number,paid:number){
         const left=k-stock.length
         if(!more()||paid+counts[start+left]-counts[start]>=cost+k*kerf)return
         if(!left){if(paid>=weight)fit(pieces,stock);return}
         // Choose the smallest feasible next capacity first. The largest
         // possible suffix provides a lower bound for this selection.
         const need=weight-paid-(counts.at(-1)!-counts[bars.length-left+1])
         for(let j=start;j<=bars.length-left&&visits<=limit;j++){
            if(bars[j].size<need||j>start&&bars[j].size===bars[j-1].size)continue
            if(paid+counts[j+left]-counts[j]>=cost+k*kerf)break
            stock.push(bars[j]);select(j+1,paid+bars[j].size);stock.pop()
         }
      }
      if(cost+k*kerf>weight)select(0,0)
      return
   }
 }
 // Enumerate only viable selections at the best count. The descending
 // order quickly raises the lower bound on total covered length.
 const pieces:Entry[]=[]
 function choose(start:number,weight:number){
    if(!more())return
    const left=covered-pieces.length
    if(weight+prefix[start+left]-prefix[start]<total+covered*kerf||weight+prefix[n]-prefix[n-left]>max)return
    if(!left){optimize(pieces,weight);return}
    for(let j=start;j<=n-left&&visits<=limit;j++){
       if(work[j].size>bars.at(-1)!.size||j>start&&work[j].size===work[j-1].size)continue
       if(weight+prefix[j+left]-prefix[j]<total+covered*kerf)break
       pieces.push(work[j]);choose(j+1,weight+work[j].size);pieces.pop()
    }
 }
 if(covered&&visits<=limit)choose(0,0)
 return {groups:best,complete:visits<=limit}
}
