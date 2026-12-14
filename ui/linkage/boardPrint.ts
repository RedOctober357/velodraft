import {compact} from '../math'
import {C,Sheet,PrintCtx} from '../print/draft'
import {tile,tilePlan} from '../print/tile'
import {Report as Book} from '../print/report'
import {Report,Pair,held,nodeName} from './model'
import {boardPalette,boardStops,pinPairs,paperWarnings} from './board'
import {assemblyMap,frameBoard,paperCard,paperGauge} from './boardArt'

const mm=(n:number)=>compact(Math.abs(n)<.00001?0:n,2)
const xy=([x,y]:Pair)=>mm(x)+'  /  '+mm(y)
export type BoardSet='all'|'frame'|'cards'|'list'
export function boardInstructions(ctx:PrintCtx,r:Report){
 const a=ctx.doc.design.linkage!,b=new Book(ctx,'Pivot board',r.name+'    /    Paper model    /    Drive side facing you','Reference   /   mm','Paper linkage only   /   Confirm physical assembly separately')
 const stops=boardStops(r)
 b.heading('Pin the frame and check three positions')
 b.paragraph('Keep the bottom bracket at zero. X goes forward and Y goes up. Join the full-size board tiles by matching the crosses. Verify the 100 mm scale and the 50 mm grid in both directions before using the centers.')
 b.paragraph('Keep each outlined card intact with the printed face toward you. Fix only the blue frame anchors. Join repeated letters with paper fasteners. Leave projected idler I as a mark. Use the dashed lines for the extended position.')
 b.paragraph('Place the gauge at E and read F. Match the three eye distances below and compare the axle with R1, R2 and R3. Both eyes can move on a floating shock. Check each reading with the front triangle held still.')
 b.table(['Axle','Position','E to F','Shock used','Wheel rise','Axle X','Axle Y'],[16,36,22,27,24,23,23],
   stops.map(t=>({values:['R'+t.code,t.name,mm(t.row.eye),mm(t.row.s),mm(t.row.travel),...t.row.points.R.map(mm)],color:t.color})),7,[0,1])
 b.heading('Board coordinates   /   X and Y from BB')
 b.table(['Pin','Role','Extension X / Y','Shock sag X / Y','Bottom X / Y'],[14,38,42,42,42],
    r.nodes.map(({id})=>[id,nodeName(a,id),...stops.map((t,i)=>i>0&&r.board.fixed.includes(id)?'Fixed':xy(t.row.points[id]))]),6.7,[0,1])
 b.paragraph('Anchor pins   /   '+r.board.fixed.filter(k=>k!=='I').join('   ·   ')+(r.board.fixed.includes('I')?'    /    I is a fixed idler mark.':''),C.blue)
 b.heading('Rigid cards   /   Local pin coordinates')
 b.paragraph('Use the first letter as zero and point the second to your right. X increases right, Y up. A mirrored card keeps its distances but reverses the side of its third pin.')
 b.table(['Card','Part','Zero to right','Pin','X','Y'],[21,38,34,16,29,29],
   r.board.cards.flatMap(c=>c.pins.map((k,i)=>[i?'':c.key,i?'':c.name,i?'':c.pins[0]+' to '+c.pins[1],k,...c.centers[k].map(mm)])),6.65,[0,1,2,3])
 b.heading('Center distances   /   Check after joining tiles')
 for(const c of r.board.cards)b.paragraph(c.key+'    /    '+pinPairs(c).map(t=>t.pair+'  '+mm(t.length)).join('     '),C.ink)
 const mapH=79
 b.ensure(mapH+12)
 b.heading('Assembly key   /   Extended position')
 const left=b.m+b.w*.64
 b.q.place(assemblyMap(r,b.w*.6,mapH),b.m,b.y,1)
 b.q.line(left-3,b.y+1,left-3,b.y+mapH-2,.22,C.soft)
 const keys=[...r.board.cards.map((c,i)=>[boardPalette[i],c.key,c.name]),[C.orange,'EF','Eye distance'],[C.green,'R','Axle path']]
 keys.forEach(([ink,key,name],i)=>{
    b.q.fill(left,b.y+2.1+i*7.12,1.1,4.2,ink)
    b.q.text(left+3,b.y+5.5+i*7.12,key,3.16,ink,'bold','start',11)
    b.q.text(left+15,b.y+5.5+i*7.12,name,3.1,C.ink,'plain','start',b.w*.36-15)
 })
 b.q.text(left,b.y+mapH-2.5,'Reference only   /   Use 1:1 tiles',2.9,C.muted,'bold','start',b.w*.36)
 b.y+=mapH+2
 b.ensure(49)
 b.heading('Record the axle   /   Measured on the board')
 b.table(['Point','E to F','Expected X','Expected Y','Read X','Read Y'],[21,28,30,30,32,32],
   stops.map(t=>['R'+t.code,mm(t.row.eye),...t.row.points.R.map(mm),'_________','_________']),8,[0])
 b.paragraph('Keep the signs on both readings. Compare at the actual eye spacing in Suspension > Pivot board. Use X from BB toward the front wheel and Y from BB upward.')
 for(const msg of paperWarnings(r))b.paragraph(msg,C.orange)
 const n=r.hardware.holds.length+r.warnings.length+held(r).length
 if(n)b.paragraph(n+' motion or hardware checks to review. See the suspension study for the full list.',C.orange)
 b.paragraph('The outlines are for paper pieces only. They do not define arm profiles, machining, bearing fits or clearance. Check the real hardware, stops and motion separately.',C.muted)
 return b.pages
}
type Piece={id:string,sheet:Sheet}
function stack(pieces:Piece[]){
 const w=Math.max(...pieces.map(t=>t.sheet.w)),h=pieces.reduce((n,p)=>n+p.sheet.h,0)
 const q=new Sheet(w,h,'Rigid cards   /   '+pieces.map(p=>p.id).join(' + '))
 let y=0
 for(const {sheet} of pieces){
   q.place(sheet,0,y,1)
   y+=sheet.h
 }
 return q
}
// Nest consecutive width-sorted pieces in strips. Minimize pages first,
// then minimize tile seams on outlines. The BB reference stays independent.
export function cardStrips(ctx:PrintCtx,r:Report){
 const pieces=[...r.board.cards.map((c,i)=>({id:c.key,sheet:paperCard(c,i)})),{id:'EF',sheet:paperGauge(r)}].sort((a,b)=>b.sheet.w-a.sheet.w)
 const best:Array<{cost:number,strips:Sheet[]}>=[{cost:0,strips:[]}]
 for(let end=1;end<=pieces.length;end++){
   let pick={cost:Infinity,strips:[] as Sheet[]}
   for(let k=0;k<end;k++){
     const group=pieces.slice(k,end),q=stack(group),m=tilePlan(q,ctx)
     const pages=m.across*m.down
     let seams=0
     for(const g of q.items)if(g.type==='group'){
       for(let i=1;i<m.down;i++){
         const level=i*m.stepY+m.overlap/2-m.padY
         if(level>g.y+1&&level<g.y+g.drawing.h-1)seams++
       }
       for(let i=1;i<m.across;i++)if(i*m.stepX+m.overlap/2-m.padX<g.drawing.w-1)seams++
     }
     const cost=best[k].cost+pages*1000+seams*10+1
     if(cost<pick.cost)pick={cost,strips:[...best[k].strips,q]}
   }
   best.push(pick)
 }
 return best.at(-1)!.strips
}
export function boardTemplates(ctx:PrintCtx,r:Report,part:BoardSet='all'){
 const pages:Sheet[]=[]
 if(part==='all'||part==='frame')pages.push(...tile(frameBoard(r),ctx,'Pivot board   /   Fixed frame','Drive side up    /    Pin blue anchors    /    R1 extended    ·    R2 shock sag    ·    R3 bottom    /    50 mm grid'))
 if(part==='all'||part==='cards')for(const q of cardStrips(ctx,r)){
    pages.push(...tile(q,ctx,q.name,'Paper mock-up    /    Keep the printed face toward you. Align the marks before separating the cards.'))
 }
 return pages
}
export function boardSheets(ctx:PrintCtx,r:Report,part:BoardSet='all'){
 return [...boardInstructions(ctx,r),...boardTemplates(ctx,r,part)]
}
