import type {Arm} from './members'
import type {BendPlan} from '../scene/forming'

// Remain in physical start-to-finish order even for a BC tube cut C first.
// The native plane rotates with the material through the prior bends.
export function armPlan(m:Arm):BendPlan{
 if(m.developed==null||m.blank==null||!m.bends.length)throw Error('Choose a formed arm with a complete path.')
 return {
   from:'A',trim:0,total:m.blank,lead:m.lead,developed:m.developed,
   rows:m.bends.map(({geometry:g,mark,endMark,ordinal,plane,stockTurn})=>({
     i:ordinal,start:g.start,corner:g.corner,center:g.center,radius:g.radius,turn:g.turn,
     mark,finish:endMark,blankClock:plane,roll:stockTurn,indexTurn:stockTurn
   }))
 }
}
