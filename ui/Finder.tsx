import React,{useEffect,useRef,useState} from 'react'
import {ArrowRight,BookOpen,ChevronRight,FilePlus2,PanelsTopLeft,Search,Wrench,X} from 'lucide-react'
import {useV,Modal,Studio} from './studio'
import {FileResult,rpc} from './bridge'
import {Button,IconButton,ModalBox} from './Controls'
import {library,Panel,Page} from './types'
import lessons from './lessons.json'
import {openFeedback} from './feedback/model'
import {normalizeSearch,pageMatches,searchPages} from './searchPages'
import './finder.css'

type Step=[string,string]
type Lesson=[string,string,string,string,Step,Step,Step,string]
type Result={page?:boolean,key:string,title:string,category:string,label:string,alias:string,desc:string,extra?:Lesson,run:()=>void,button:string}
const plain=(s:string)=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,' ')
const aliases:Record<string,string>={
 rideSettings:'setup configure configurations frame lock unlocked different mullet mx fork sag copy wheels compare overlay',
 frameHardware:'dropout dropouts slider insert sliders geared udh conventional dso strato paragon plug hood socket parts',
 frameYoke:'yokes strato cobra bike fab supply plug socket parts bb offset bottom bracket yoke offset f t47 shoulder position',
 floor:'full screen tube rotation animation flip 3d shop card qr code phone setup measurement logs actual bender bend order bridgeport',
 phoneCards:'qr sheet scan mobile copy link phone read log measurement actual older changed stale',
 stemFit:'stem high rise hi rise hi-rise high-rise in route inroute aero road gravel 31.8 cockpit stack reach enve oneup generic',
 connectAI:'mcp server setup install claude desktop codex chatgpt vscode copilot configure stdio',
 feedback:'report bug screenshot capture snip highlight annotate feedback comment issue error confusing suggestion idea ctrl shift k',
 feedbackInbox:'my feedback saved notes reports status fix follow up receipt maintainer private github share AI export ZIP',
 updates:'check for updates version upgrade install download release backup roll back zip',
 familiar:'task shortcuts workflow new to velodraft file open import where familiar quick links workshop map',
 hardwareFit:'dropouts attach socket plug spigot hood machined part yoke strato DSO 22 3d landing fit socket shoulder match yoke axis lock stay ends hooded engagement bore slip fit',
 hardwareEnds:'plug socket shoulder socket mouth insertion overlap joint machining engagement square cut end fit',
 traceHood:'import DXF arc circle trace round hood radius dso 22 calibrate measure drawing change stay land hardware',
 traceJoint:'drawing plug spigot socket depth measure side view 3d axis engagement recess install shoulder attachment',
 hardwareTop:'top plan view position both hands shift offset move drag tube pair overlap collision check hardware full size 1:1 print dropout',
 hardwarePoints:'custom dropout yoke machine machined hardware import reference drawing upload picture step stp cad stl obj svg photo map measure attachment point axle socket',
 badge:'headbadge head badge crest logo shield headtube head tube graphics art emblem stickers jpg jpeg png svg webp photo image upload',
 decal:'svg logo decal decals down tube downtube artwork graphics paint sticker import upload custom wordmark lettering branding design',
 armRehearse:'moving arm tube bend step rotation clock stripe direction bender preview',armLengths:'arm moving rough length tip stock diameter feed rough cut letters',
 armStock:'moving arms shared bar stock planner kerf fit raw supplier lot matching',armJob:'moving arms job traveler traveler templates operation sheets batch print order rework',
 frontFit:'why front constraint cockpit hands reach stack bar height',
 forkBuild:'unicrown fork blade steerer segmented custom rake drop crown fork ends',forkJig:'cobra creator fork fixture jig parallel fork axle crown offset',
 forkBends:'rake bend left right fork dies toob bender shoulder',forkMarks:'mill notching fork blade roll drive straight stripes rotate vise',
 routeSketch:'route brake hose cables shifter routing sketch guide click attach drag',
 tubeTable:'compare tube lengths miter to miter long tips across notches rough stock cut',
 tubeSections:'section editor tubing shapes profile station table rectangular taper square end corner radius oval round',
 operator:'see hole saw cut setup drawing click hide away you table spindle stripe mill',
 levelXY:'independent level xy axis x y BB zero Anvil Arctos Engin Sputnik Pithy',
 partReview:'AI sourced custom component headset Cane Creek MCP propose',
 tubeReview:'AI supplier drawing product page PDF technical specification import station measurements MCP',
 revisions:'previous saves versions revisions compare designs snapshots drawing changes edit history compare reference archived undo backups part changes difference',
 joints:'review pair compare stay options inspect joint cut contact hold partial rim clock dropout miss review face hole contour overlap angle feed clearance adjust chainstay seatstay notching',
 changes:'reprint compare reference old pdf job ID binder badge save changes list previous revision',
 pairs:'pair review drive left right bridge end cut held receiver',offcuts:'test bend calibration springback measured clr pointer cobra offcut',scaleLog:'finish paint scale weight log',assemblies:'parts builds comparison forks fixed welds variants',
 repeats:'heat stock lot batch offcut repeatability spread springback pointer mark lead CLR sample deviation',finishes:'compare paint powder coat finish weight mass weigh-in scale serial',
 rates:'save price supplier rates vendor hours labor times history invoice offers',jobCosts:'job costs actuals estimate total receipts spent variance hours',jobCompare:'compare job costs setups breakdown history overhead private',
 costs:'job estimate price pricing labor labour bill of materials quote margin',traveler:'job traveler traveller status progress rework hold work order fabrication',
 rockerWindow:'lighten pocket opening relief rocker pair window inside radius through aperture web gauge',pivotBoard:'pin links board paper cards rigid bodies moving pivots mockup motion',pivotMeasure:'measure pivot board pin observations XY compare checks CSV',traceGraph:'linkage x3 graph trace axis chart force normcalc import jpeg jpg bmp png pixel',
 movingArms:'arm tube edit bent lower axle carrier pivot housing lugs stays shared independent handed stock',armBends:'arm bender rotate feed stock raw end die stripe marks',armEnds:'arm tube joint mill setup true saw spindle miter wraps 3D setup straight',armGuides:'arm placement tracing guides split sleeve STL moving kit raw edge',
 raceFit:'extended inner ring bearing width MAX E face Enduro projection shoulder recess',axleFit:'pivot axle hardware boss lug spacer stand off shim combination pair',threadFit:'bolt shank shoulder nut thread receiver cap overlap engagement blind floor tip grip',
 rockerPair:'plates rocker pocket paired side drawing bore floor',rockerStack:'rocker stack spacer exploded lateral thickness boss shift fit',bearingStudy:'enduro bearings pivots service kits catalog frames 6902 3802 yeti santa cruz links',shockFit:'mount shock fit float x2 super deluxe coil trunnion piggyback reservoir compare projections',packetCheck:'share checks ai checklist privacy pages missing printer gauge',linkage:'horst four bar single pivot twin floating six bar suspension',response:'leverage anti squat rise pedal kickback growth progression forces',shockKit:'trunnion shock bearings spacer mounting kit linkage hardware fitment reservoir head can size clearance fox float x2 dhx2 rockshox super deluxe',movingGaps:'moving clearance sweep',tuning:'target optimization flip chip',checkData:'linkage x3 reference data validate curves CSV NormCalc match numerical file TSV',
 printers:'calibration print measure 1:1 actual size paper margin tile overlap scale test',
 rack:'tube rack inventory butt limits balance offcuts measure blank stock position',
 barCuts:'shared bar layout allocation cutting order saw width kerf remnant',
 blank:'minimum length tail allowances short stock rough cut list tip projecting past joint datum',
 kit:'batch 3d print zip STL labels print tracing guide kits all tubes setup packet marking strips',
 raised:'guide raised ID label embossed marks split grip template taper oval placement',
 forks:'fork arch reverse arch rear facing front bridge rst f1rst manitou mezzer fox 32 34 36 38 40 sl podium factory kashima gold rockshox pike zeb sid wren stanchion travel crown',
 arms:'crankset boots crank clearance sweep profile Q factor gx xx x0 eagle 70 90',
 drivePicker:'chain shifter chainring drivetrain wireless x0 cage derailleur axs di2 crank set',
 weights:'weight mass grams kg lb scale complete bike build parts component weights tubing pedals paint finish',
 overview:'dashboard frames build home summary status project start',
 rows:'repeat rows bottle boss pair pattern mirror bungs cages guides pitch spacing',checklist:'stay bench packet tube operation sheets pair print mill batch setup',
 library:'sample files practice example import open folder recent imported reuse designs',new:'boost 32 inch wheels standards start from scratch template',tubes:'oval taper butts thickness trim profile mass steel titanium',
 three:'3d orbit rotate spinning spatial frame assembly',post:'oneup dropper insertion travel stop v3 seatpost diameter',bars:'oneup cockpit grip stem backsweep rise trim width handlebars',
 sag:'fork sag compress bottom out travel',gap:'clearance overlap closest tire chainring crank hits rubs collision tyre tire clearance',
 relief:'chainstay seatstay dimple carve cutout cope scallop tire crank chainring bend curved notch diameter width depth',
 routes:'internal hose brake routing external fittings clamps dropper holes frame bag single boss zip tie mark',mounts:'bottle water cage rivnut mounting bosses cargo place drill hole',cs:'chain stay bends bend marks rotations chainstays bend start distance mark feed bend end chainstay length straight',ss:'seat stay bends seatstays marks rotations seatstay views rear triangle orientation left right projection',installed:'section installed cross section tire pair',
 dies:'die radius cobra toob bender tools die library defaults bend radius groove',test:'springback compensate overbend calibrate angle pointer offcut bend allowance',
 bend:'rehearse rotate rotation bend sequence roll turn bender marks index directions die clock',feed:'reverse stock direction bender from b rotate', 
 'stay-pdf':'print chainstay seatstay stay drawing pdf full size tile map 1 1 actual',
 'mill-a':'mill angle 87 3 degrees square negative bridgeport notch miter mitre tilt upside down cutter single double stripe', 
 passes:'pass order check my marks upside down end for end orientation which way clock stripes tilt rotation Bridgeport relief roll',
 'mill-b':'flip upside down reversed other end miter mitre turn head tube top tube spindle',clock:'bb seat tube relief second pass notch end view cut clock rotation down tube',
 wrap:'miter templates mitre template tube miters tube mitres templates fishmouth coping notch miter paper template taped wrap print cutout continuous full length both ends one piece strip',guide:'stl 3d print tracing guide notch miter collar fit ring template sleeve',
 slider:'axle dropouts dso 22 sliding slot paragon tension single speed gear belt',flange:'round hood flange pad ends dropout seatstay',
 jig:'jig creator cobra independent level xy anvil arctos sputnik pithy engin benchmark axis readings axle center tooling spacer adapter',profiles:'fixture calibration custom jig scale offset custom zero',
 slayer:'cobra stay slayer chainstay seatstay notch bridgeport axle rod pointer offset plate kurt vise grabber spacer pin',saws:'taper effective angle hole saw cutter stock rack file diameter',packet:'workshop packet all reports print book mass batch combined setup ctrl shift p',backup:'backup restore transfer setup shop equipment settings',codex:'ai mcp server proposal share codex chatgpt'
}
const actions=(v:Studio)=>{
 const dialog=(m:Modal,sub='')=>{v.setSub(sub);v.setModal(m)}
 const page=(p:Page)=>{v.go(p);v.setCollapsed(false)}
 const panel=(p:Panel)=>{v.dismiss();v.inspect(p);v.setView('side')}
 const stay=(tab:string,id=v.stay)=>{page('Stays');v.setStay(id);v.setSub('find-stay/'+tab)}
 const notch=(key:string)=>{page('Notching');v.setSub('find-notch/'+key)}
 const send:Record<string,[string,()=>void]>={
  jigReadings:['As built',()=>page('As built')],shopInspection:['As built',()=>page('As built')],
  trialBending:['Bender',()=>stay('feed')],
  partInspection:['Inspect in 3D',()=>{page('Design');v.setSub('find-inspect');v.setView('spatial')}],
  hoseTravel:['3D travel',()=>{page('Cable routing');v.setSub('cable/motion')}],
  gradeFrames:['Frame family',()=>page('Size run')],twoRiders:['Tandem layout',()=>page('Tandem')],
  tubeColors:['Finish',()=>panel('Finish')],packingCheck:['Cargo',()=>{panel('Parts');v.setTopic('Cargo')}],
  deskPrefs:['Settings',()=>dialog('settings')],
  extraLesson:['Extra tubes',()=>dialog('extraTubes')],
  deriveLesson:v.doc.design.linkage?['Moving arms',()=>page('Suspension')]:['Derive stay bends',()=>dialog('derive')],
  saddleLesson:['Choose saddle',()=>{panel('Parts');v.setTopic('Saddle')}],
  carryLesson:['Add accessory',()=>dialog('accessory')],
  bagLesson:['Frame Bags',()=>page('Frame Bags')],
  bikeLesson:['Choose parts',()=>dialog('export','cad|assembly')],
  stepLesson:['Check solids',()=>dialog('export','cad|solidcraft')],
  rideSettings:['Manage setups',()=>{panel('Geometry');dialog('rides','manage')}],
  frameHardware:['Choose dropouts',()=>panel('Dropouts')],frameYoke:['Choose yoke',()=>panel('Yokes')],
  floor:['Shop floor',()=>dialog('floor')],phoneCards:['Shop floor',()=>dialog('floor')],
  stemFit:['Compare stems',()=>dialog('stemFit')],connectAI:['Connect your AI',()=>dialog('connectAI')],
  feedback:['Leave feedback',()=>{v.dismiss();requestAnimationFrame(()=>requestAnimationFrame(()=>openFeedback()))}],
  feedbackInbox:['My feedback',()=>{v.dismiss();requestAnimationFrame(()=>openFeedback('inbox'))}],
  updates:['App updates',()=>dialog('updates')],
  familiar:['Open file',()=>{v.dismiss();void v.open()}],
  hardwareFit:['Hardware fit',()=>{stay('joints');v.setEnd('A');dialog('hardwareFit','find-stay/joints')}],
  hardwareEnds:['Check yoke joint',()=>{stay('joints','cs');v.setEnd('B');dialog('hardwareFit','find-stay/joints')}],
  traceHood:['Open side drawing',()=>{stay('joints','cs');dialog('hardwarePoints','find-stay/joints')}],
  traceJoint:['Locate tube joint',()=>{stay('joints','cs');dialog('hardwarePoints','find-stay/joints')}],
  hardwareTop:['Open top view',()=>{stay('joints');v.setEnd('A');dialog('hardwareFit','find-stay/joints/top')}],
  hardwarePoints:['Locate hardware points',()=>{stay('joints');dialog('hardwarePoints','find-stay/joints')}],
  badge:['Open head badge',()=>{panel('Finish');v.setSub('find-badge')}],
  decal:['Open decals',()=>{panel('Finish');v.setSub('find-decal')}],
  armRehearse:['Open arms',()=>{page('Suspension');v.setSub('suspension-members')}],
  armLengths:['Tube lengths',()=>dialog('lengths','BC-N')],
  armStock:['Bar layout',()=>dialog('rack','cuts')],armJob:['Fabrication',()=>dialog('traveler')],
  forkBuild:['Fork builder',()=>page('Fork builder')],
  forkJig:['Fork jig',()=>{page('Fork builder');v.setSub('find-fork/jig')}],
  forkBends:['Blade records',()=>{page('Fork builder');v.setSub('find-fork/bench')}],
  forkMarks:['Mark the pair',()=>{page('Fork builder');v.setSub('find-fork/marks')}],
  frontFit:['Geometry',()=>panel('Geometry')],routeSketch:['Route cables',()=>page('Cable routing')],
  tubeSections:['Section editor',()=>{
    const pick=v.page==='Stays'?v.stay:v.page==='Notching'?v.notch:v.id
    const id=((['tt','dt','st','brace','cs','ss','csL','ssL','fb','fbL'].includes(pick)||/^x[1-8]$/.test(pick))&&v.s.tubes[pick])?pick:'st'
    dialog('sections',id)
  }],
  tubeTable:['View lengths',()=>dialog('lengths',v.page==='Notching'?v.notch:v.page==='Stays'?v.stay:v.id)],
  operator:['Mill setup',()=>notch('mill')],levelXY:['Fixture setup',()=>page('Fixture')],
  tubeReview:['Share with AI',()=>dialog('share')],partReview:['Share with AI',()=>dialog('share')],
  pairs:['Review pair',()=>dialog('pairReview')], offcuts:['Test bends',()=>dialog('measure')],
  scaleLog:['Scale log',()=>dialog('weigh')], assemblies:['Compare builds',()=>dialog('assemblies')],
  repeats:['Compare offcuts',()=>dialog('measure','desk-repeats')],finishes:['Compare finishes',()=>dialog('weigh','desk-finishes')],
  rates:['Open rates',()=>dialog('costs','desk-rates')],jobCosts:['Job costs',()=>dialog('traveler','desk-jobCosts')],
  jobCompare:['Compare jobs',()=>dialog('traveler','desk-jobCompare')],
  costs:['Estimate',()=>dialog('costs')], traveler:['Fabrication',()=>dialog('traveler')],
  linkage:['Edit suspension',()=>page('Suspension')], response:['Show curves',()=>{page('Suspension');v.setSub('suspension-curves')}],
  shockFit:['Compare shocks',()=>{page('Suspension');v.setSub('suspension-fit')}],
  rockerWindow:['Open rockers',()=>{page('Suspension');v.setSub('suspension-rockers')}],
  pivotBoard:['Open pivot board',()=>{page('Suspension');v.setSub('suspension-board')}],
  pivotMeasure:['Open pivot board',()=>{page('Suspension');v.setSub('suspension-board')}],
  traceGraph:['Check readings',()=>{page('Suspension');v.setSub('suspension-readings')}],
  rockerPair:['Open rockers',()=>{page('Suspension');v.setSub('suspension-rockers')}],
  raceFit:['Open rockers',()=>{page('Suspension');v.setSub('suspension-rockers')}],
  movingArms:['Open arms',()=>{page('Suspension');v.setSub('suspension-members')}],
  armBends:['Open arms',()=>{page('Suspension');v.setSub('suspension-members')}],
  armEnds:['Open arms',()=>{page('Suspension');v.setSub('suspension-members')}],
  armGuides:['Open arms',()=>{page('Suspension');v.setSub('suspension-members')}],
  axleFit:['Open rockers',()=>{page('Suspension');v.setSub('suspension-rockers')}],
  threadFit:['Open rockers',()=>{page('Suspension');v.setSub('suspension-rockers')}],
  rockerStack:['Open rockers',()=>{page('Suspension');v.setSub('suspension-rockers')}],
  bearingStudy:['Open rockers',()=>{page('Suspension');v.setSub('suspension-rockers')}],
  packetCheck:['Workshop packet',()=>dialog('export','Pack')],
  shockKit:['Plan mounts',()=>{page('Suspension');v.setSub('suspension-hardware')}],
  movingGaps:['Show sweep',()=>{page('Suspension');v.setSub('suspension-sweep')}],
  tuning:['Try a pivot',()=>{page('Suspension');v.setSub('suspension-targets')}],
  checkData:['Check readings',()=>{page('Suspension');v.setSub('suspension-readings')}],
  revisions:['Compare designs',()=>dialog('compare')],
  joints:['Compare stay options',()=>{const held=['cs','csL','ss','ssL'].find(id=>!v.s.tubes[id]?.pattern_ok);if(held)v.setStay(held);dialog('jointFit')}],
  rack:['Stock planner',()=>dialog('rack',v.id)],barCuts:['Bar layout',()=>dialog('rack','cuts')],printers:['Printer profiles',()=>dialog('printers')],
  weights:['View breakdown',()=>dialog('weights')],
  overview:['Open overview',()=>page('Overview')],forks:['Browse forks',()=>dialog('forks')],
  drivePicker:['Compare parts',()=>dialog('drivePicker')],arms:['Check arms',()=>dialog('arms')],
  rows:['Add a row',()=>dialog('routes','bottleRow')],checklist:['Stay bench packet',()=>dialog('export','Pack|stay')],
  library:['Browse designs',()=>dialog('projects')],new:['New bike',()=>dialog('new')],
  tubes:['Edit tubes',()=>panel('Tubes')],three:['Show in 3D',()=>{page('Design');v.setView('spatial')}],
  post:['Compare posts',()=>dialog('post')],bars:['Compare bars',()=>dialog('bars')],sag:['Compare positions',()=>dialog('sag')],
  relief:['Stay reliefs',()=>dialog('reliefs')],gap:['Check gaps',()=>page('Clearance')],routes:['Lay out fittings',()=>dialog('routes')],mounts:['Place bosses',()=>dialog('mounts')],
  cs:['Chainstay bends',()=>stay('bends',v.stay.endsWith('L')?'csL':'cs')],ss:['Seatstay bends',()=>stay('bends',v.stay.endsWith('L')?'ssL':'ss')],
  installed:['Installed pair',()=>stay('installed')],dies:['Manage dies',()=>dialog('dies')],test:['Manage dies',()=>dialog('dies')],
  bend:['Rehearse bends',()=>dialog('rehearse',v.stay+'|0')],feed:['Rehearse bends',()=>dialog('rehearse',v.stay+'|0')],
  'stay-pdf':['Stay PDF',()=>dialog('export','Stays')],'mill-a':['Check orientation',()=>notch('inspect')],'mill-b':['Check orientation',()=>notch('inspect')],clock:['Check orientation',()=>notch('inspect')],
  wrap:['Paper wrap',()=>notch('wrap')],guide:['3D guide',()=>notch('guide')],slider:['Sliding dropouts',()=>dialog('slider')],flange:['Dropout flange',()=>dialog('flange')],
  jig:['Fixture setup',()=>page('Fixture')],profiles:['My fixtures',()=>dialog('jigs')],
  changes:['Reprint changes',()=>dialog('export','Pack|changes')],blank:['Tube cut list',()=>dialog('export','Cut')],raised:['3D guide',()=>notch('guide')],kit:['Guide kit',()=>dialog('export','Guides|all')],
  passes:['Pass order',()=>dialog('passes')],
  slayer:['Cobra Stay Slayer',()=>dialog('slayer')],saws:['Check saws',()=>notch('mill')],packet:['Workshop packet',()=>dialog('export','Pack')],backup:['Shop backups',()=>dialog('workshop')],codex:['Share with AI',()=>dialog('share')]
 }
 const all:Result[]=[]
 for(const [category,items] of lessons as unknown as [string,Lesson[]][])for(const row of items){
   const [key,title,label,desc]=row
   const [button,run]=send[key]
   all.push({key,title,label,desc,category,button,run,alias:aliases[key]??'',extra:row})
 }
 const add=(key:string,title:string,alias:string,label:string,desc:string,run:()=>void,button='Open tool')=>all.push({key,title,category:'More tools',label,alias,desc,run,button})
 for(const bike of library.bikes){
   const aliases=bike.id==='balance12'?'12 inch 12in kids ride shotgun dirt hero balance push bike runner strider':
     bike.id==='charger16'?'16 inch 16in early rider earlyrider charger kids single speed child mountain bike':''
   add('starter-'+bike.id,bike.title,'new bike starter frame template '+bike.id+' '+bike.note+' '+aliases,
      'New bike  /  Frame type',bike.designNote||bike.note,()=>dialog('new','starter/'+bike.id))
 }
 add('versions','What’s new','updates patch notes changelog change log versions release history reprint updates build rc upgrades','Help  /  What’s new','Compare releases since your last build and check which old sheets to replace.',()=>dialog('versions'),'Show changelog')
 add('geo','Change the measurement method','reach stack front center top tube seat angle trail bb height drop horizontal geometry steering','Design  /  Geometry','Choose which measurements drive the drawing. Use the converted values to preserve the frame when switching pairs.',()=>panel('Geometry'))
 if(!v.doc.design.linkage)add('derive','Derive stay bends','derive auto bend calculate stays fit tire gaps crank chainring radius die cobra chainstay seatstay optimizer','Stays  /  Bends','Set target gaps and compare bend plans using your saved dies. Review feed and rotation before applying.',()=>dialog('derive'),'Compare bend plans')
 add('extraTubes','Extra tubes','extra tube member additional brace midtube mid tube klunker strut gusset twin cross free end mixte','Frame  /  Tubes','Join frame tubes at measured stations or set a free end by length and angle.',()=>dialog('extraTubes'),'Extra tubes')
 add('addaccessory','Add accessory','frame pump lezyne pocket drive HV wolf tooth brad b-rad strap accessories cage cargo stuff sack tool keg','Design  /  Components  /  Cargo','Position a pump or strapped load and check removal room.',()=>dialog('accessory'),'Add accessory')
 add('baglayout','Frame Bags','bikepacking luggage zipper zippers pattern piping lacing side profile sloped lid depth library maker save bags customize curved frame bag full partial triangle handlebar roll saddle top pack fork bag strap print pattern graphic fabric nylon my bags zipper custom bags','Design  /  Frame Bags','Draw a bag, choose fabrics and hardware, check fit, reuse saved bags or export to a maker.',()=>page('Frame Bags'),'Frame Bags')
 add('waterbottle','Add water bottle','waterbottle hydration bottle cage cargo bosses placement','Design  /  Components  /  Cargo','Preview a bottle, set its size and check removal room before adding the mounts.',()=>dialog('bottle'),'Add water bottle')
 add('rails','Saddle rail layout','rail slide seatpost setback saddle contact fit point clamp tilt','Design  /  Components  /  Saddle','Match the old fit point with a new saddle or seatpost. Enter the signed rail limits on the actual saddle before relying on the result.',()=>dialog('rails'),'Set up rails')
 add('fit','Set the rider position','rider fit body leg inseam proportions hands saddle fit','Fit','Compare body dimensions, saddle and grip position on the current bike.',()=>page('Fit'))
 add('wheels','Lay out wheels and tires','erd spoke wheelset hub boost rims 32 tire bead seat','Design  /  Wheels','Set the bead seat diameter, actual tire size, axle and hub dimensions. Check both wheels separately.',()=>panel('Wheels'))
 add('library-parts','Browse the component library','parts standards preload saved favorites presets','Design  /  Library','Review dimensions before applying a component preset or saved part to the current bike.',()=>panel('Library'))
 add('br','Place a stay bridge','bridge hole seat chain rear tire fender mudguard','Stays  /  Bridge','Choose the stay pair and verify the actual attachment, tire gap and end profiles.',()=>stay('bridge'))
 add('fork-builder','Fork builder','rigid custom fork unicrown steerer crown blades segmented lugged socket cobra jig axle barrel length fork legs rake','Design  /  Fork builder','Lay out a rigid fork, check the tire and print the fork jig and blade drawings.',()=>page('Fork builder'))
 add('cable-editor','Cable routing','brake hoses cable shift wire guides ports line path draw dropper routing','Design  /  Cable routing','Place points on the bike and check the route through travel.',()=>page('Cable routing'))
 add('cut-changes','Cut list changes','cut changes after edit compare stays tube lengths miter rework bend jig setup before last edit difference','Compare  /  Cut list','See which blanks, ends and jig settings changed after an edit.',()=>dialog('cutChanges'))
 add('yoke-sweep','Yoke clearance','yoke sweep tire crank chainring bridge sliders motion moving yoke attachment attach mount pivot link coupler suspension interference tyre travel','Workshop  /  Clearance','Inspect the tire, chainring and crank gaps at the yoke. Try parts without changing the bike.',()=>dialog('yokeClearance'))
 add('parts','Set up a drivetrain','gear crank 8 bolt cranks chainline chain ring cassette transmission eagle gx x0 xx wireless shift AXS Di2 derailleur cable wired XPLR','Design  /  Components','Choose chainring and crank dimensions, then review ring clearance on the drive side.',()=>{panel('Parts');v.setTopic('Drivetrain')})
 add('cut-preview','Inspect cuts in 3D','mitered mitred joints fishmouth end view both ends 3d connection receiver tube edges show hide isolated assembly','Frame  /  Tubes  /  Inspect cuts in 3D','Choose A or B, turn the cut and show its receiver. A held cut stays square until its geometry is resolved.',()=>{
    panel('Tubes')
    v.setId(v.s.tubes[v.id]&&(v.s.tubes[v.id].target_a||v.s.tubes[v.id].target_b)?v.id:v.g.topPresent?'tt':'st')
    v.setSub('tube-only');v.setView('spatial')
 },'Inspect cuts')
 add('paint','Change paint and finishes','finish color paint decals logo','Design  /  Finish','Choose colors for the frame and components. Review the side view before exporting the drawing.',()=>panel('Finish'))
 add('draw','Annotate the drawing','dimensions labels notes annotation reference photo drawing','Design  /  Drawing','Set drawing annotations and reference points. Check your dimensions before exporting.',()=>panel('Drawing'))
 add('lengths','Tube lengths','miter to miter tip to tip overall root length finished cut rough blank chord developed tube dimension measurements','Workshop  /  Tubes','Compare the developed, miter, tip, straight-line and rough lengths for every installed tube.',()=>dialog('lengths',v.page==='Notching'?v.notch:v.page==='Stays'?v.stay:v.id))
 add('stock','Print the cut list','butt length tube mass angle sizes stock report pdf','Export  /  Tube cut list','Review stock dimensions, allowances and warnings on a combined sheet.',()=>dialog('export','Cut'))
 add('scale','Check printer scaling','scale test 100 percent ruler calibration printer paper','Export  /  Printer scale check','Print at Actual size. Measure both axes before relying on a full-size drawing.',()=>dialog('export','Scale'))
 add('strips','Marking strips for a straight blank','ruler tape measure 1 1 print bending marking strip','Export  /  Blank marking strips','Use an overlapping strip to transfer marks from one origin. Verify your feed end, lead, tail and die before marking stock.',()=>dialog('export','Strips|'+v.stay))
 add('tiling','Full-size frame drawing','blueprint 1 1 full size tile paper template poster scale pdf','Export  /  Full-size frame','Tile the frame across several sheets. The tile map lets you skip blank pages and reprint selected sheets.',()=>dialog('export','Full'))
 add('bike-glb','Export the complete bike to SolidCraft','glb gltf whole bike assembly wheels tires tyres yokes fork dropout drivetrain component selection solidcraft 3d model export','Export  /  CAD','Choose individual parts from the 3D view and save a GLB file.',()=>dialog('export','cad|assembly'))
 add('solidcraft','Export a 3D frame to SolidCraft','step stp solid craft solidworks fusion onshape brep 3d tube solids frame export cad','Export  /  CAD','Save separate frame solids in a STEP file. Open the file in SolidCraft.',()=>dialog('export','cad|solidcraft'))
 add('cad','Export a DXF drawing','cad autocad dwg dxf drawing vector','Export  /  CAD','Export frame, stay or miter profiles in millimeters. Recheck the units when opening a DXF in another program.',()=>dialog('export','cad'))
 add('data','Save a CSV table','tables excel spreadsheet measurements csv report data','Export  /  Data','Choose a measurement table and save it for a spreadsheet or shop record.',()=>dialog('export','data'))
 add('image','Save a bike illustration','photo image png svg illustration','Export  /  Image','Choose a view, layers and output dimensions for the illustration.',()=>dialog('export','image'))
 add('setup','Change settings','dark mode light preferences units metric imperial inch inches decimal','Settings','Set display units and drawing preferences. The underlying model and fabrication measurements use millimeters.',()=>dialog('settings'))
 add('keys','Keyboard shortcuts','change keys keybindings hotkeys commands customize shortcuts','Settings','Change drawing, page and inspector keys.',()=>dialog('shortcuts'))
 add('partStars','Favorite components','starred favorites parts presets saved library','Library','Find starred parts.',()=>{v.setSub('starred');v.setModal('library')})
 add('partHistory','Recent components','recent parts presets history used library','Library','Find recently used parts.',()=>{v.setSub('recent');v.setModal('library')})
 add('help','See keyboard shortcuts','keyboard hotkeys shortcuts commands','Help','Learn the drawing controls and shortcuts.',()=>dialog('help'))
 return all
}
function score(row:Result,q:string,includeText=true){
 if(!q)return 0
 const title=plain(row.title),alias=plain(row.alias+' '+row.button),label=plain(row.label),desc=includeText?plain(row.desc+' '+(row.extra?.slice(4).flat().join(' ')??'')):''
 // Prefer an exact tool, button or destination over two words from
 // unrelated help text, such as suspension hardware and shock fit.
 const exact=(s:string)=>plain(s).replace(/\s+/g,' ').trim()===q
 if(exact(row.title))return 1002
 if(exact(row.button)&&row.button!=='Open tool')return 1001
 if(exact(row.label.split('/').at(-1)!))return 1000
 let total=title.includes(q)?60:alias.includes(q)?50:label.includes(q)?35:0
 for(const word of q.split(/\s+/)){
   if(title.includes(word))total+=18
   else if(alias.includes(word))total+=14
   else if(label.includes(word))total+=10
   else if(desc.includes(word))total+=1
   else return -1
 }
 return total
}
export function Finder(){
 const v=useV(),[query,search]=useState(''),[index,set]=useState(0)
 const input=useRef<HTMLInputElement>(null),menu=useRef<HTMLDivElement>(null)
 const [guides,showGuides]=useState(false)
 const files=v.state.exercises??['Pine Ridge 29','Slider practice']
 const practice=async(exercise:string)=>{
    try{const f=await rpc<FileResult>('practice',{exercise});v.launch(f)}catch(e){v.problem(e)}
 }
 const normalized=normalizeSearch(query)
 const tools=actions(v)
 const ranked=(full:boolean)=>tools.map(row=>({row,weight:score(row,normalized,full)})).filter(x=>x.weight>=0).sort((a,b)=>b.weight-a.weight).map(x=>x.row)
 const pages=guides?[]:pageMatches(searchPages(v),normalized)
 const replaced=new Set(pages.flatMap(p=>p.replaces))
 const rigidOnly=['jigReadings','shopInspection','trialBending','cs','ss','br','slider','flange','hardwareTop','hardwareEnds','hardwareFit','hardwarePoints','traceJoint','traceHood','frameYoke','pairs','installed','feed','bend','relief','joints','gap','stay-pdf','slayer']
 const seen=new Set<string>()
 const linked=ranked(guides).filter(r=>{
    if(guides)return true
    if(replaced.has(r.key)||v.doc.design.linkage&&rigidOnly.includes(r.key))return false
    if(!v.doc.design.linkage&&['armJob','armStock','armLengths','armRehearse'].includes(r.key))return false
    if(!normalized&&!['new','library','rideSettings','sag','lengths','versions','updates','setup'].includes(r.key))return false
    const target=r.button==='Open tool'?r.key:r.button
    if(seen.has(target))return false
    seen.add(target);return true
 })
 const examples:Result[]=guides||!v.state.hasExamples?[]:files.filter(name=>normalizeSearch(name).includes(normalized)).map((name,i)=>({
   key:'example-'+i,title:name,category:'Examples',label:'Practice with a copy',alias:'',desc:'',button:'Open example',run:()=>practice(name)
 }))
 const results:Result[]=[
   ...pages.map(p=>({...p,page:true,category:'Pages',button:'Open page'})),
   ...linked,...examples
 ]
 const selected=results[index],lesson=selected?.extra
 const change=(q:string)=>{search(q);set(0);menu.current?.scrollTo(0,0)}
 const display=(guide:boolean,q=query)=>{showGuides(guide);change(q);input.current?.focus()}
 const open=(r:Result)=>{if(!guides&&r.key==='familiar')display(true,'Task shortcuts');else r.run()}
 useEffect(()=>{input.current?.focus()},[])
 useEffect(()=>{
    if(!index)menu.current?.scrollTo(0,0)
    else menu.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({block:'nearest'})
 },[index,normalized,guides])
 const exercise=({extraLesson:'Klunker practice',carryLesson:'Bikepacking practice',bagLesson:'Bag designer practice',bikeLesson:'Bikepacking practice',hardwareTop:'Hood practice',hardwareFit:'Hood practice',hardwareEnds:'Socket practice',armRehearse:'Moving arm practice',armLengths:'Moving arm practice',armStock:'Moving arm practice',armJob:'Moving arm practice',movingArms:'Moving arm practice',armBends:'Moving arm practice',armEnds:'Moving arm practice',armGuides:'Moving arm practice',raceFit:'Hardware practice',axleFit:'Hardware practice',threadFit:'Hardware practice',rockerWindow:'Rocker practice',pivotBoard:'Horst practice',pivotMeasure:'Horst practice',traceGraph:'Horst practice',shockFit:'Rocker practice',rockerPair:'Rocker practice',rockerStack:'Rocker practice',bearingStudy:'Rocker practice',packetCheck:'Rocker practice',forkBuild:'Unicrown practice',forkJig:'Unicrown practice',forkBends:'Unicrown practice',forkMarks:'Unicrown practice',tubeSections:'Section practice',routeSketch:'Cable practice',pairs:'Joint practice',linkage:'Horst practice',response:'Horst practice',shockKit:'Horst practice',movingGaps:'Horst practice',tuning:'Horst practice',checkData:'Horst reference',joints:'Joint practice',rack:'Stock practice',barCuts:'Stock practice',kit:'Tracing practice',raised:'Tracing practice',slider:'Slider practice',flange:'Slider practice',routes:'Cable practice',wrap:'Full wrap practice',relief:'Relief practice'} as Record<string,string>)[selected?.key]||'Pine Ridge 29'
 const onKey=(e:React.KeyboardEvent)=>{
   if(!results.length||e.nativeEvent.isComposing)return
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
     set(i=>(i+(e.key==='ArrowDown'?1:-1)+results.length)%results.length)
   }else if(e.key==='Enter'&&e.target===input.current&&selected)open(selected)
   else return
   e.preventDefault()
 }
 return <ModalBox title={guides?'Guides & examples':'Find a page or tool'} tag="Ctrl + K" extra={guides?'finderBox':'finderBox finderQuick'} foot={<>
  <Button icon={guides?PanelsTopLeft:BookOpen} onClick={()=>display(!guides)}>{guides?'Pages & tools':'Guides & examples'}</Button>
  {guides&&v.state.hasGuide&&<Button icon={BookOpen} onClick={()=>rpc('guideBook').catch(v.problem)}>Open PDF guide</Button>}
  <div className="grow"/>
  <Button onClick={v.dismiss}>Cancel</Button>
  {selected&&<Button kind="primary" onClick={()=>open(selected)}>{!guides&&selected.key==='familiar'?'Show shortcuts':selected.button}<ArrowRight size={15}/></Button>}
 </>}>
 <div className="finderTop">
  <Search size={18}/><input type="text" aria-label="Search tools and instructions" ref={input} placeholder={guides?'Try “upside down” or “bend start”':'Search pages and tools, e.g. “dropout”'} value={query} onChange={e=>change(e.target.value)} onKeyDown={onKey} role="combobox" aria-controls="toolList" aria-expanded={!!selected} aria-autocomplete="list" aria-activedescendant={selected?'found-'+selected.key:undefined}/>
  {!query&&<button className="finderMap" onClick={()=>display(true,'Task shortcuts')}>Task shortcuts <ArrowRight size={13}/></button>}
  {query&&<IconButton title="Clear search" icon={X} onClick={()=>{change('');input.current?.focus()}}/>}
  <span aria-live="polite">{results.length} {results.length===1?'result':'results'}</span>
 </div>
 {selected?!guides?<div id="toolList" role="listbox" aria-label="Pages and tools" className="scroll toolList quickList" ref={menu} onKeyDown={onKey}>
    {results.map((r,i)=>{
      const example=r.key.startsWith('example-')
      const Icon=r.page?PanelsTopLeft:example?FilePlus2:r.key==='familiar'?BookOpen:Wrench
      const name=r.page||example||r.button==='Open tool'||r.key==='familiar'?r.title:r.button
      const path=r.label.split(/\s+\/\s+/).join(' → ')
      return <React.Fragment key={r.key}>
       {(i===0||!!r.page!==!!results[i-1].page||example&&!results[i-1].key.startsWith('example-'))&&<div className="groupName" role="presentation">{r.page?'Pages':example?'Examples':'Tools'}</div>}
       <button role="option" id={'found-'+r.key} aria-selected={i===index} tabIndex={-1} onClick={()=>open(r)}>
         <Icon size={17} aria-hidden/>
         <span className="quickTitle"><b>{name}</b>{r.page&&r.desc&&<small>{r.desc}</small>}</span>
         <span className="quickPath">{path}</span><ArrowRight size={15} aria-hidden/>
       </button>
      </React.Fragment>
    })}
 </div>:<div className="finderGrid">
    <div id="toolList" role="listbox" aria-label="Matching tools" className="scroll toolList" ref={menu} onKeyDown={onKey}>
     {results.map((r,i)=><React.Fragment key={r.key}>
      {(!normalized&&r.category!==results[i-1]?.category)&&<div className="groupName">{r.category}</div>}
      <button role="option" id={'found-'+r.key} aria-selected={i===index} tabIndex={-1} onClick={()=>{set(i);input.current?.focus()}} onDoubleClick={r.run}>{r.title}<ChevronRight size={13}/></button>
     </React.Fragment>)}
    </div>
    <article className="scroll finderPane" key={selected.key}>
     <div className="overline">{selected.label}</div>
     <h2>{selected.title}</h2>
     {lesson&&selected.key!=='familiar'&&<div className="practiceCue"><BookOpen size={13}/>{exercise} · Example only. Read your values in the tool.</div>}
     <p>{selected.desc}</p>
     {selected.key==='familiar'&&<div className="familiarTools">{[
        ['geo','Frame dimensions','Geometry'],
        ['tubeTable','Tube lengths','Tubes'],
        v.doc.design.linkage?['movingArms','Moving tubes','Suspension → Arms']:['cs','Chainstay bends','Stays → Bends'],
        v.doc.design.linkage?['armJob','Arm jobs','Fabrication']:['ss','Seatstay bends','Stays → Bends'],
        ['wrap','Miter templates','Notching → Paper wrap'],
        ['operator','Hole saw angles','Notching → Mill setup'],
        ['jig','Frame jig','Fixture'],
        ['packet','Print drawings','Print packet'],
        ['decal','Down tube decal','Finish → Decals'],
        ['routeSketch','Hoses and guides','Cable routing']
     ].map(([key,name,place])=><button key={key} onClick={()=>tools.find(t=>t.key===key)?.run()}>
       <span>{name}<small>{place}</small></span><ArrowRight size={14}/>
     </button>)}</div>}
     {lesson&&selected.key!=='familiar'&&<>{(lesson.slice(4,7) as Step[]).map(([title,detail],n)=><div className="finderStep" key={title}><b>{n+1}</b><div><h3>{title}</h3><p>{detail}</p></div></div>)}
     <div className="finderNote">{lesson[7]}</div></>}
     {lesson&&selected.key==='familiar'&&<div className="finderNote">{lesson[7]}</div>}
     {v.state.hasExamples&&selected.key!=='familiar'&&<div className="finderPractice"><span>Practice with a copy</span>
     {[...new Set([exercise,...files])].filter(file=>files.includes(file)).map(file=><button key={file} className="textlink" onClick={()=>practice(file)}><FilePlus2 size={15}/>{file}</button>)}</div>}
    </article>
  </div>:<div className="finderEmpty"><Search size={27}/><h3>No matching tools</h3><p>Try a shorter phrase{!guides&&' or search the guides for instructions'}.</p>
   {!guides&&<Button icon={BookOpen} onClick={()=>display(true)}>Search guides</Button>}
   <div>{['Die radius','Notch','Dropper','Print'].map(q=><Button key={q} onClick={()=>{change(q);input.current?.focus()}}>{q}</Button>)}</div></div>}
 </ModalBox>
}
