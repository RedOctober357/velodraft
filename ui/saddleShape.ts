import type {G} from './types'

// Illustrative upholstery, shared by the plan, side and 3D views. Length
// and width are independent of the rail datum on a fitted saddle.
export const seatStyles=[['trail','Trail · raised tail'],['race','Long & flat'],['tour','Touring'],['short','Short nose'],['tri','Wide nose'],['split','Split nose']] as const
export function deck(g:G){
 const {saddleWidth:width,saddleShape:kind,saddleLength:length}=g
 const split=kind==='split',aero=split||kind==='tri',short=kind==='short'
 const tour=kind==='tour',race=kind==='race'
 const tail=tour?9:race?3:short?6:aero?4:12
 const top=short?-.18:tour?-.31:-.255
 const nose=Math.min(width,g.saddleNose||(split?56:aero?45:short?40:race?30:36))
 // Relative station, deck height, outside width, ridge gap, padding half-height.
 const gap=split?Math.min(14,nose*.28):0
 const spec=[
   [-.5,tail-3,width*.26,0,4],[-.478,tail,width*.65,0,8],[-.415,tail*.82,width*.9,0,9],
   [top,0,width,0,10],[-.066,0,Math.max(width*(short?.87:tour?.64:.74),nose),0,10],
   [.065,aero?2:0,Math.max(width*(aero?.62:short?.64:.46),nose),gap*.25,10],
   [.21,aero?2:0,Math.max(width*.3,nose),gap*.78,aero?12:10],
   [.4,aero?0:-1,nose,gap,aero?12:10],[.465,aero?-2:-3,nose*.94,gap,aero?11:9],
   [.5,aero?-5:-7,nose*(split?.68:.45),gap,4]]
 return spec.map(([u,y,w,gap,h])=>({u,x:length*u,y,w:w/2,gap:gap/2,h}))
}
export function planPath(g:G){
 const rows=deck(g)
 return (g.saddleShape==='split'?[-1,1]:[1]).map(side=>{
    const edge=rows.map(a=>[a.x,side*a.w])
    const inside=rows.slice().reverse().map(a=>[a.x,g.saddleShape==='split'?side*a.gap:-a.w])
    return 'M'+edge.concat(inside).map(q=>q.join(' ')).join(' L')+' Z'
 }).join(' ')
}
export function sidePath(g:G){
 const rows=deck(g)
 const top=rows.map(a=>[a.x,a.y]),base=rows.slice().reverse().map(a=>[a.x,a.y-2*a.h])
 return {outline:'M'+top.concat(base).map(q=>q.join(' ')).join(' L')+' Z',seam:'M'+rows.map(a=>[a.x,a.y-a.h*.68].join(' ')).join(' L')}
}
