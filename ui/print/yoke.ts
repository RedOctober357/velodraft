import type {Scene} from '../types'
import {yokeArm} from '../scene/yokeBody'
import {installedPart} from '../rearPartsData'
import {covers} from '../partModels'

// Layout context only. Keep measured interfaces and the cut sheets separate
// from the illustrative web. A placed custom part always takes precedence.
export function printedYoke(scene:Scene,left:boolean){
 if(!scene.doc.design.yokeModel&&!installedPart(scene.doc,'yoke')?.id.startsWith('strato-'))return
 if(scene.doc.drawing.models?.some(p=>p.visible&&covers(p,'yoke',left)))return
 return yokeArm(scene,left)
}
