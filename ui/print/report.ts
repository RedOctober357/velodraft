import {C,Sheet,PrintCtx,newSheet,head,foot,pageMargin} from './draft'

// Flow short tables and full-width notes in physical page coordinates.
// Every page repeats the project, revision and purpose.
export class Report{
 pages:Sheet[]=[]
 q!:Sheet
 y=0
 readonly m:number
 w=0
 constructor(readonly ctx:PrintCtx,readonly title:string,readonly desc:string,readonly tag:string,readonly footer:string,readonly landscape=false){
   this.m=pageMargin(ctx)
   this.next()
 }
 next(){
   this.q=newSheet(this.ctx,this.title+' '+(this.pages.length+1),this.landscape)
   this.pages.push(this.q)
   this.w=this.q.w-2*this.m
   this.y=head(this.q,this.ctx,this.title,this.desc,this.tag)
   foot(this.q,this.ctx,this.footer+'    /    '+this.pages.length)
 }
 remaining(){return this.q.h-this.m-10-this.y}
 ensure(h:number){if(this.remaining()<h)this.next()}
 heading(text:string){
   this.ensure(20)
   this.y+=1
   this.q.text(this.m,this.y+4.2,text,3.8,C.navy,'bold','start',this.w)
   this.y+=7.8
 }
 paragraph(text:string,color=C.muted){
   const width=Math.floor(this.w/1.7)
   let phrase=''
   const flush=()=>{
     this.ensure(5.2)
     this.q.text(this.m+.4,this.y+3.5,phrase,3.1,color,'plain','start',this.w-.8)
     this.y+=5.2
     phrase=''
   }
   for(const part of text.split(/\s+/)){
     if(phrase.length+part.length>width&&phrase)flush()
     phrase+=(phrase?' ':'')+part
   }
   if(phrase)flush()
 }
 table(columns:string[],widths:number[],rows:(string[]|{values:string[],color?:string,bold?:boolean})[],height=6.5,align:number[]=[0]){
   const total=widths.reduce((a,b)=>a+b,0)
   let index=0
   const row=(a:string[],header=false,color=C.ink,bold=false)=>{
     let x=this.m
     if(header||index%2===0)this.q.fill(x,this.y,this.w,height,header?C.dark:C.sheet)
     a.forEach((v,i)=>{
        const w=widths[i]/total*this.w,start=align.includes(i)
        this.q.text(x+(start?1.7:w-1.7),this.y+height*.70,v,Math.min(3.15,height*.53),header?C.paper:color,bold||header?'bold':'plain',start?'start':'end',w-3.4)
        x+=w
     })
     this.y+=height
   }
   this.ensure(height*2)
   row(columns,true)
   for(const v of rows){
     if(this.remaining()<height){this.next();row(columns,true)}
     if(Array.isArray(v))row(v)
     else row(v.values,false,v.color,v.bold)
     index++
   }
   this.y+=3
 }
}
