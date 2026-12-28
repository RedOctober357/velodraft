import type {Scene,V} from '../types'
import type {Attachment,BagPlan,BagPose} from '../bagModel'
export type Tie={
 spec:Attachment,side:BagPose['side'],hub:V,skin:V,at:V,axis:V,normal:V,
 radius:number,span:number,station:number,row:number,number:number,status:string
}
// The solver resolves the very same stations for the editor, 3D and maker drawings.
export const ties=(_scene:Scene,plan:BagPlan,pose:BagPose)=>(plan.ties??[]).filter(t=>t.side===pose.side)
