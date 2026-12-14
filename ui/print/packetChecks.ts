// The print renderer can contain free text, customer data and pictures.
// Build the shared summary from a closed vocabulary and page numbers.
// Native code revalidates the entire payload at both ends of the handoff.
import codes from './packetCodes.json'
import type {Sheet} from './draft'
import type {Print} from '../types'
import {shortName} from '../types'
import {readingIssue,sameSetup,selectedPrinter,type Printers,type Direction} from '../printers'

export type Topic=keyof typeof codes.topics
export type Part=keyof typeof codes.parts
export type SectionCode=keyof typeof codes.sections
export type Status='HOLD'|'Omitted'|'Review'|'Estimate'|'Import'|'End wraps'
export type Label={topic:Topic,part?:Part,end?:'A'|'B'}
export type CheckRef=Label&{status:Status,page:number}
export type Selection={pages:Sheet[],scope:string,print:Print,printers?:Printers,one?:number,skip:ReadonlySet<number>}
export type Block={first:number,last:number,section:SectionCode,part?:Part,scale:'reference'|'gauge'|'actual',orientation:Direction,included:boolean}
type Test='noProfile'|'changed'|'missing'|'different'|'recorded'|'unused'
export type PacketSummary={version:1,paper:Print['paper'],scope:string,mode:'complete'|'one'|'partial',blocks:Block[],checks:CheckRef[],portrait:Test,landscape:Test}
export const partCode=(s?:string):Part|undefined=>s&&Object.hasOwn(codes.parts,s)?s as Part:undefined
const operations=new Set(['mill','passes','bend','stock','contact','guide','strip','art','wrap','relief','bridge'])
const titles:Record<string,SectionCode>={
 'Review before use':'review','Bench checklist':'tracker','Frame geometry':'geometry','Estimated weight':'weights',
 'Moving arm records':'moving','Arm guide placement':'movingGuides','Arm layouts · 1:1':'movingFull','Arm layouts and strips · 1:1':'movingPair','Arm bend strips · 1:1':'movingMarks','Arm wraps · 1:1':'movingWraps',
 'Cable routing':'cables','Suspension study':'suspension','Pivot coordinates':'board','Pivot board · 1:1':'boardSheets','Rocker dimensions':'rockers','Crank sweep':'arms','Clearance':'gaps',
 'Fork setup':'fork','Frame jig setup':'jig','Tube cut list':'cut','Stock planner':'rack','Fixture tooling':'tooling',
 'Installed stay pairs':'rear','Bosses, guides and stay reliefs':'hardware','Stay Slayer · paired setups':'slayer',
 'Hole saw list':'saws','Rocker templates · 1:1':'plateTemplates','Fork templates · 1:1':'forkTemplates',
 'Frame layout · 1:1':'fullFrame','Fitting bands':'fitting','Printer check':'printer'
}
const sectionOf=(sheet:Sheet,i:number):SectionCode=>{
 if(i===0)return 'contents'
 if(sheet.operation&&operations.has(sheet.operation))return sheet.operation as SectionCode
 const t=sheet.section||''
 if(Object.hasOwn(titles,t))return titles[t]
 if(/^(parts|wheels|rider fit)( \/ (wheels|rider fit))*$/i.test(t))return 'components'
 return 'other'
}
const names=new Map<string,Part>()
for(const part of Object.keys(codes.parts) as Part[]){
 names.set(shortName(part),part)
 names.set(part,part)
}
for(const part of ['DCF','DCJ','GHF'] as const)for(const word of [' plates',' templates'])names.set(part+word,part)
names.set('CS pair','csPair')
names.set('SS pair','ssPair')
names.set('CS','csPair')
names.set('SS','ssPair')
const kinds:Record<string,Topic>={'Suspension':'suspension','Source':'source','Stock plan':'stock','Blank length':'stock',
  'Fixture':'fixture','Stay Slayer':'slayer','Rocker templates':'plateTemplates','Fork templates':'fork','Frame layout':'fullFrame'}
export function labelFor(status:Status,area:string,topic?:Topic,part?:string,end?:string):Label{
 const suffix=/ · ([AB])$/.exec(area)
 const name=suffix?area.slice(0,-4):area
 const id=partCode(part)??names.get(name)
 const face=end??suffix?.[1]
 const known=Object.hasOwn(kinds,name)?kinds[name]:undefined
 const kind=topic??known??(status==='Estimate'?'oval':status==='End wraps'?'wrap':status==='Omitted'?'output':status==='Import'?'source':'design')
 return {topic:kind,...id?{part:id}:{},...face==='A'||face==='B'?{end:face}:{}}
}
export function packetSummary({pages,scope,print,printers,one,skip}:Selection):PacketSummary{
 if(!pages.length||pages[0].name!=='Workshop packet'||!pages[0].checks)throw Error('Prepare a workshop packet first.')
 const printer=selectedPrinter(printers)
 const blocks:Block[]=[]
 const mode=one!=null?'one':skip.size?'partial':'complete'
 for(const [i,q] of pages.entries()){
    const section=sectionOf(q,i)
    const part=partCode(q.tube)
    const orientation=q.w>q.h?'landscape':'portrait'
    const scale=section==='printer'?'gauge':q.tile||q.scaleLabel.includes('1:1')?'actual':'reference'
    const included=one!=null?i===one:!q.tile||!skip.has(i)
    const prev=blocks.at(-1)
    if(prev&&prev.part===part&&prev.section===section&&prev.scale===scale&&prev.orientation===orientation&&prev.included===included)
       prev.last=i+1
    else blocks.push({first:i+1,last:i+1,section,part,scale,orientation,included})
 }
 const test=(d:Direction):Test=>{
   if(!blocks.some(b=>b.included&&b.orientation===d&&b.scale!=='reference'))return 'unused'
   if(!printer)return 'noProfile'
   if(!sameSetup(printer,print))return 'changed'
   const read=printer[d]
   return !read?'missing':readingIssue(read)?'different':'recorded'
 }
 const checks=pages[0].checks.map(({status,page,topic,part,end})=>({status,page,topic,...part?{part}:{},...end?{end}:{}}))
 const safeScope=['all','main','stays','csPair','ssPair','fork'].includes(scope)?scope:partCode(scope)
 if(!safeScope)throw Error('This packet scope is unavailable.')
 return {version:1,paper:print.paper,scope:safeScope,mode,checks,blocks,portrait:test('portrait'),landscape:test('landscape')}
}
export {codes}
