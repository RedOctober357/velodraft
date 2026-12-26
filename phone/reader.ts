import {readLink,describe,readingTargets,num,clockAt,tubeName,markSide,type Metric} from '../ui/floor/wire'

const app=document.querySelector('main')!
const element=<K extends keyof HTMLElementTagNameMap>(type:K,value='',cls='')=>{
 const r=document.createElement(type)
 if(value)r.textContent=value
 if(cls)r.className=cls
 return r
}
function vector(angle:number,kind:string){
 const a=element('i','',kind)
 a.style.transform='rotate('+angle+'deg)'
 return a
}
function clock(end:string,one:number,two:number,id:string){
 const group=element('section','','dial')
 const face=element('div','','clock')
 const side=markSide(id)
 face.setAttribute('aria-hidden','true')
 face.append(element('b',end),vector(one,'one'),vector(two,'two'))
 for(let i=0;i<12;i++)face.append(vector(30*i,'tick'))
 const info=element('div','','marks')
 info.append(element('h3','View from '+end+' toward '+(end==='A'?'B':'A')))
 for(const [a,t,k] of [[one,'Single · '+side.single,'single'],[two,'Double · '+side.double,'double']] as const){
    const line=element('div','',k)
    line.append(element('strong',clockAt(a)),element('span',t+' · '+num(a)+'°'))
    info.append(line)
 }
 info.append(element('p','12 top · 3 you · 6 table · 9 away'))
 group.append(face,info)
 return group
}
function value(m:Metric){
 const row=element('div')
 row.append(element('span',m.name))
 const shown=element('b',num(m.value,m.digits))
 shown.append(element('small',m.unit))
 row.append(shown)
 return row
}
function measure(values:Metric[]){
 const section=element('section','','test')
 const label=element('label','Compare a measurement')
 const select=element('select')
 for(const m of values)select.append(element('option',m.name+' · '+num(m.value,m.digits)+' '+m.unit))
 label.append(select)
 const entry=element('input'),out=element('output')
 entry.setAttribute('aria-label','Actual measurement')
 entry.type='text'
 entry.inputMode='decimal'
 entry.placeholder='Actual'
 entry.maxLength=12
 out.setAttribute('aria-live','polite')
 function update(){
    const n=entry.value.replace(',','.').trim(),m=values[select.selectedIndex]
    const raw=Number(n),d=raw-Number(m.value.toFixed(m.digits))
    out.textContent=!n?'Difference':!/^(?:\d+\.?\d*|\.\d+)$/.test(n)||raw>(m.unit==='°'?360:1e5)?'Check entry':
      (d>0.5*10**-m.digits?'+':'')+num(d,m.digits)+' '+m.unit
 }
 select.onchange=()=>{entry.value='';update()}
 entry.oninput=update
 update()
 section.append(label,entry,out,element('p','Actual minus displayed target. This reading stays on this screen.'))
 return section
}
function render(){
 app.replaceChildren()
 const a=readLink(location.hash)
 if(!a){
    const wrong=!!location.hash
    app.append(element('h1',wrong?'Card unavailable':'Shop setup cards'),
      element('p',wrong?'The link is incomplete or uses a different format. Scan the current sheet again. Do not work from a partial card.':
       'In Velodraft, open Shop floor and choose Phone card. Scan its QR code or use the code on a printed setup card.','empty'))
    return
 }
 const {id,code,data:d}=a
 const c=describe(d)
 const h=element('section','','intro')
 h.append(element('div',tubeName(id),'part'),element('h1',c.title),element('p',c.subtitle))
 const guard=element('aside')
 guard.append(element('b',code),element('span','Match this code in Shop floor. A snapshot cannot check for changes.'))
 app.append(h,guard)
 const stage=element('section','','reference')
 stage.append(element('span',c.focus),element('h2',c.lead))
 const list=element('section','','targets')
 for(const item of c.values.slice(0,d[0]==='M'?3:6))list.append(value(item))
 app.append(stage,list)
 if(d[0]==='M')app.append(clock(d[1][0],d[7],d[8],id))
 const notes=element('section','','notes')
 if(d[0]==='B'){
   notes.append(element('h3','Feed from '+d[2]+' · Mark the blank'))
   for(const [i,t] of c.notes.entries())notes.append(element('p',t,i===2&&!d[14]?'warning':''))
 }else{
   notes.append(element('h3',d[0]==='M'?'Setup checks':'Check the fit'))
   for(const [i,t] of c.notes.entries())if(d[0]!=='M'||i!==1)notes.append(element('p',t,i>2?'warning':''))
 }
 app.append(notes,measure(readingTargets(d)))
 app.append(element('p','Check the full drawing, tools and physical part. This snapshot does not approve a cut.','end'))
}
render()
window.addEventListener('hashchange',render)
