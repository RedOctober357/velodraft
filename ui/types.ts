import initialShop from '../src/workshop.json'
import defaults from '../src/defaults.json'
import catalog from '../src/catalog.json'
import sources from '../src/sources.json'
export type V={x:number,y:number,z:number}
export type Bend={die?:string,straight:number,angle:number,roll:number,radius:number,at:number,rise:number,side:number}
export type StockStation={at:number,shape:'round'|'oval'|'box',h:number,w:number,radius?:number}
export type SectionRef={name:string,basis:'manufacturer'|'measured'|'estimate',source:string,page:string,notes:string,from:'A'|'B',edited:boolean}
export type Tube={sections?:StockStation[],sectionRef?:SectionRef|null,spec:string,customDensity:number,ta:number,tb:number,taperStart:number,crop:number,rawButts:boolean,label:string,h:number,w:number,h2:number,w2:number,material:string,wa:number,wall:number,wb:number,la:number,lb:number,stock:number,loss:number,taper:number,mode:string,reverse:boolean,bends:Bend[]}
export type G=Omit<typeof defaults.g,'armRight'|'armLeft'>&{armRight:number[][],armLeft:number[][]}
export type Key=keyof G
export type NumberKey={[K in Key]:G[K] extends number?K:never}[Key]
export type ExtraEnd={tube:string,at:number,fromB?:boolean,angle?:number}
export type ExtraTube={id:string,a:ExtraEnd,b:ExtraEnd}
export const extraKeys=Array.from({length:8},(_,index)=>'x'+(index+1))
export const extraName=(id:string)=>'Extra tube '+id.slice(1)
export type Mount={tube:'dt'|'st'|'tt'|'brace'|'fb'|'fbL'|`x${number}`,azimuth?:number,load?:'bottle'|'bag'|'keg'|'brad'|'pump'|'pockethv',mockup?:boolean,slide?:number,rail?:number,grams?:number,contentsGrams?:number,fromB:boolean,below:boolean,offset:number,pitch:number,count:number,enabled:boolean,diameter:number,height:number,flush:boolean,cargo:boolean,length:number,width:number,base:number,lift:number,reverse:boolean,extract:number}
export type Boss={shim?:number,number:number,a:number,b:number,wall:number,skin:V,normal:V,axis:V}
export type MountPlan={spec:Mount,loadGrams?:number,marks:Boss[],proposed?:Boss[],envelope:null|{start:V,end:V,axis:V,normal:V,width:number},holds:string[],gap:number|null,nearest:string,stop:number|null}
export type Hood={reserve?:number,id:string,x:number,y:number,od:number,width:number,inner:number,clock:number,arc:number,thickness:number,draft?:boolean}
export type StayAxis={elevation:number,splay:number}
export type StayJoint={id:string,end:'A'|'B',kind:'plug'|'socket',datum:'part'|'cut',diameter:number,depth:number,gap:number,wall:number,tubeLimit:number,axis?:StayAxis,bbMiterOd?:number,draft:boolean,name:string}
export type PairedEnds={id:string,span:number,otherSpan:number,gapBound:number|null,point:V|null,along:number|null,otherAlong:number|null}
export type StayFit={yokeAxis?:V,pair?:PairedEnds,spec:StayJoint,reference:V,face:V,stop:V,cut:V,tip:V,axis:V,tangent:V,angles:StayAxis,engagement:number,straight:number,available:number,shift:number,tubeOd:number,tubeId:number,gauge:number,limitingDiameter:number,limitingAt:number,clearance:number|null,deviation:number,drift:number,radialMargin:number|null,stopMargin:number,samples:number,holds:string[],notes:string[]}
export type HoodReport={neighbor?:{id:string,gap:number,overlap:boolean,outline?:[number,number][]}|null,landing?:import('./hardwareFit').Landing|null,contacts:[number,number,number][],spec:Hood,origin:V,center:V,from:number,to:number,axis:number,minZ:number,maxZ:number,minAngle:number,maxAngle:number,edge:number,arcMargin:number,count:number,coverage:number,complete:boolean}
export type Relief={tube:string,enabled:boolean,outside:boolean,fromB:boolean,offset:number,widthMode:boolean,size:number,depth:number}
export type ReliefEdges={inside:V[],outside:V[],approximate:boolean}
export type ReliefLayout={spec:Relief,diameter:number,width:number,edgeLength:number,mark:null|{pin:V,center:V,normal:V,edgeA:number,edgeB:number,run:number,back:number,station:number,stockWidth:number,first:number|null,last:number|null},holds:string[],hints:string[]}
export type CableKey='frontBrake'|'brake'|'shift'|'dropper'|'power'
export type Pin={z?:number,lower?:boolean,target:string,at:number,offset:number,x:number,y:number,port:boolean,order:number}
export type Cable={serviceLoop?:number,available?:number,pins:Pin[],bow:number,manual:boolean,hidden:boolean}
export type Fitting={order?:number,tube:string,enabled:boolean,kind:string,service:string,offset:number,fromB:boolean,side:boolean,clock:number,length:number,width:number,flush:boolean}
export type FitMark={a:number,b:number,sideA:number,sideB:number,axis:V,center:V,skin:V,normal:V,ray:V,clockA:number,clockB:number,blankA:number,blankB:number,h:number,w:number,wall:number,tipA:number|null,tipB:number|null}
export type FittingPlan={spec:Fitting,mark:FitMark|null,length:number,projected:number,holds:string[],band:number,wrapIssue:string,stop:number|null}
export type WeightItem={key:string,label:string,group:string,frame:boolean,basis:'Reference'|'Published'|'Estimate'|'Calculated'|'Provisional',note:string,auto:number,grams:number,entered:boolean,source:keyof typeof sources|null}
export type WeightEstimate={loadout?:{mode:Loadout,bike:number,empty:number,packed:number,contents:number},unloaded?:[number,WeightItem][],items:WeightItem[],calculatedFrame:number,frame:number,parts:number,complete:number,cutTubes:number,held:string[],inactive:string[],weighedFrame:boolean}
export type ForkBuild=Omit<typeof import('../src/fork.json')['forkBuild'],'kind'|'dropout'>&{kind:'unicrown'|'segmented'|'socket',dropout:'socket'|'barrel'}
export type ForkJig={system:'cobra'|'generic',reference:'axial'|'direct',lengthZero:number,offsetZero:number,checked:boolean}
export type Loadout='bike'|'empty'|'packed'
export type Design={yokeModel?:string,loadout?:Loadout,extraTubes?:ExtraTube[],bags?:import('./bagModel').Bag[],forkBuild?:ForkBuild,cables?:Partial<Record<CableKey,Cable>>,linkage?:import("./linkage/model").Assembly,weights?:Record<string,number>,reliefs?:Relief[],routes?:Fitting[],hoods?:Hood[],stayJoints?:StayJoint[],g:G,mounts:Mount[],tubes:Record<string,Tube>}
export type Style={paintMasks?:import('./paintPlan').Mask[],badgeArt:import('./Decal').Decal|import('./Decal').Photo|null,badgeMode:'off'|'original'|'ink',badgeFace:'front'|'drive'|'left',badgeHeight:number,badgeAt:number,badgeAngle:number,decalArt:import('./Decal').Decal|null,decalMode:'text'|'original'|'ink',decalHeight:number,frame:string,accent:string,fork:string,ink:string,wordmark:string,rim:string,sidewall:string,tire:string,spoke:string,silver:string,post:string,saddle:string,bar:string,tape:string,finish:string,decalOffset:number,decalSize:number,paintTubes:Record<string,string>,surface:string,stripeColor:string,stripeAt:number,stripeWidth:number,stripeType:string,decalAngle:number,decalWidth:number,decalStyle:string,topLabel:string,topSize:number,topAt:number,fadeAt:number}
export type Mark={id:string,kind:'length'|'h'|'v'|'angle'|'note'|'line'|'circle',a:V,b:V,c?:V,pa?:string,pb?:string,pc?:string,offset:number,text:string,color:string}
export type Overlay={src:string,x:number,y:number,width:number,height:number,opacity:number,angle:number,visible:boolean}
export type Drawing={suspensionYoke?:import('./yoke/placement').Attachment,dimensions3d?:import('./scene/dimensions').SavedMeasure[],family?:import('./sizeFamily').Family,tandem?:import('./tandem/geometry').Config,bagAssets?:import('./bagModel').BagAssets,marks:Mark[],overlay:Overlay|null,models?:import('./partModels').PartModel[]}
export type RidingSetups={locked:boolean,active:string,saved:{name:string,g:Partial<G>,angle:number,rearSag?:number|null,customFork:boolean,hardware:{choices?:Record<string,string>},weights:Record<string,number>}[]}
export type Doc={setups?:RidingSetups,format:'velodraft',version:1|2|3|4|5|6|7|8|9|10|11|12|13|14|15|16,name:string,revision:string,design:Design,notes:string,style:Style,drawing:Drawing,hardware:{insert?:import('./rearPartsData').RearPart,localParts?:Record<string,import('./rearPartsData').RearPart>,components?:Record<string,import('./customParts').CustomPart>,sourcePost?:string,bike?:string,importVersion?:string|number,dropout?:string,yoke?:string,socket?:{wall:number,depth:number}|null,choices?:Record<string,string>,installed?:Record<string,string>},sourceWarnings:string[]}
export type Endpoints={a:V,b:V}
export type Section={p:V,d:number,h:number,w:number,flatH?:number,flatW?:number}
export type Formed={corner:V,start:V,end:V,center:V,radius:number,turn:number,run:number,arc:number,rotation:number}
export type StockPlan={deep_a:number,deep_b:number,crop_a:number,crop_b:number,usable:number,zone_a:number,zone_b:number,kept_a:number,kept_b:number,at_a:number,at_b:number,density:number,stock_ok:boolean}
export type Rim={secondary?:string,depths:number[],hi:number,stock:EndStock}
export type TubeModel=Endpoints&{rimA?:Rim,rimB?:Rim,forkAngle?:number,forkDies?:string[],stockOrigin?:number,stock_plan:StockPlan,id:string,chord:number,length:number,mass:number,angle:number,bends:Formed[],stations:Section[],outlines:V[],plan:V[],overrun:number,trim_a:number,trim_b:number,blank:number,a_angle:number,b_angle:number,target_a:string,target_b:string,form_ok:boolean,pattern_ok:boolean}
export type Issue={target?:string,level:'warning'|'error',area:string,text:string}
export type Contact={outline?:number[][],origin?:string,id:string,kind:'tire'|'ring'|'arm',index:number,valid:boolean,measured:boolean,axis:V,low:number,high:number,face:number,thickness:number,gap:number,station:number,center:V,tangent:V,h:number,w:number,surface:V,target:V}
export type Solution={suspensionYoke?:import('./yoke/placement').Source,bags:import('./bagModel').BagPlan[],stayJoints?:StayFit[],motion?:Record<import("./linkage/model").Pose,import("./linkage/model").Frame>&{armTubes?:import("./linkage/members").Arm[],arms?:Record<string,import("./linkage/arm").ArmSweep>,rockers?:import("./linkage/plates").Plate[]},pose?:import("./linkage/model").Frame,weights:WeightEstimate,reliefs:ReliefLayout[],relief_edges:Record<string,ReliefEdges>,routes:FittingPlan[],mounts:MountPlan[],gaps:Contact[],p:Record<string,V>,m:Record<string,number>,tubes:Record<string,TubeModel>,issues:Issue[]}
export type HoleSaw={kind:'exact',diameter:number}|{kind:'taper',min:number,max:number}|{kind:'profile'}
export type Setup={holeSaw:HoleSaw|null,receiver:string,angle:number,tilt:number,rise:boolean,stripe:number,drive:number,offset:number,along:number,diameter:number,shaped:boolean,axis:V,direction:V}
export type SawTrial={midpoint:number,upper:number,lower:number,nominalAngle:number,nominalRise:boolean,diameter:number|null,backoff:number,maxFile:number,fileClock:number,reason:string|null}
export type EndStock={flatH?:number,flatW?:number,heightRate:number,widthRate:number,run:number}
export type LostSector={cause:'miss'|'face'|'flange'|'bend'|'transition'|'apex',start:number,sweep:number,rim:number}
export type RimCoverage={samples:number,lost:number,fraction:number,sectors:LostSector[]}
export type Pattern={coverage?:RimCoverage,guideId:string,stock:EndStock,trial?:SawTrial,hood?:HoodReport,id:string,end:'A'|'B',into:string,width:number,lo:number,hi:number,angle:number,points:[number,number][],issue:string|null,approximation:boolean,height:number,breadth:number,setups:Setup[],longest:number,shortest:number,straight:number,taper:number,parallel:number,source:number[],cone:number}
export type GuideOptions={clearance:number,wall:number,body:number,split:boolean,ring:boolean}
export type MeshFile={name:string,triangles:number,base64:string}
export type Row={blankClock:number,stockTurn:number,stripeClock:number,i:number,index:number,feed:number,mark:number,finish:number,arc:number,radius:number,turn:number,plane:number,roll:number,clock:number,display:string,start:V,end:V,corner:V,center:V}
export type Placement={
 status:'ready'|'measure'|'short'|'datum'|'overlap'|'reserve'|'move'|'taper',note:string,
 usable:number,required:number,room:number,minA:number,maxA:number,current:number,cropB:number,
 roughA:number,roughB:number,balance:number|null,margin:number,hasButts:boolean,variable:boolean,
 retainedA:number|null,retainedB:number|null,idealA:number|null,idealB:number|null
}
export type ScheduleOpt={reverse:boolean,fromTips:boolean,lead:number,extra:number,reserve?:number}
export type Schedule=ScheduleOpt&{cutLength?:number|null,placement?:Placement|null,dieClock:number,farEndRoll:number,id:string,error?:string,from:'A'|'B',to:'A'|'B',developed:number,chord:number,total:number,trim:number,endTrim:number,remaining:number,rows:Row[],stockWarning:boolean,requestedLead:number,requestedExtra:number,provisional:boolean,tipAFromEdge:number|null,tipBFromEdge:number|null,cropWarning:boolean}
export type Page='As built'|'Size run'|'Tandem'|'Frame Bags'|'Fork builder'|'Cable routing'|'Suspension'|'Overview'|'Design'|'Stays'|'Notching'|'Fixture'|'Fit'|'Clearance'
export type Panel='Dropouts'|'Yokes'|'Geometry'|'Tubes'|'Wheels'|'Parts'|'Finish'|'Drawing'|'Library'|'Fit'
export type ViewMode='bike'|'frame'|'print'
export type Projection='spatial'|'side'|'rear'|'top'|'fork'|'clearance'|'profile'
export type Layers={bags?:boolean,bottles?:boolean,grid:boolean,dims:boolean,frame:boolean,fork:boolean,wheels:boolean,cockpit:boolean,drive:boolean,brakes:boolean,cables:boolean,extras:boolean,center:boolean,clear:boolean,annotations:boolean,rider:boolean,handles:boolean,ground:boolean}
export type DimKey='reach'|'stack'|'wheelbase'|'chainstay'|'frontCenter'|'headAngle'|'seatAngle'|'bbHeight'|'drop'|'headLength'|'topLength'|'seatCT'|'standover'|'trail'|'forkAC'|'barX'|'barY'|'saddleHeight'|'downLength'|'chainX'|'actualTop'|'seatCC'|'saddleDrop'
export type Unit='mm'|'in'
export type Category=keyof typeof catalog
export type Standard=Exclude<Category,'bikes'>
export type Choices=Partial<Record<Standard|'front'|'rear',string>>
export type Preset={id:string,title:string,height75?:number,nose75?:number,grams?:number,group?:string,source?:keyof typeof sources,g?:Partial<G>,tubes?:Record<string,Partial<Tube>>}
export type Part={category:string,title:string,name:string,file:string}
export type Patch={loadout?:Loadout,extraTubes?:ExtraTube[],bags?:import('./bagModel').Bag[],framePart?:{slot:'dropout'|'yoke'|'insert'|'fitting',id:string,bothSides?:boolean,insert?:string,fitting?:string,offset?:number,position?:number,keep?:'axle'|'frame'},forkBuild?:Partial<ForkBuild>|null,cables?:Partial<Record<CableKey,Cable|null>>,linkage?:import("./linkage/model").Edit|null,weights?:Record<string,number|null>,reliefs?:Relief[],routes?:Fitting[],hoods?:Hood[],stayJoints?:StayJoint[],mounts?:Mount[],g?:Partial<G>,tubes?:Record<string,Partial<Tube>>,style?:Partial<Style>,choices?:Choices,name?:string,revision?:string,notes?:string}
export type DieReading={set:number,measured:number}
export type DieTest={first:DieReading,second?:DieReading,pointer?:DieReading}
export type Die={window?:import('./bench').BendRange,test?:DieTest,note?:string,before?:number,after?:number,limit?:number,wall?:number,id:string,name:string,radius:number,diameter:number,material:string,comp:number,percent:number,adjust:number}
export type JigLimit={lo?:number,hi?:number}
export type JigStyle=keyof typeof import('../src/fixtures.json')
export type Jig={system?:JigStyle,extension?:number,normal?:number,headAngle?:number,seatAngle?:number,arm?:number,armAngle?:number,mirror?:boolean,name?:string,range?:Record<string,JigLimit>,adapter?:number,shim?:number,measured?:number,face:'bottom'|'middle'|'top',htx:number,hty:number,dax:number,day:number,seat:number,diff:number,raw:number,bare:boolean,left:number,right:number}
export type Saws={mode:'metric'|'inch'|'minimum'|'midpoint'|'rack',rack:number[]}
export type Shop={forkJig?:ForkJig,slayer?:import('./slayer').SlayerOptions,saws?:Saws,jigMemory?:Partial<Record<JigStyle,Jig>>,jigs?:Jig[],applyShop?:boolean,dieClock:number,dies:Die[],chosen:Record<string,string>,jig:Jig,angle:'included'|'off',guide:GuideOptions,schedule:ScheduleOpt}
export type Print={paper:'Letter'|'A4'|'A3'|'Tabloid'|'Roll',margin:number,overlap:number,scale:number,precision:number,stamp:string}
export type RiderPreset={name:string,fields:Partial<G>}
export type Prefs={alignmentSets?:import('./alignment/model').AlignmentEntry[],fitEntries?:import('./FitLog').FitEntry[],shortcuts?:import('./workKeys').Keys,componentLists?:import('./partFavorites').Favorites,checkUpdates?:boolean,book?:import('./bench').Book,printers?:import('./printers').Printers,stockRack?:import('./rack').StockRack,compactRail?:boolean,packetPresets?:{name:string,sections:import('./print/packet').PackOptions}[],packet?:import('./print/packet').PackOptions,starred?:string[],snap:boolean,gridSnap:number,markColor:string,riders:RiderPreset[],shop:Shop,print:Print,unit:Unit,digits:number,layers:Layers,dims:DimKey[],parts:{name:string,category:string,patch:Patch,reference?:import('./hardwareShelf').Reference,component?:import('./customParts').CustomPart}[],templates:Doc[],theme:'light'|'dark'|'system',recent?:string[]}
export const library=catalog
export const references=sources
export const series=(key:string):Preset[]=>(catalog as unknown as Record<string,Preset[]>)[key]||[]
export const tubeLabel:Record<string,string>={...Object.fromEntries(extraKeys.map(k=>[k,extraName(k)])),fs:'Steerer',fb:'Fork blade · drive',fbL:'Fork blade · non-drive',fc:'Crown tube · drive',fcL:'Crown tube · non-drive',linkage:'Suspension mock-up',tt:'Top tube',dt:'Down tube',st:'Seat tube',ht:'Head tube',bb:'BB shell',cs:'Chainstay',csL:'Chainstay · left',ss:'Seatstay',ssL:'Seatstay · left',brace:'Cross brace',cbr:'Chainstay bridge',sbr:'Seatstay bridge'}
export function activeIds(d:Design,s:Solution){
 const g=d.g
 return ['tt','dt','st','ht','bb','cs','csL','ss','ssL','brace',...(d.extraTubes??[]).map(t=>t.id),'cbr','sbr','fs','fb','fbL','fc','fcL'].filter(id=>s.tubes[id]&&!(id==='tt'&&!g.topPresent||id==='dt'&&!g.downPresent||id==='bb'&&!g.bbPresent))
}
export const forkId=(id:string)=>/^(fs|fbL?|fcL?)$/.test(id)
export const pairedStock=(id:string,asymmetric:boolean)=>/^(fb|fc)L?$/.test(id)||!asymmetric&&/^(cs|ss)L?$/.test(id)
export function profile(d:Design,id:string){return d.tubes[id.endsWith('L')&&pairedStock(id,d.g.asymmetric)?id.slice(0,-1):id]??d.tubes[id.slice(0,2)]}
export const armId=(id:string)=>/^(?:AB|BC|AR|RF|AF|BR|CR|AE|JH)-[DN]$/.test(id)
export const shopName=(id:string)=>id.startsWith('TD-')?'Tandem · '+id.slice(3):armId(id)?id.slice(0,2)+' · '+(id.endsWith('N')?'Non-drive':'Drive'):/^(cs|ss)/.test(id)?tubeLabel[id.slice(0,2)]+(id.endsWith('L')?' · Non-drive':' · Drive'):tubeLabel[id]
export const shortName=(id:string)=>({fs:'Steerer',fb:'FB · R',fbL:'FB · L',fc:'FC · R',fcL:'FC · L',cs:'CS · R',ss:'SS · R',csL:'CS · L',ssL:'SS · L',brace:'Brace',cbr:'CS br.',sbr:'SS br.'} as Record<string,string>)[id]??id.toUpperCase()
export const makerDie=(name:string,radius:number,diameter=0,id=name):Die=>({id,name,radius,diameter,material:'Any',comp:0,percent:0,adjust:0})
export const firstPrefs:Prefs={
 digits:2,snap:true,gridSnap:0,markColor:'#9a491d',unit:'mm',theme:'light',parts:[],templates:[],riders:[],
 layers:{bags:true,bottles:true,grid:true,dims:true,frame:true,fork:true,wheels:true,cockpit:true,drive:true,brakes:true,cables:false,extras:true,center:false,clear:false,annotations:true,rider:true,handles:false,ground:true},
 dims:['reach','stack','wheelbase','headAngle','seatAngle','chainstay'],
 shop:initialShop.shop as Shop,print:initialShop.print as Print
}

export type Scene={doc:Doc,s:Solution,shopDrawings?:boolean}

