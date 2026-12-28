import {Doc,Tube,TubeModel,Scene,Patch,profile,tubeLabel,activeIds,G,Key,Choices,series,Standard} from './types'
import {crossSize,stationCross} from './sections'
import {fmt,compact} from './math'
import {stayEnd,sideWord} from './shop'
export function endNames(scene:Scene,id:string){
 if(id.startsWith('fb')){
  const f=scene.doc.design.forkBuild
  return [f?.dropout==='barrel'?'Axle barrel':'Fork end',f?.kind==='unicrown'?'Steerer':f?.kind==='socket'?'Crown socket':'Blade cap']
 }
 if(id.startsWith('fc'))return ['Steerer','Blade']
 const member=scene.doc.design.extraTubes?.find(t=>t.id===id)
 if(member)return [tubeLabel[member.a.tube],tubeLabel[member.b.tube]||'Free end']
 if(id==='fs')return ['Lower end','Stem end']
 if(/^(cs|ss)L?$/.test(id)){
  const ends=[scene.doc.design.hoods?.some(h=>h.id===id)?'Dropout hood':'Dropout',stayEnd(scene,id)]
  for(const {spec:j} of scene.s.stayJoints||[])if(j.id===id)ends[+(j.end==='B')]+=' '+j.kind
  return ends
 }
 return ({
  tt:['Seat tube','Head tube'],dt:['BB shell','Head tube'],st:['BB shell','Seat collar'],ht:['Lower','Upper'],
  bb:['Non-drive','Drive'],brace:['Seat tube','Down tube'],cbr:['Drive stay','Left stay'],sbr:['Drive stay','Left stay']
 } as Record<string,string[]>)[id]??['Dropout',stayEnd(scene,id)]
}
export function gauge(t:Tube,m:TubeModel,d:number){
 const a=m.stock_plan.zone_a,b=m.length-m.stock_plan.zone_b
 if(d<a)return t.wa
 if(d>b)return t.wb
 if(t.ta>0&&d<a+t.ta)return t.wa+(t.wall-t.wa)*(d-a)/t.ta
 if(t.tb>0&&d>b-t.tb)return t.wb+(t.wall-t.wb)*(b-d)/t.tb
 return t.wall
}
export const millimeterParts=[9.5,12.7,14.3,15.875,16,17.5,19.05,22.2,22.225,25.4,28.575,28.6,30,31.75,31.8,33,34.9,34.925,35,36,38.1,40,41.275,41.3,42,44,44.45,45,46,47.6,48.6,50,50.8,54,56,57.15,60,63.5,70]
export const odName=(n:number)=>{
 const found=({12.7:'½',15.875:'⅝',19.05:'¾',22.225:'⅞',25.4:'1',28.575:'1⅛',31.75:'1¼',34.925:'1⅜',38.1:'1½',41.275:'1⅝',44.45:'1¾',50.8:'2',57.15:'2¼',63.5:'2½'} as Record<number,string>)[n]
 return compact(n,3)+' mm'+(found?' · '+found+'″':'')
}
export const formatOD=(h:number,w:number)=>Math.abs(h-w)<.001?'Ø '+compact(h,3):compact(h,3)+' × '+compact(w,3)
export const gageText=(t:Tube)=>[...t.la>0?[compact(t.wa,3)]:[],compact(t.wall,3),...t.lb>0?[compact(t.wb,3)]:[]].join(' / ')
export function strip(t:Tube){
 const {label,bends,mode,reverse,...shape}=t
 return {sections:[],sectionRef:null,...shape} as Partial<Tube>
}
export function copyTune(t:Tube){
 return t.sections?.length?strip(t):{...strip(t),rawButts:false,stock:0,crop:0,loss:0}
}
export function checkProfile(t:Tube,m:TubeModel){
 const p=m.stock_plan
 if(!m.form_ok)return 'Bends'
 if(!m.pattern_ok)return 'Wrap'
 if(m.blank<=0)return 'Length'
 if((t.rawButts||t.stock>0)&&p.crop_b<-.01)return 'Short'
 if(!p.stock_ok)return 'Check'
 if(t.rawButts&&(t.la>0&&p.kept_a<0||t.lb>0&&p.kept_b<0))return 'Butts'
 return ''
}
export const diameters=(t:Tube)=>t.sections?.length?[crossSize(stationCross(t.sections[0])),crossSize(stationCross(t.sections.at(-1)!))].join(' → ')+' · '+t.sections.length+' sections':formatOD(t.h,t.w)+(t.h===t.h2&&t.w===t.w2?'':' → '+formatOD(t.h2,t.w2))
export const presetGroups:[string,Partial<Tube>][]=[
 ['Steel · straight 0.8',{material:'Steel',wall:.8,la:0,lb:0,wa:.8,wb:.8}],
 ['Steel · straight 0.9',{material:'Steel',wall:.9,la:0,lb:0,wa:.9,wb:.9}],
 ['Steel · 0.8 / 0.5 / 0.8',{material:'Steel',wall:.5,la:90,lb:90,wa:.8,wb:.8}],
 ['Steel · 0.9 / 0.6 / 0.9',{material:'Steel',wall:.6,la:100,lb:100,wa:.9,wb:.9}],
 ['Steel · 1.0 / 0.7 / 1.0',{material:'Steel',wall:.7,la:120,lb:120,wa:1,wb:1}],
 ['Steel · 1.2 / 0.9 / 1.2',{material:'Steel',wall:.9,la:125,lb:125,wa:1.2,wb:1.2}],
 ['Ti · straight 0.9',{material:'Titanium',wall:.9,la:0,lb:0,wa:.9,wb:.9}],
 ['Ti · straight 1.2',{material:'Titanium',wall:1.2,la:0,lb:0,wa:1.2,wb:1.2}],
 ['Ti · 1.2 / 0.9 / 1.2',{material:'Titanium',wall:.9,la:100,lb:100,wa:1.2,wb:1.2}],
 ['Aluminium · straight 1.6',{material:'Aluminium',wall:1.6,la:0,lb:0,wa:1.6,wb:1.6}]
]

