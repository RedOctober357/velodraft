
import type {Studio} from './studio'
import {activeIds,shopName,type Page,type Panel} from './types'
import {partTabs} from './partData'
import {builtin,pairs,type Slot} from './rearPartsData'

export const normalizeSearch=(s:string)=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
type Destination={
 key:string,title:string,label:string,desc:string,alias:string,run:()=>void,replaces:string[]
}

const components:Record<typeof partTabs[number],string>={
 Cockpit:'stem handlebar bars spacer stack stem length bar clamp grips rise handle bars cockpit oneup handlebars',
 Seatpost:'seat post dropper post collar insertion travel oneup v3 clamp',
 Saddle:'seat seats saddles rails setback saddle height fit road triathlon tri tt split nose wtb volt ism fizik ergon brooks selle italia sdg argo',
 Drivetrain:'drive train crank 8 bolt cranks chainring chain line chainline cassette transmission gears gearing gear shifter derailleur wireless sram axs shimano di2',
 Fork:'suspension fork travel offset sag axle crown fox rockshox rigid forks fork length arch reverse arch rear facing bridge manitou mezzer rst f1rst',
 Headset:'head set cane creek upper lower cups zs ec is stack',
 Brakes:'brake disc disk rotor caliper rim brake mount rotors',
 Cargo:'water waterbottle waterbottles water bottle bottles cage cages mounts bosses rack racks fender hydration pump frame pump b-rad brad wolf tooth accessory strap load loadout empty packed contents removal slide out extraction',
 'Cable guides':'stops hoses shift cables ports wires',
 Weight:'bike mass frame weight scale estimate components complete'
}
const tubeNames:Record<string,string>={
 tt:'toptube',dt:'downtube',ht:'headtube',st:'seattube',bb:'bottom bracket shell',
 cs:'chain stay chainstays',ss:'seat stay seatstays',brace:'crossbrace'
}
const modelNames=(slot:Slot)=>builtin[slot].map(r=>[r.brand,r.id,r.title].join(' ')).join(' ')
const dropoutNames=modelNames('dropout')+' '+[...new Set(pairs.flatMap(p=>[p.right,p.left]))].join(' ')
const yokeNames=modelNames('yoke')

// The search index describes places on the current bike, never patches.
// Link to the same selections as the rail, including the exact subpage.
export function searchPages(v:Studio){
 const found:Destination[]=[]
 const add=(key:string,title:string,parent:string,desc:string,alias:string,run:()=>void,...replaces:string[])=>{
    found.push({key:'page-'+key,title,label:parent+' / '+title,desc,alias,run,replaces})
 }
 const panel=(p:Panel)=>{
    v.dismiss();v.inspect(p);v.setView('side')
    // A repeated jump into an already visible long panel should show its chooser.
    if(v.panel===p)document.querySelector('.inspector > .scroll')?.scrollTo(0,0)
 }
 const page=(p:Page,sub='')=>{v.go(p);v.setCollapsed(false);if(sub)v.setSub(sub)}
 const moving=!!v.doc.design.linkage
 add('inspect3d','Inspect in 3D','Design','Select a part, measure or section the model','section plane 3d inspection measure surface distance isolate component cutaway saved dimensions 3D dimension annotations pin label',()=>{page('Design','find-inspect');v.setView('spatial')})
 add('geometry','Geometry','Design','Reach, stack and frame angles','frame lock unlock front constraint front center head angle seat angle reach stack wheelbase trail bb drop height frame dimensions measurement method effective top tube',()=>panel('Geometry'),'geo','frontFit')
 if(moving||v.g.forkType==='suspension'&&v.g.travel>0)add('sag','Adjust sag','Design','Suspension position and travel','sag fork sag adjust suspension position'+(moving?' rear shock sag':''),()=>{
   panel('Geometry');v.setSub('find-sag')
 })
 add('size-run','Frame family','Design','Compare and export sizes from a master','geometry size run grading growth frame family sizing xs small medium large xl range size chart',()=>page('Size run'))
 add('setups','Riding setups','Design','Switch or compare equipment','ride setups compare setups configurations',()=>{
   panel('Geometry');v.setSub('manage');v.setModal('rides')
 },'rideSettings')
 add('setup-new','New setup','Design','Keep a second equipment setup','copy riding setup',()=>{
   panel('Geometry');v.setSub('new');v.setModal('rides')
 })
 add('tubes','Tubes','Frame','Tube profiles, wall and butting','tubing tube set profiles butts butting taper material thickness',()=>panel('Tubes'),'tubes')
 add('dropouts','Dropouts','Frame',moving?'Axle and hanger settings':'Body, insert pair and stay fit',
   'dropout drop out rear axle hanger hub spacing boost udh thru axle'+(moving?'':' slider sliding insert inserts pair body slotted paragon pmw dso '+dropoutNames),()=>panel('Dropouts'),'frameHardware')
 if(!moving)add('yokes','Yokes','Frame','Chainstay yoke and fit','yoke offset bb offset bottom bracket shoulder location position f chainstay chain stay wishbone bfs '+yokeNames,()=>panel('Yokes'),'frameYoke')
 add('wheels','Wheels','Design','Rims, tires and hubs','wheel tire tyre rim erd bead seat diameter spokes 32 inch wheelset mullet',()=>panel('Wheels'),'wheels')
 add('components','Components','Design','Choose a component group','parts part',()=>panel('Parts'))
 add('paint-masks','Paint & masking','Design','Place bands, splits and fades on frame tubes','paint finish mask stripe paint break fade tube masking color break',()=>{panel('Finish');v.setSub('finish-layer')})
 add('print-transfers','Print masks & decals','Finish','Make wrap guides, lettering and decal SVGs','print paint decal transfer 1:1 stencil head badge artwork graphics wrap',()=>{panel('Finish');v.setModal('finishPlan')})
 add('finish','Finish','Design','Paint, graphics and decals','color colour paint finish graphics artwork decals',()=>panel('Finish'),'paint')
 add('drawing','Drawing','Design','Annotations and reference points','annotations notes labels drawing dimensions reference photo',()=>panel('Drawing'),'draw')
 add('starred','Favorite components','Library','Open the starred part list','favorites pinned parts starred component presets',()=>{v.setSub('starred');v.setModal('library')},'partStars')
 add('recentParts','Recent components','Library','Open the most recently used parts','recent parts recent presets recently applied history',()=>{v.setSub('recent');v.setModal('library')},'partHistory')
 add('appearance','Appearance','Settings','Change the workspace theme','dark mode light mode appearance windows theme colors contrast',()=>v.setModal('settings'),'deskPrefs')
 add('keySettings','Keyboard shortcuts','Settings','Assign drawing and workspace keys','keyboard shortcuts key bindings keybindings hotkeys',()=>v.setModal('shortcuts'),'keys')
 add('library','Library','Design','Saved parts and presets','component library standards presets favorites saved parts',()=>panel('Library'),'library-parts')
 add('suspension','Suspension','Design','Layout, pivots and rear travel','full suspension linkage rear shock horst four bar rocker single pivot layout',()=>page('Suspension','find-suspension-layout'),'linkage')
 add('fork-builder','Fork builder','Design','Custom fork design and blade layout','custom fork fork builder blades steerer unicrown segmented crown fork legs rigid fork build',()=>page('Fork builder'),'forkBuild','fork-builder')
 add('baglayout','Frame Bags','Design','Draw bags, position straps and export maker files','bag layout bag designer piping lacing side profile sloped lid depth frame bag framebag partial full triangle half pack top tube bar roll fork bag handlebar saddle seatpack bikepacking luggage zipper attachment strap fabric pattern maker my bags',()=>page('Frame Bags'),'baglayout','bagLesson')
 add('routing','Cable routing','Design','Route hoses, wires and housing','cables brake hose shift wire housing ports routing cable guides',()=>page('Cable routing'),'routeSketch','cable-editor')
 add('routeMotion','3D travel','Cable routing','Inspect hoses through steering and suspension','cable hose 3d motion steering travel service loop cut lengths',()=>page('Cable routing','cable/motion'),'hoseTravel')
 if(!moving){
   const stay=(tab:string)=>()=>page('Stays','find-stay/'+tab)
   add('stays','Stays','Design','Chainstay and seatstay bends','bend bends bend start stay bends',stay('bends'))
   for(const id of ['cs','ss']){
      const part=id==='cs'?'Chainstay':'Seatstay'
      add('bend-'+id,part+' bends','Stays','',tubeNames[id]+' bend start bends',()=>{
         v.setStay(id+(v.stay.endsWith('L')?'L':''));page('Stays','find-stay/bends')
      },id)
   }
   add('joints','Joints','Stays','Dropout and yoke landing points','stay joints landings dropout drop out yoke chainstay seatstay attachment points',stay('joints'))
   add('bridge','Bridge','Stays','Bridge placement and fit','stay bridge chainstay seatstay mudguard',stay('bridge'),'br')
   add('bender','Bender','Stays','Feed, bend and rotation','bender feed rotation toob cobra recover bends recovery actual salvage protected miter finished tip partially bent blank',stay('feed'))
   add('clearance','Clearance','Workshop','Review frame and wheel gaps','clearances tire chainstay ring gap interference',()=>page('Clearance'),'gap')
 }else{
   for(const [key,title,alias,action] of [
     ['members','Arms','dropout moving tubes chainstay seatstay arm rear axle landings','movingArms'],
     ['board','Pivot board','pivot coordinates hardpoints','pivotBoard'],
     ['fit','Shock fit','eye to eye stroke','shockFit'],
     ['rockers','Rockers','rocker plates bearings axle pivots','rockerPair'],
     ['sweep','Clearances','clearance gap sweep rear travel','movingGaps'],
     ['hardware','Hardware','mounts shock pivots hardware','shockKit'],
     ['curves','Curves','leverage ratio anti squat rise axle path pedal kickback chain growth','response'],
     ['targets','Targets','tuning','tuning'],['readings','Check data','readings compare curves','checkData'],
     ['x3','X3 worksheet','linkage x3 cross check readings pins calibration load coordinates','checkData']
   ])add('suspension-'+key,title,'Suspension','',alias,()=>page('Suspension','suspension-'+key),action)
 }
 add('notching','Notching','Workshop','Mill setup and tube ends','miter mitre notch notcher hole saw holesaw milling bridgeport angle mill setup',()=>page('Notching','find-notch/mill'),'operator','saws')
 add('wrap','Paper wrap','Notching','Print a miter template','miter templates mitre template paper templates contours',()=>page('Notching','find-notch/wrap'),'wrap')
 add('inspect','Check orientation','Notching','Tube marks and rotation','clock check orientation upside down',()=>page('Notching','find-notch/inspect'),'mill-a','mill-b','clock')
 add('guide','3D guide','Notching','Tracing sleeve','sleeve tracing guide 3d print',()=>page('Notching','find-notch/guide'),'guide','raised')
 add('fixture','Fixture','Workshop','Jig setup and coordinates','frame jig framebuilder fixture cobra creator anvil arctos pithy sputnik engin',()=>page('Fixture'),'jig','levelXY')
 if(!moving)add('alignment-table','Alignment table','Workshop','Inspect the frame from the rear and compare readings','frame alignment lateral twist axle yaw roll skew rear spacing face hub dropouts frame table alignment gauge post weld lean',()=>page('As built','frame-alignment'))
 if(!moving)add('as-built','As built','Workshop','Compare jig readings and measured tube lengths','as mitered mitred post weld welded shrink pull alignment frame jig readings after welding fit recover anvil cobra angles actual inspection measured tubes',()=>page('As built','side-fit'),'jigReadings','shopInspection')
 add('fit','Fit','Workshop','Rider position','rider fit inseam rider position proportions',()=>page('Fit'),'fit')
 add('floor','Shop floor','Workshop','Mill, bender and measurements','shop floor job cards qr codes trace log',()=>{v.setSub('');v.setModal('floor')},'floor','phoneCards')
 add('build','Build tools','Workshop','Measurements and build records','build tools',()=>{v.setSub('');v.setModal('measure')})
 add('packet','Print packet','Workshop','Choose sheets for a single PDF','print packet workshop packet batch print',()=>{v.setSub('Pack');v.setModal('export')},'packet','packetCheck')
 add('overview','Overview','Project','Review your bike','project summary',()=>page('Overview'),'overview')
 for(const name of partTabs)add('part-'+name.toLowerCase().replace(' ','-'),name,'Components','',components[name],()=>{
   panel('Parts');v.setTopic(name)
 },...(name==='Drivetrain'?['parts']:[]))
 for(const side of ['Front','Rear'])add('wheel-'+side.toLowerCase(),side+' wheel','Wheels','',side+' tire tyre rim spokes hub spacing wheel',()=>{
   panel('Wheels');v.setTopic(side)
 })
 for(const id of activeIds(v.doc.design,v.s)){
   const base=id.replace(/L$/,'')
   add('tube-'+id,shopName(id),'Frame / Tubes','',base+' '+(tubeNames[base]??'')+(id.endsWith('L')?' left nds':''),
      ()=>{panel('Tubes');v.setId(id)})
 }
 // Keep the physical shell and main fixture first for generic searches.
 add('tandem','Tandem layout','Design','Study two riders, timing chain and shell datums','geometry tandem captain stoker pilot double diamond lateral keel timing chain two shells second bottom bracket second bb jig',()=>page('Tandem'))
 add('tandem-shop','Tandem fabrication','Design','Cut list, mill setups, wraps and joint stations for both bays','tandem fabrication shop cut list split brace miter stoker lateral diagonal keel',()=>page('Tandem','tandem-fabrication'))
 return found
}

// A specific tool like "custom dropout" must still beat a partial page
// match. Require each meaningful word, with singular/plural and prefixes.
export function pageMatches(pages:Destination[],query:string){
 if(!query)return pages
 const terms=query.split(' ').filter(s=>!['open','select','selection','selections','choose','edit','change','set','the','a','to','page'].includes(s))
 if(!terms.length)return []
 const q=terms.join(' ')
 const rank=(p:Destination)=>{
   const title=normalizeSearch(p.title),path=normalizeSearch(p.label)
   // The shell wins a generic BB lookup. An offset query can go to Yokes.
   if(p.key==='page-tube-bb'&&(q==='bb'||q==='bottom bracket'))return 120
   if(title===q)return 120
   if(title===q+'s'||title+'s'===q)return 110
   if(path===q)return 105
   if(path===q+' '+title)return 100
   if(title.startsWith(q))return 90
   const names=normalizeSearch(p.alias)
   const words=(path+' '+names).split(' ')
   const match=terms.every(t=>words.some(w=>w===t||w+'s'===t||t.length>=2&&w.startsWith(t)))
   if(!match)return -1
   return title.includes(q)?80:(' '+names+' ').includes(' '+q+' ')?70:path.startsWith(q+' ')?60:40
 }
 return pages.map(row=>({row,weight:rank(row)})).filter(x=>x.weight>=0).sort((a,b)=>b.weight-a.weight).map(x=>x.row)
}
