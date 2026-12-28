import type {Scene} from '../types'
import {buildRuns} from '../cables/paths'
import {trace} from '../cables/motion'
import {color,Shell} from './model'
import {pipe,type steer} from './parts'

export function cableHousing(shell:Shell,scene:Scene,front:ReturnType<typeof steer>,drive:boolean){
 for(const run of buildRuns(scene,front.front)){
    if(run.reason||run.line.hidden||!drive&&['shift','brake','frontBrake'].includes(run.key))continue
    shell.part('Cables / '+run.name)
    const radius=run.electrical||run.key==='power'?1.45:2.35
    for(const piece of trace(scene,front,run).pieces){
       if(!piece.inside)pipe(shell,piece.points.map(p=>[p,radius]),color.dark,10)
    }
 }
}
