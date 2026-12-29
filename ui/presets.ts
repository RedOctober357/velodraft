import {G,Doc,Patch,Choices,Standard,series,Part,Prefs,Tube} from './types'
import {titles,Family} from './partData'
export const customGroups={
  'Fork':'forkModel forkTrim forkArch forkBsd forkMaxEdge forkLength forkMode rake forkType travel sag crownDepth stanchion forkMaxDiameter forkMaxWidth forkMinBrake forkMaxBrake forkHub forkAxle frontBrakeMount frontNativeRotor',
  'Headset':'headset headProfile headWaist headFlat headTransition upperStack lowerStack lowerBore upperBore steerer crownRace',
  'Handlebar':'barStyle barMethod barStock barWidth barMinWidth barSweep barUpsweep barClamp barRise barReach barDrop barAngle barStraight barClampMax handPosition gripWidth gripX gripY flare',
  'Stem':'stem stemAngle collar collarDia stemOffset stemClamp stemFace stemReach stemStack',
  'Crankset':'crankMount armMode armRight armLeft armBoot armBootSpan armGuard chainlineMid legacyRingProfile referenceCrank ringDia innerRingDia thirdRingDia crankCheckStart crankCheckEnd chainLine qFactor crankBolts crankBcd spindle ring ring2 ring3 pedalHoles holeStep ringOffset crank crankThick ringThick ringSpacing',
  'Drivetrain':'cassette gearCount smallCog bigCog sprocket drive chainPitch driveWidth freehub derailleur shiftControl mechModel',
  'Seatpost':'postDia postSetback postLength postType postTravel postStack postShim postMinimum',
  'Saddle':'saddleLength saddleWidth saddleNose saddleShape saddleDepth saddleTilt saddleShift saddleRails saddleAxisPitch saddleRailX saddleRailAngle saddleRefX saddleRefY saddleLimits saddleMinSlide saddleMaxSlide',
  'Shell':'bbStandard bbWidth',
  'Front hub':'frontHub frontAxle frontFd frontFn frontPd frontPn frontRotorMount frontRotorBolts',
  'Rear hub':'hubWidth rearAxle rearFd rearFn rearPd rearPn rearRotorMount rearRotorBolts freehub',
  'Front wheel':'frontBsd frontDia frontTire frontRim frontRimWidth frontSpokes frontErd frontRimOffset frontCross frontCrossNd frontSpokeAdjust frontPattern',
  'Rear wheel':'rearBsd rearDia rearTire rearRim rearRimWidth rearSpokes rearErd rearRimOffset rearCross rearCrossNd rearSpokeAdjust rearPattern',
  'Chainstay yoke':'yoke yokeDs yokeLength yokeWidth yokeRise yokeOffset yokeFollowBb yokeReferenceOd yokeSplit yokeFixed yokePitch leftYokeFixed leftYokePitch leftYokeLength leftYokeWidth leftYokeRise leftYokeOffset',
  'Dropout pair':'asymmetric sliderModel sliderAxis sliderTravel sliderPosition sliderOffset sliderLift hanger dropoutType axleThread nonDriveFace csEndX csEndY ssEndX ssEndY csInset ssInset leftCsX leftCsY leftCsInset leftSsX leftSsY leftSsInset plateThick',
  'Brakes':'brakes frontRotor rearRotor frontNativeRotor rearNativeRotor frontBrakeMount rearBrakeMount rotorThick rotorOffset frontRotorMount rearRotorMount frontRotorBolts rearRotorBolts',
  'Stay reliefs':'',
  'Cable layout':'',
  'Bottle layout':'bottleDt bottleSt bottleHeight bottleDia bottleDtPos bottleStPos bottleBoss',
  'Racks & fenders':'frontRack rearRack frontRackGap rearRackGap frontRackLength rearRackLength fenders frontFenderGap rearFenderGap frontFenderDepth rearFenderDepth',
  'Color scheme':'',
  'Main tubes':'headProfile headWaist headFlat headTransition',
  'Stay bridges':'bridgeOffset csBridgeFromTyre ssBridgeFromTyre bridgeCS bridgeSS bridgeCSMode bridgeSSMode bridgeCSLeft bridgeSSLeft bridgeCSHole bridgeSSHole bridgeCSDrill bridgeSSDrill enableCSBridge enableSSBridge',
  'Stay set':'asymmetric csDatum csRoot ssRoot csShift ssDrop ssMount csInset ssInset csEndX csEndY ssEndX ssEndY leftCsX leftCsY leftCsInset leftSsX leftSsY leftSsInset sliderModel sliderAxis sliderTravel sliderPosition sliderOffset sliderLift hanger dropoutType axleThread nonDriveFace plateThick yoke yokeDs yokeLength yokeWidth yokeRise yokeOffset yokeFollowBb yokeReferenceOd yokeSplit yokeFixed yokePitch leftYokeFixed leftYokePitch leftYokeLength leftYokeWidth leftYokeRise leftYokeOffset',
  'Fit coordinates':'',
} as const
export type CustomGroup=keyof typeof customGroups
export const partGroups=Object.keys(customGroups) as CustomGroup[]
export function collectPart(doc:Doc,group:CustomGroup,m:Record<string,number>):Patch{
   const {g,tubes}=doc.design
   if(group==='Stay reliefs')return {reliefs:doc.design.reliefs?.map(f=>({...f}))||[]}
   if(group==='Cable layout')return {routes:doc.design.routes?.map(f=>({...f}))||[],cables:{frontBrake:null,brake:null,shift:null,dropper:null,power:null,...doc.design.cables}}
   if(group==='Color scheme')return {style:{...doc.style}}
   if(group==='Fit coordinates')return {g:{saddleMode:'xy',saddleX:m.saddleX,saddleY:m.saddleY,frontMode:'bar',barX:m.barX,barY:m.barY}}
   const values=Object.fromEntries(customGroups[group].split(' ').map(k=>[k,g[k as keyof G]]))
   if(group==='Fork'){
     const f=doc.design.forkBuild
     if(!f)return {g:values,forkBuild:null}
     // Length, race and hub interfaces belong to this fork. The upper
     // bearing stack, stem, spacers and local jig zeros stay with the bike.
     const both={...values,frontAxle:g.frontAxle,frontHub:g.frontHub,steerer:g.steerer,crownRace:g.crownRace}
     const stock=Object.fromEntries(['fs','fb','fc'].map(k=>[k,{...tubes[k],sections:tubes[k].sections||[],sectionRef:tubes[k].sectionRef||null}]))
     return {g:both,forkBuild:{...f},tubes:stock}
   }
   const keys=({'Stay bridges':['cbr','sbr'],'Main tubes':['tt','dt','ht','st'],'Stay set':['cs','ss',...(g.asymmetric?['csL','ssL']:[])],Shell:['bb'],Headset:['ht']} as Record<string,string[]>)[group]||[]
   const joints=(end?:string)=>doc.design.stayJoints?.filter(j=>!end||j.end===end).map(j=>({...j,draft:true}))||[]
   const pads=()=>doc.design.hoods?.map(h=>({...h,draft:true}))||[]
   if(group==='Dropout pair')return {g:values,hoods:pads(),stayJoints:joints('A')}
   if(group==='Chainstay yoke')return {g:values,stayJoints:joints('B')}
   if(group==='Bottle layout')return {mounts:doc.design.mounts||[],g:values}
   return {g:values,...(group==='Stay set'?{hoods:pads(),stayJoints:joints()}:{}),...(keys.length?{tubes:Object.fromEntries(keys.filter(k=>tubes[k]).map(k=>[k,tubes[k]]))}:{})}
}
// Library rows contain only one family of joints. Merge in the other
// end from the destination drawing when previewing and when applying.
export function transplant(doc:Doc,category:string,patch:Patch={}):Patch{
  if(category!=='Dropout pair'&&category!=='Chainstay yoke')return patch
  const dropout=category==='Dropout pair',end=dropout?'A':'B'
  const joints=(doc.design.stayJoints||[]).filter(j=>j.end!==end)
  const patchJoints=(patch.stayJoints||[]).filter(j=>j.end===end).map(j=>({...j,draft:true}))
  const proposal:Patch={...patch,stayJoints:[...joints,...patchJoints]}
  if(dropout){
    proposal.hoods=(patch.hoods||[]).map(h=>({...h,draft:true}))
    const g={...patch.g}
    // Preserve independently formed left tubes with a mirrored dropout.
    if(doc.design.g.asymmetric&&g.asymmetric===false){
      Object.assign(g,{asymmetric:true,leftCsX:g.csEndX,leftCsY:g.csEndY,leftCsInset:g.csInset,leftSsX:g.ssEndX,leftSsY:g.ssEndY,leftSsInset:g.ssInset})
    }else if(!doc.design.g.asymmetric&&g.asymmetric){
      proposal.tubes={csL:doc.design.tubes.cs,ssL:doc.design.tubes.ss}
    }
    proposal.g=g
  }
  return proposal
}
export type LibraryRow={reference?:import('./hardwareShelf').Reference,component?:import('./customParts').CustomPart,type:'installed'|'custom'|'catalog'|'template',label:string,key:string,category:string,target?:Family,patch?:Patch,part?:Part,doc?:Doc,source?:string,starter?:string,index?:number}
export const builtIn:LibraryRow[]=[
 ...Object.entries(titles).flatMap(([name,title])=>series(name==='front'||name==='rear'?'wheel':name).map(item=>({
    type:'catalog' as const,category:title,label:item.title,key:'preset/'+name+'/'+item.id,target:name as Family,patch:{choices:{[name]:item.id}},source:item.source
 }))),
 ...series('bikes').map(b=>({type:'catalog' as const,category:'Starting bikes',label:b.title,key:'starter/'+b.id,starter:b.id}))
]
export function libraryRows(parts:Part[],prefs:Prefs):LibraryRow[]{
 return [
  ...prefs.parts.map((p,i)=>({type:'custom' as const,label:p.name,key:'user/'+p.category+'/'+p.name,category:p.category,patch:p.patch,component:p.component,reference:p.reference,index:i})),
  ...prefs.templates.map((doc,i)=>({type:'template' as const,label:doc.name,key:'template/'+i,category:'Saved bikes',doc,index:i})),
  ...builtIn,
  ...parts.map(p=>({type:'installed' as const,label:p.name,key:'installed/'+p.category+'/'+p.file,category:p.title,part:p})),
 ]
}
export const plain=(q:string)=>q.toLowerCase().normalize('NFKC').replace(/[×*]/g,'x').replace(/[^a-z0-9\u0080-\uffff]/g,'')
export const matchLibrary=(row:LibraryRow,tokens:string[])=>{
 const aliases=row.target==='stem'&&row.label.startsWith('ENVE')?(row.label.includes('High Rise')?' hi rise ':' aero road '):''
 const hay=plain(row.category+row.label+aliases+(row.part?.category||'')+(row.component?.partNumber||'')+(row.component?.name||''))
 return tokens.every(n=>hay.includes(n))
}
