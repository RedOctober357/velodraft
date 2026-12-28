import type {V} from './types'

export type BagKind='partial'|'full'|'top'|'bar'|'saddle'
export type Bag={
 kind:BagKind,enabled:boolean,width:number,length:number,depth:number,
 offset:number,gap:number,grams:number
}
export type BagPlan={
 spec:Bag,outline:V[],anchors:V[],length:number,depth:number,liters:number,
 nearest:string,gap:number|null,warnings:string[]
}
