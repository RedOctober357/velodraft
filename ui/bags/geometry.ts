import type {Scene} from '../types'
import type {BagSide} from '../bagModel'
import {Shell} from '../scene/model'
import {O} from '../math'
import {assembly} from '../scene/assembly'
import {fittedBag} from './mesh'
import {warmBagAssets} from './finish'
import {bagShape} from '../output/bagShape'
import {bikeGlb} from '../output/bikeGlb'

export async function bagGlb(scene:Scene,i:number,options:{art:boolean,attachments:boolean,side?:BagSide,bike?:boolean}):Promise<Uint8Array>{
 const p=scene.s.bags[i]
 bagShape(p,options.side)
 if(options.art&&!await warmBagAssets(scene,[p]))throw Error('Could not read the bag artwork. Replace the print or turn off artwork.')
 const shell=new Shell(true)
 fittedBag(shell,scene,p,i,v=>v,{...options,separate:true})
 const chunks=shell.parts()
 if(!chunks.length)throw Error('Check the selected panel and fork side.')
 if(options.bike){
    // Deliberately include only the built-in context. Suppress custom
    // meshes, local part drawings, text, paint decals and all other bags.
    const d=scene.doc.design
    const copy={...scene,doc:{...scene.doc,drawing:{marks:[],overlay:null},
       style:{...scene.doc.style,decalArt:null,badgeArt:null,decal:''}}} as Scene
    const {parts}=assembly(copy,[],{
       group:'bike',tires:true,drive:true,spokes:true,active:'',travel:scene.s.motion?0:d.g.sag,angle:0,
       crank:d.g.crankAngle,labels:false,cables:false,bottles:false,reference:false,bags:false,shopDrawings:false
    },undefined,undefined,false,true)
    // Hardware identifiers can contain user-provided model names.
    const ids=new Map<string,number>()
    for(const part of parts){
       const k=part.component??'part'
       if(!ids.has(k))ids.set(k,ids.size+1)
       chunks.push({...part,art:undefined,component:'Bike reference / Part '+ids.get(k)})
    }
 }
 return bikeGlb(chunks,O,true).bytes
}
